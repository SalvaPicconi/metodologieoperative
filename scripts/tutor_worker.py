#!/usr/bin/env python3
"""Ritira e completa le sole richieste del tutor dal sito Aruba."""

import argparse
import base64
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import re
import secrets
import subprocess
import time
from urllib.error import HTTPError, URLError
from urllib.parse import quote
from urllib.request import HTTPRedirectHandler, ProxyHandler, Request, build_opener

from tutor_locale import CONCORRENTI, catalogo, genera_risposta, pagina_pubblica

ARUBA = "https://www.metodologieoperativessas.it/api/tutor.php"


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


def elabora(job, indice, ollama):
    try:
        richiesta = job["richiesta"]
        domanda, pagina, cronologia = richiesta["domanda"], richiesta["pagina"], richiesta["cronologia"]
        if not pagina_pubblica(pagina) or not isinstance(domanda, str) or not 1 <= len(domanda) <= 400:
            return None
        if not isinstance(cronologia, list) or len(cronologia) > 2 or any(
            not isinstance(voce, str) or len(voce) > 400 for voce in cronologia
        ):
            return None
        risultato = genera_risposta(domanda, pagina, cronologia, indice, ollama)
        for fonte in risultato["fonti"]:
            fonte["url"] = quote(fonte["url"], safe="/")
        return risultato
    except (OSError, KeyError, TypeError, ValueError):
        return None


def esegui(args):
    if args.indice:
        righe = json.loads(args.indice.read_text())
        indice = [(titolo, url, testo, set(titolo_termini), set(testo_termini))
                  for titolo, url, testo, titolo_termini, testo_termini in righe]
    else:
        indice = catalogo(args.sito.resolve())
    print(f"Tutor pronto, {len(indice)} estratti pubblici.", flush=True)
    in_corso = {}
    da_restituire = {}
    guasto = 0
    prossima_verifica = 0

    with ThreadPoolExecutor(max_workers=CONCORRENTI) as esecutore:
        while True:
            try:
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
                            if errore.code != 404:
                                raise
                    del da_restituire[id_job]

                if time.monotonic() >= prossima_verifica:
                    riepilogo = chiama(args.endpoint, args.chiave, {"azione": "verifica"})
                    print("Controllo orario: " + json.dumps(riepilogo, ensure_ascii=False), flush=True)
                    prossima_verifica = time.monotonic() + 3600

                posti = CONCORRENTI - len(in_corso)
                if posti:
                    esito = chiama(args.endpoint, args.chiave, {"azione": "prendi", "posti": posti})
                    for job in esito.get("lavori", [])[:posti]:
                        futuro = esecutore.submit(elabora, job, indice, args.ollama)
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
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chiave", type=Path, required=True)
    fonti = parser.add_mutually_exclusive_group(required=True)
    fonti.add_argument("--sito", type=Path)
    fonti.add_argument("--indice", type=Path)
    parser.add_argument("--ollama", type=int, default=11435)
    parser.add_argument("--endpoint", default=ARUBA)
    args = parser.parse_args()
    if args.endpoint != ARUBA and not re.fullmatch(r"http://127\.0\.0\.1:[0-9]+/api/tutor\.php", args.endpoint):
        parser.error("L'indirizzo deve essere Aruba o un'anteprima locale.")
    esegui(args)


if __name__ == "__main__":
    main()
