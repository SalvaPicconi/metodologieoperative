#!/usr/bin/env python3
"""Ritira e completa le sole richieste del tutor dal sito Aruba.

    python3 scripts/tutor_worker.py --chiave CHIAVE.pem --indice ~/.tutor-del-prof/indici/attivo

Modello e istruzioni arrivano da tutor_config (tutor/modello.json e tutor/istruzioni.md, o
--config). Configurazione e indice attivo si ricaricano da soli entro 30 secondi: un cambio di
modello o un nuovo indice non interrompono il servizio. Ogni quarto d'ora il worker controlla se il
sito pubblicato è cambiato e, se serve, rifà l'indice da solo (tutor_indice.py sincronizza). Se la configurazione non è valida
all'avvio il worker si ferma con codice 78; se si rompe dopo, resta l'ultima valida.
"""

import argparse
import base64
from concurrent.futures import ThreadPoolExecutor
import json
import os
from pathlib import Path
import re
import secrets
import shutil
import subprocess
import sys
import threading
import time
from urllib.error import HTTPError, URLError
from urllib.request import HTTPRedirectHandler, ProxyHandler, Request, build_opener

import tutor_config
from tutor_config import ErroreConfigurazione
from tutor_locale import Incorporatore, IndiceTutor, genera_risposta, richiesta_valida
from tutor_pagina import PagineVive

QUI = Path(__file__).resolve().parent
ARUBA = "https://www.metodologieoperativessas.it/api/tutor.php"
OGNI_SINCRONIA = float(os.environ.get("TUTOR_SINCRONIA", "900"))  # secondi; 0 la spegne
CONTROLLO_RICARICA = float(os.environ.get("TUTOR_RICARICA", "30"))  # secondi


class SenzaRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


http = build_opener(ProxyHandler({}), SenzaRedirect())


def chiama(endpoint, chiave, dati):
    corpo = json.dumps(dati, ensure_ascii=False, separators=(",", ":")).encode()
    tempo = str(int(time.time()))
    nonce = secrets.token_hex(16)
    firma = subprocess.run(
        ["/usr/bin/openssl", "dgst", "-sha256", "-sign", str(chiave)],
        input=f"{tempo}\n{nonce}\n".encode() + corpo,
        stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, check=True, timeout=4,
    ).stdout
    richiesta = Request(endpoint, corpo, {
        "Content-Type": "application/json",
        "X-Tutor-Time": tempo,
        "X-Tutor-Nonce": nonce,
        "X-Tutor-Signature": base64.b64encode(firma).decode(),
    })
    with http.open(richiesta, timeout=7) as risposta:
        return json.loads(risposta.read(60000))


class Sincronia:
    """Tiene l'indice allineato al sito, in un processo a parte e a bassa priorità."""

    def __init__(self, args):
        cartella = Path(args.indice).expanduser() if args.indice else None
        # Solo per il servizio vero, che usa il collegamento «attivo»; mai nei collaudi locali.
        self.attiva = bool(OGNI_SINCRONIA and args.endpoint == ARUBA and cartella and cartella.name == "attivo")
        self.dati = cartella.parent.parent if self.attiva else None
        self.config = args.config
        self.processo = None
        self.prossima = time.monotonic() + 20
        self.ultimo = None

    def giro(self):
        if not self.attiva:
            return
        if self.processo:
            if self.processo.poll() is None:
                return
            righe = (self.processo.stdout.read() or "").strip().splitlines()
            messaggio = righe[-1][:300] if righe else ""
            if self.processo.returncode:
                messaggio = f"Indice non aggiornato, resta il precedente: {messaggio}"
            if messaggio and messaggio != self.ultimo:
                print(messaggio, flush=True)
            self.ultimo = messaggio
            self.processo = None
            self.prossima = time.monotonic() + OGNI_SINCRONIA
        elif time.monotonic() >= self.prossima:
            ambiente = {**os.environ, "PATH": os.environ.get("PATH", "/usr/bin:/bin") + ":/opt/homebrew/bin:/usr/local/bin",
                        "GIT_TERMINAL_PROMPT": "0"}
            comando = [shutil.which("nice") or "/usr/bin/nice", "-n", "10", sys.executable, str(QUI / "tutor_indice.py"),
                       "--dati", str(self.dati)] + (["--config", str(self.config)] if self.config else [])
            self.processo = subprocess.Popen(comando + ["sincronizza", "--repo", str(QUI.parent)], env=ambiente, text=True,
                                             stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)


class Stato:
    """Configurazione e indice in uso, sostituiti per intero quando cambiano."""

    def __init__(self, args):
        self.args = args
        self.blocco = threading.Lock()
        self.config = tutor_config.carica(args.config)
        if args.ollama and not self.config["ollama"].endswith(f":{args.ollama}"):
            raise ErroreConfigurazione(f"--ollama {args.ollama} non coincide con {self.config['ollama']} della "
                                       "configurazione: togli --ollama dal LaunchAgent o correggi il file")
        self.firma_config = self._firma_config()
        self.incorpora = Incorporatore(self.config.get("embedding"))
        self.origine_indice, self.indice = self._carica_indice()
        self.vive = PagineVive()
        self.contratto = 1
        self.ultimo_errore = None
        self.prossimo_controllo = time.monotonic() + CONTROLLO_RICARICA
        self._annuncia()

    def _firma_config(self):
        file = Path(self.config["file"])
        istruzioni = Path(self.config["istruzioni"]["percorso"])
        return tuple((p, p.stat().st_mtime_ns, p.stat().st_size) for p in (file, istruzioni) if p.exists())

    def _carica_indice(self):
        if self.args.indice:
            reale = str(Path(self.args.indice).expanduser().resolve())
            return reale, IndiceTutor.da_cartella(reale)
        return str(self.args.sito), IndiceTutor.da_release(self.args.sito, self.config)

    def _annuncia(self):
        istruzioni = self.config["istruzioni"]
        vettori = "con vettori BGE-M3" if self.indice.matrice is not None else "senza vettori"
        print(f"Tutor pronto: modello {self.config['modello']}, istruzioni {istruzioni['versione']} "
              f"({istruzioni['sha256'][:12]}), indice {self.indice.commit[:12]} con {len(self.indice.estratti)} "
              f"estratti {vettori}.", flush=True)

    def ricarica_se_serve(self):
        if time.monotonic() < self.prossimo_controllo:
            return
        self.prossimo_controllo = time.monotonic() + CONTROLLO_RICARICA
        cambiato = False
        try:
            if self._firma_config() != self.firma_config:
                nuova = tutor_config.carica(self.args.config)
                with self.blocco:
                    self.config = nuova
                    self.firma_config = self._firma_config()
                    self.incorpora = Incorporatore(nuova.get("embedding"))
                cambiato = True
                self.ultimo_errore = None
        except (ErroreConfigurazione, OSError) as errore:
            messaggio = f"Errore di configurazione, resta in uso la precedente: {errore}"
            if messaggio != self.ultimo_errore:
                print(messaggio, flush=True)
                self.ultimo_errore = messaggio
            self.firma_config = None  # riprova al prossimo controllo
        if self.args.indice:
            try:
                reale = str(Path(self.args.indice).expanduser().resolve())
                if reale != self.origine_indice:
                    nuovo = IndiceTutor.da_cartella(reale)
                    with self.blocco:
                        self.origine_indice, self.indice = reale, nuovo
                    cambiato = True
            except (OSError, ValueError) as errore:
                print(f"Nuovo indice non caricato, resta il precedente: {errore}", flush=True)
        if cambiato:
            self._annuncia()

    def istantanea(self):
        with self.blocco:
            return self.config, self.indice, self.incorpora, self.contratto >= 2


def elabora(job, stato):
    try:
        config, indice, incorpora, fonti_estese = stato.istantanea()
        valida = richiesta_valida(job["richiesta"])
        if valida is None:
            return None
        domanda, pagina, cronologia, sezione = valida
        return genera_risposta(domanda, pagina, cronologia, indice, config, sezione,
                               fonti_estese=fonti_estese, incorpora=incorpora, vive=stato.vive)
    except ErroreConfigurazione as errore:
        print(f"Risposta non generata: {errore}", flush=True)
        return None
    except (OSError, KeyError, TypeError, ValueError):
        return None


def esegui(args):
    try:
        stato = Stato(args)
    except ErroreConfigurazione as errore:
        print(f"Errore di configurazione: {errore}", file=sys.stderr, flush=True)
        sys.exit(78)
    sincronia = Sincronia(args)
    in_corso = {}
    da_restituire = {}
    guasto = 0
    prossima_verifica = 0
    concorrenti = stato.config["concorrenti"]

    with ThreadPoolExecutor(max_workers=10) as esecutore:
        while True:
            try:
                stato.ricarica_se_serve()
                sincronia.giro()
                concorrenti = stato.config["concorrenti"]
                for futuro, job in list(in_corso.items()):
                    if futuro.done():
                        chiave_job = job["ticket"]
                        da_restituire[chiave_job] = ({
                            "azione": "completa", "ticket": chiave_job,
                            "presa": job["presa"], "esito": futuro.result(),
                        }, time.monotonic() + 18)
                        del in_corso[futuro]
                for id_job, (messaggio, scadenza) in list(da_restituire.items()):
                    if scadenza > time.monotonic():
                        try:
                            chiama(args.endpoint, args.chiave, messaggio)
                        except HTTPError as errore:
                            if errore.code == 400 and messaggio["esito"] is not None:
                                # Esito rifiutato dal sito: lo si segnala come fallito, senza ripetere.
                                chiama(args.endpoint, args.chiave, {**messaggio, "esito": None})
                            elif errore.code != 404:
                                raise
                    del da_restituire[id_job]

                if time.monotonic() >= prossima_verifica:
                    riepilogo = chiama(args.endpoint, args.chiave, {"azione": "verifica"})
                    stato.contratto = riepilogo.get("contratto", 1) if isinstance(riepilogo.get("contratto"), int) else 1
                    print("Controllo orario: " + json.dumps(riepilogo, ensure_ascii=False), flush=True)
                    prossima_verifica = time.monotonic() + 3600

                posti = concorrenti - len(in_corso)
                if posti > 0:
                    esito = chiama(args.endpoint, args.chiave, {"azione": "prendi", "posti": posti})
                    if isinstance(esito.get("contratto"), int):
                        stato.contratto = esito["contratto"]
                    for job in esito.get("lavori", [])[:posti]:
                        futuro = esecutore.submit(elabora, job, stato)
                        in_corso[futuro] = job
                if guasto:
                    print("Collegamento ristabilito.", flush=True)
                guasto = 0
                time.sleep(0.35 if in_corso else 2.5)
            except (HTTPError, URLError, OSError, subprocess.SubprocessError, ValueError) as errore:
                if not guasto:
                    print(f"Collegamento in attesa ({getattr(errore, 'code', type(errore).__name__)}).", flush=True)
                guasto += 1
                time.sleep(min(20, 2 ** min(guasto, 5)))


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--chiave", type=Path, required=True)
    fonti = parser.add_mutually_exclusive_group(required=True)
    fonti.add_argument("--sito", type=Path, help="Esportazione Aruba (indice in memoria, senza vettori).")
    fonti.add_argument("--indice", type=Path, help="Indice preparato o collegamento «attivo».")
    parser.add_argument("--config", default=os.environ.get("TUTOR_CONFIG"))
    parser.add_argument("--ollama", type=int, help="Deprecato: la porta sta nella configurazione.")
    parser.add_argument("--endpoint", default=ARUBA)
    args = parser.parse_args()
    if args.endpoint != ARUBA and not re.fullmatch(r"http://127\.0\.0\.1:[0-9]+/api/tutor\.php", args.endpoint):
        parser.error("L'indirizzo deve essere Aruba o un'anteprima locale.")
    esegui(args)


if __name__ == "__main__":
    main()
