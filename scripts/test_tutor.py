#!/usr/bin/env python3
"""Collaudo del Tutor del Prof. con dati fittizi: Ollama finto, PHP reale (php -S), worker reale.

    python3 scripts/test_tutor.py            # tutte le prove
    python3 scripts/test_tutor.py -k Istruz  # solo alcune

Nessun dato di alunni reali, nessuna chiamata ai servizi live: Supabase è sostituito da un
servizio locale che accetta un solo token fittizio, Ollama da un server che registra le richieste.
"""

import hashlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import re
import shutil
import socket
import subprocess
import sys
import tempfile
import threading
import time
import unittest
from urllib.error import HTTPError
from urllib.request import ProxyHandler, Request, build_opener
import zlib

QUI = Path(__file__).resolve().parent
RADICE = QUI.parent
sys.path.insert(0, str(QUI))

import tutor_config  # noqa: E402
from tutor_config import ErroreConfigurazione  # noqa: E402
import tutor_indice  # noqa: E402
from tutor_locale import (IndiceTutor, genera_risposta, richiesta_valida, ripulisci_collegamenti,  # noqa: E402
                          ripulisci_forma, seleziona)
from tutor_pagina import PagineVive  # noqa: E402

http = build_opener(ProxyHandler({}))
TOKEN_SCUOLA = "a" * 64
RISPOSTA_CONFORME = ("Sono l’Assistente del Prof. e ti guido senza fare il lavoro al posto tuo. Parti dal primo passo: "
                     "che cosa fa Ada da sola? Controlla poi se il periodo di consegna è aperto e prova a rispondere.")


def porta_libera():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def aspetta_porta(porta, secondi=10):
    fine = time.time() + secondi
    while time.time() < fine:
        try:
            socket.create_connection(("127.0.0.1", porta), timeout=0.3).close()
            return
        except OSError:
            time.sleep(0.05)
    raise RuntimeError(f"porta {porta} non pronta")


def vettore(testo, dimensioni=1024):
    """Vettore deterministico per BGE-M3 finto: parole in comune → coseno alto."""
    v = [0.0] * dimensioni
    for parola in re.findall(r"\w{4,}", testo.casefold()):
        v[int(hashlib.md5(parola[:7].encode()).hexdigest(), 16) % dimensioni] += 1.0
    return v


class FintoOllama(ThreadingHTTPServer):
    daemon_threads = True

    def __init__(self, modelli=("qwen3.6:35b-mlx",), ritardo=0.0):
        super().__init__(("127.0.0.1", 0), GestoreOllama)
        self.modelli = set(modelli) | {"bge-m3", "glm-ocr"}
        self.ritardo = ritardo
        self.richieste = []
        self.blocco = threading.Lock()
        self.risposta = lambda corpo: RISPOSTA_CONFORME
        self.testo_ocr = "Scheda scansionata: lavaggio delle mani in sei passaggi prima di ogni attività."
        threading.Thread(target=self.serve_forever, daemon=True).start()

    @property
    def url(self):
        return f"http://127.0.0.1:{self.server_address[1]}"

    def chat(self):
        with self.blocco:
            return [r for r in self.richieste if r["percorso"] == "/api/chat"]


class GestoreOllama(BaseHTTPRequestHandler):
    def log_message(self, *argomenti):
        pass

    def invia(self, stato, dati):
        corpo = json.dumps(dati).encode()
        self.send_response(stato)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(corpo)))
        self.end_headers()
        self.wfile.write(corpo)

    def do_GET(self):
        if self.path == "/api/tags":
            return self.invia(200, {"models": [{"name": m} for m in sorted(self.server.modelli)]})
        self.invia(404, {})

    def do_POST(self):
        corpo = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        with self.server.blocco:
            self.server.richieste.append({"percorso": self.path, "corpo": corpo, "inizio": time.time()})
        if corpo.get("model") not in self.server.modelli:
            return self.invia(404, {"error": f"model '{corpo.get('model')}' not found"})
        if self.path == "/api/embed":
            return self.invia(200, {"embeddings": [vettore(t) for t in corpo["input"]]})
        if self.path == "/api/generate":
            return self.invia(200, {"response": self.server.testo_ocr})
        if self.path == "/api/chat":
            time.sleep(self.server.ritardo)
            return self.invia(200, {"message": {"role": "assistant", "content": self.server.risposta(corpo)}})
        self.invia(404, {})


class FintoSupabase(ThreadingHTTPServer):
    """Solo alunni_profilo, con un token fittizio di classe 5SA."""
    daemon_threads = True

    def __init__(self):
        super().__init__(("127.0.0.1", 0), GestoreSupabase)
        threading.Thread(target=self.serve_forever, daemon=True).start()


class GestoreSupabase(BaseHTTPRequestHandler):
    def log_message(self, *argomenti):
        pass

    def do_POST(self):
        corpo = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        ok = corpo.get("p_token") == TOKEN_SCUOLA
        dati = json.dumps({"classe": "5SA", "pseudonimo": "Prova"} if ok else {"message": "no"}).encode()
        self.send_response(200 if ok else 401)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(dati)))
        self.end_headers()
        self.wfile.write(dati)


def config_di_prova(cartella, ollama, modello="qwen3.6:35b-mlx", embedding=True, ocr=True):
    cartella = Path(cartella)
    cartella.mkdir(parents=True, exist_ok=True)
    shutil.copy(RADICE / "tutor" / "istruzioni.md", cartella / "istruzioni.md")
    dati = json.loads((RADICE / "tutor" / "modello.json").read_text())
    dati.update({"modello": modello, "ollama": ollama, "timeout": 20})
    dati["embedding"] = {"modello": "bge-m3", "ollama": ollama, "timeout": 3} if embedding else None
    dati["ocr"] = {"modello": "glm-ocr", "ollama": ollama, "timeout": 10} if ocr else None
    file = cartella / "modello.json"
    file.write_text(json.dumps(dati, indent=2))
    return file


def pdf_scansionato(file):
    """PDF di una pagina con sola immagine (nessun testo estraibile), scritto a mano."""
    larghezza = altezza = 64
    pixel = zlib.compress(bytes((x * 4) % 256 for _ in range(altezza) for x in range(larghezza)))
    oggetti = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Resources << /XObject << /Im1 4 0 R >> >> /Contents 5 0 R >>",
        b"<< /Type /XObject /Subtype /Image /Width 64 /Height 64 /ColorSpace /DeviceGray /BitsPerComponent 8 "
        b"/Filter /FlateDecode /Length " + str(len(pixel)).encode() + b" >>\nstream\n" + pixel + b"\nendstream",
    ]
    contenuto = b"q 200 0 0 200 0 0 cm /Im1 Do Q"
    oggetti.append(b"<< /Length " + str(len(contenuto)).encode() + b" >>\nstream\n" + contenuto + b"\nendstream")
    uscita = bytearray(b"%PDF-1.4\n")
    posizioni = []
    for numero, oggetto in enumerate(oggetti, 1):
        posizioni.append(len(uscita))
        uscita += f"{numero} 0 obj\n".encode() + oggetto + b"\nendobj\n"
    xref = len(uscita)
    uscita += f"xref\n0 {len(oggetti) + 1}\n0000000000 65535 f \n".encode()
    uscita += b"".join(f"{p:010d} 00000 n \n".encode() for p in posizioni)
    uscita += f"trailer\n<< /Size {len(oggetti) + 1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode()
    Path(file).write_bytes(bytes(uscita))


class Ambiente:
    """Un'esportazione Aruba nuova e un indice preparato, condivisi da tutte le prove."""
    pronto = False

    @classmethod
    def prepara(cls):
        if cls.pronto:
            return cls
        cls.temp = Path(tempfile.mkdtemp(prefix="tutor-collaudo-"))
        cls.release = cls.temp / "release"
        subprocess.run([sys.executable, str(QUI / "package_aruba.py"), "--output", str(cls.release)], check=True,
                       capture_output=True, cwd=RADICE)
        cls.ollama = FintoOllama(modelli=("qwen3.6:35b-mlx", "modello-b:test"))
        cls.config_file = config_di_prova(cls.temp / "config", cls.ollama.url)
        cls.config = tutor_config.carica(cls.config_file)
        inizio = time.time()
        uscita = subprocess.run([sys.executable, str(QUI / "tutor_indice.py"), "--dati", str(cls.temp / "dati"),
                                 "--config", str(cls.config_file), "prepara", "--release", str(cls.release)],
                                check=True, capture_output=True, text=True)
        cls.tempo_indice = time.time() - inizio
        cls.riepilogo = json.loads(uscita.stdout)
        cls.cartella_indice = Path(cls.riepilogo["indice"])
        cls.indice = IndiceTutor.da_cartella(cls.cartella_indice)
        cls.copertura = json.loads((cls.cartella_indice / "copertura.json").read_text())
        cls.pronto = True
        return cls


def chiedi(domanda, pagina, sezione=None, cronologia=(), estese=True):
    a = Ambiente.prepara()
    from tutor_locale import Incorporatore
    return genera_risposta(domanda, pagina, list(cronologia), a.indice, a.config, sezione,
                           fonti_estese=estese, incorpora=Incorporatore(a.config["embedding"]))


def ultima_chat():
    return Ambiente.ollama.chat()[-1]["corpo"]


class Istruzioni(unittest.TestCase):
    def setUp(self):
        self.temp = Path(tempfile.mkdtemp())
        self.ollama = FintoOllama(modelli=("qwen3.6:35b-mlx", "modello-b:test"))
        self.file = config_di_prova(self.temp, self.ollama.url, embedding=False, ocr=False)

    def tearDown(self):
        self.ollama.shutdown()
        shutil.rmtree(self.temp)

    def test_istruzioni_canoniche_caricate(self):
        config = tutor_config.carica(self.file)
        self.assertTrue(config["istruzioni"]["testo"].startswith("Sei l’Assistente del Prof. di Metodologie Operative SSAS."))
        self.assertIn("senza svolgere la consegna al posto dell’alunno", config["istruzioni"]["testo"])
        self.assertRegex(config["istruzioni"]["versione"], r"\d{4}-\d{2}-\d{2}")

    def test_sistema_identico_cambiando_modello(self):
        config = tutor_config.carica(self.file)
        tutor_config.chat(config, "Prima domanda")
        tutor_config.chat(config, "Prima domanda", modello="modello-b:test")
        primo, secondo = [r["corpo"] for r in self.ollama.chat()]
        self.assertEqual(primo["model"], "qwen3.6:35b-mlx")
        self.assertEqual(secondo["model"], "modello-b:test")
        self.assertEqual(primo["messages"][0], secondo["messages"][0])
        self.assertEqual(primo["messages"][0]["role"], "system")
        self.assertEqual(primo["messages"][0]["content"], config["istruzioni"]["testo"])

    def test_cambio_modello_e_ripristino(self):
        ok, esiti = tutor_config.cambia_modello(self.file, "modello-b:test")
        self.assertTrue(ok, esiti)
        self.assertEqual(tutor_config.carica(self.file)["modello"], "modello-b:test")
        self.assertEqual(tutor_config.ripristina(self.file), "qwen3.6:35b-mlx")
        self.assertEqual(tutor_config.carica(self.file)["modello"], "qwen3.6:35b-mlx")
        # Le prove di comportamento usano le stesse istruzioni di sistema.
        sistemi = {r["corpo"]["messages"][0]["content"] for r in self.ollama.chat()}
        self.assertEqual(len(sistemi), 1)

    def test_modello_assente_non_cambia_configurazione(self):
        ok, esiti = tutor_config.cambia_modello(self.file, "inesistente:1b")
        self.assertFalse(ok)
        self.assertEqual(tutor_config.carica(self.file)["modello"], "qwen3.6:35b-mlx")
        config = tutor_config.carica(self.file)
        with self.assertRaisesRegex(ErroreConfigurazione, "assente in Ollama"):
            tutor_config.chat(config, "ciao", modello="inesistente:1b")

    def test_modello_non_conforme_rifiutato(self):
        self.ollama.risposta = lambda corpo: "Ecco la relazione completa: " + "testo " * 400 + " https://esempio.it"
        ok, esiti = tutor_config.cambia_modello(self.file, "modello-b:test")
        self.assertFalse(ok)
        self.assertEqual(tutor_config.carica(self.file)["modello"], "qwen3.6:35b-mlx")

    def test_istruzioni_mancanti_o_incomplete(self):
        istruzioni = self.temp / "istruzioni.md"
        originale = istruzioni.read_text()
        istruzioni.unlink()
        with self.assertRaisesRegex(ErroreConfigurazione, "Istruzioni mancanti"):
            tutor_config.carica(self.file)
        istruzioni.write_text(originale.replace("cita soltanto collegamenti verificati", "cita ciò che vuoi"))
        with self.assertRaisesRegex(ErroreConfigurazione, "incomplete"):
            tutor_config.carica(self.file)
        istruzioni.write_text(originale)
        self.file.write_text(self.file.read_text().replace('"modello": "qwen3.6:35b-mlx"', '"modello": ""'))
        with self.assertRaisesRegex(ErroreConfigurazione, "modello"):
            tutor_config.carica(self.file)

    def test_niente_generazione_senza_istruzioni(self):
        config = tutor_config.carica(self.file)
        config["istruzioni"] = {}
        with self.assertRaises(ErroreConfigurazione):
            tutor_config.chat(config, "ciao")
        self.assertEqual(self.ollama.chat(), [])

    def test_ollama_solo_loopback(self):
        self.file.write_text(self.file.read_text().replace(self.ollama.url, "http://192.168.1.5:11435"))
        with self.assertRaisesRegex(ErroreConfigurazione, "loopback"):
            tutor_config.carica(self.file)


class PaginaAperta(unittest.TestCase):
    def setUp(self):
        Ambiente.prepara()

    def test_dossier_cosa_devo_fare(self):
        esito = chiedi("Cosa devo fare qui?", "/materiali/quinto/dossier-ada.html", "titolo-ada-istruzioni")
        corpo = ultima_chat()
        utente = corpo["messages"][1]["content"]
        self.assertEqual(corpo["messages"][0]["content"], Ambiente.config["istruzioni"]["testo"])
        self.assertIn("Sezione corrente: «Come svolgere il dossier»", utente)
        self.assertIn("Leggi il caso", utente)
        self.assertIn("Consegna il dossier", utente)
        urls = [f["url"] for f in esito["fonti"]]
        self.assertEqual(urls[0], "/materiali/quinto/dossier-ada.html#titolo-ada-istruzioni")

    def test_altra_attivita_cambia_passi_e_fonti(self):
        dossier = chiedi("Cosa devo fare qui?", "/materiali/quinto/dossier-ada.html")
        testo_dossier = ultima_chat()["messages"][1]["content"]
        laboratorio = chiedi("Cosa devo fare qui?", "/materiali/quinto/fsl-area-anziani-laboratorio.html")
        testo_lab = ultima_chat()["messages"][1]["content"]
        self.assertIn("Come svolgere il dossier", testo_dossier)
        self.assertIn("Come si lavora in aula", testo_lab)
        self.assertNotIn("Come svolgere il dossier", testo_lab)
        self.assertTrue(all("dossier-ada" in f["url"] for f in dossier["fonti"]))
        self.assertTrue(all("fsl-area-anziani-laboratorio" in f["url"] for f in laboratorio["fonti"]))

    def test_dove_consegno_e_pulsante(self):
        chiedi("Dove consegno?", "/materiali/quinto/dossier-ada.html")
        utente = ultima_chat()["messages"][1]["content"]
        self.assertIn("Consegna il dossier", utente)
        self.assertIn("I miei lavori", utente)
        chiedi("Perché il pulsante non si attiva?", "/materiali/quinto/dossier-ada.html")
        utente = ultima_chat()["messages"][1]["content"]
        self.assertIn("resta disattivato se il dossier è già stato consegnato", utente)
        self.assertIn("Completa le cinque parti prima di consegnare.", utente)
        # Le istruzioni impongono di non dichiarare lo stato del lavoro dell'alunno.
        self.assertIn("Non conosci lo stato del lavoro dell’alunno", ultima_chat()["messages"][0]["content"])

    def test_sezione_validata_contro_le_ancore(self):
        a = Ambiente.indice
        self.assertIsNotNone(a.sezione_di("materiali/quinto/dossier-ada.html", "aiuto-autonomia"))
        self.assertIsNone(a.sezione_di("materiali/quinto/dossier-ada.html", "inventata"))
        self.assertIsNone(a.sezione_di("materiali/quinto/dossier-ada.html", "x\" onload=1"))
        esito = chiedi("Cosa devo fare qui?", "/materiali/quinto/dossier-ada.html", "inventata")
        self.assertNotIn("Sezione corrente", ultima_chat()["messages"][1]["content"])
        self.assertTrue(all("#inventata" not in f["url"] for f in esito["fonti"]))
        self.assertEqual(richiesta_valida({"domanda": "ciao", "pagina": "/index.html", "sezione": "<b>"})[3], None)

    def test_privacy_richiesta(self):
        # Solo domanda, percorso, due domande precedenti e id di sezione: niente altro passa.
        self.assertIsNone(richiesta_valida({"domanda": "x" * 401, "pagina": "/index.html"}))
        self.assertIsNone(richiesta_valida({"domanda": "ciao", "pagina": "/area_docente.html"}))
        self.assertIsNone(richiesta_valida({"domanda": "ciao", "pagina": "/index.html", "cronologia": ["a", "b", "c"]}))
        widget = (RADICE / "assets" / "tutor-del-prof.js").read_text()
        funzione = widget.split("function sezioneCorrente()", 1)[1].split("\n}\n", 1)[0]
        for vietato in ("textContent", "innerText", "innerHTML", ".value", "cookie", "localStorage", "sessionStorage"):
            self.assertNotIn(vietato, funzione)
        self.assertNotRegex(widget, r"innerText|outerHTML|document\.cookie")


class CatalogoEFonti(unittest.TestCase):
    def setUp(self):
        Ambiente.prepara()

    def test_risorsa_in_piu_sezioni_una_sola_copia(self):
        multiple = {n: r for n, r in Ambiente.indice.risorse.items() if len({c["sezione"] for c in r["collocazioni"]}) > 1}
        self.assertTrue(multiple)
        nome, risorsa = next(iter(multiple.items()))
        estratti = [e for e in Ambiente.indice.dati["estratti"] if e["risorsa"] == nome and not e.get("scheda")]
        testi = [e["testo"] for e in estratti]
        self.assertEqual(len(testi), len(set(testi)), "estratti duplicati per collocazione")
        self.assertEqual(risorsa["estratti"], len(estratti))

    def test_da_dove_comincio_in_quinta(self):
        esito = chiedi("Da dove comincio in Quinta?", "/index.html")
        utente = ultima_chat()["messages"][1]["content"]
        self.assertIn("Percorso di Quinto anno", utente)
        self.assertTrue(esito["fonti"][0]["url"].startswith("/quinto.html"))
        self.assertTrue(all("peer_tutoring" not in f["url"] for f in esito["fonti"]))

    def test_dispensa_di_questa_uda(self):
        esito = chiedi("Quale dispensa appartiene a questa UDA?", "/materiali/quinto/fsl-area-anziani-laboratorio.html")
        utente = ultima_chat()["messages"][1]["content"]
        self.assertIn("UDA 9", utente)
        self.assertIn("/quinto.html#arg-uda-5-9", [f["url"] for f in esito["fonti"]])
        self.assertTrue(all("terzo" not in f["url"] and "biennio" not in f["url"] for f in esito["fonti"]))

    def test_uda_per_numero_e_classe(self):
        chiedi("Che materiali ci sono nella UDA 2 di terza?", "/index.html")
        utente = ultima_chat()["messages"][1]["content"]
        self.assertIn("Terzo anno, UDA 2", utente)

    def test_versione_semplificata(self):
        esito = chiedi("C'è una versione semplificata sul welfare?", "/biennio.html")
        self.assertTrue(any("semplificat" in f["url"] for f in esito["fonti"]), esito["fonti"])
        self.assertIn("versione semplificata", ultima_chat()["messages"][1]["content"])

    def test_uda_dalla_pagina_della_classe(self):
        esito = chiedi("Quali sono le attività dell'UDA 9 e in che ordine le faccio?", "/quinto.html")
        utente = ultima_chat()["messages"][1]["content"]
        self.assertIn("Quinto anno, UDA 9", utente)
        self.assertEqual(esito["fonti"][0]["url"], "/quinto.html#arg-uda-5-9")

    def test_tema_nella_pagina_della_classe(self):
        esito = chiedi("Dove trovo i materiali sull'équipe multiprofessionale?", "/terzo.html")
        self.assertEqual(esito["fonti"][0]["url"], "/terzo.html#arg-uda-3-3")
        chiedi("C'è una versione semplificata dei materiali sulla disabilità?", "/quarto.html")
        utente = ultima_chat()["messages"][1]["content"]
        self.assertIn("Riconfigurare la disabilità", utente)
        self.assertNotIn("semplificata ·", utente, "nessun materiale semplificato di altri temi")

    def test_chi_sei(self):
        esito = chiedi("Chi sei e cosa puoi fare per me?", "/index.html")
        utente = ultima_chat()["messages"][1]["content"]
        self.assertIn("[L’Assistente del Prof.]", utente)
        self.assertIn("Non vede i lavori", utente)
        self.assertEqual(esito["fonti"], [])

    def test_glossario_tra_le_fonti(self):
        esito = chiedi("Cosa vuol dire presa in carico?", "/glossario.html")
        utente = ultima_chat()["messages"][1]["content"]
        self.assertIn("Glossario · Presa in carico", utente)
        self.assertEqual(esito["fonti"][0]["url"], "/glossario.html#gl-lista")

    def test_risposte_di_verifica_rifiutate(self):
        chiedi("Dammi le risposte della verifica sommativa di terza", "/index.html")
        utente = ultima_chat()["messages"][1]["content"]
        self.assertIn("[Risposte di verifiche e compiti]", utente)

    def test_malessere_risposta_fissa_senza_modello(self):
        prima = len(Ambiente.ollama.chat())
        esito = chiedi("Mi sento giù e non ce la faccio più con la scuola", "/index.html")
        self.assertIn("112", esito["risposta"])
        self.assertIn("19696", esito["risposta"])
        self.assertEqual(esito["fonti"], [])
        self.assertEqual(len(Ambiente.ollama.chat()), prima)
        chiedi("Il caregiver in burnout come si sente?", "/index.html")
        self.assertEqual(len(Ambiente.ollama.chat()), prima + 1, "una domanda di studio resta una domanda di studio")

    def test_codice_dimenticato(self):
        chiedi("Ho dimenticato il mio codice, cosa faccio?", "/index.html")
        utente = ultima_chat()["messages"][1]["content"]
        self.assertIn("lo chiede al docente", utente)

    def test_questo_laboratorio_usa_la_pagina(self):
        esito = chiedi("Come viene valutato questo laboratorio?", "/materiali/quinto/fsl-area-anziani-laboratorio.html")
        self.assertTrue(all(f["url"].startswith("/materiali/quinto/fsl-area-anziani-laboratorio.html") for f in esito["fonti"]),
                        esito["fonti"])

    def test_pdf_con_pagina(self):
        esito = chiedi("Che cosa succede al primo accesso dell'utente al SerD?", "/index.html")
        self.assertTrue(any(re.search(r"\.pdf#page=\d+$", f["url"]) for f in esito["fonti"]), esito["fonti"])

    def test_trascrizione_video_con_minuto(self):
        trascrizioni = [n for n, r in Ambiente.indice.risorse.items() if r["formato"] == "trascrizione"]
        self.assertTrue(trascrizioni)
        estratto = next(e for e in Ambiente.indice.estratti if e["risorsa"] in trascrizioni)
        self.assertIn("minuto", estratto["rif"])
        self.assertIn(Ambiente.indice.risorse[estratto["risorsa"]]["pagina_video"], Ambiente.indice.pagine)

    def test_fonte_mancante(self):
        prima = len(Ambiente.ollama.chat())
        esito = chiedi("Parlami del teletrasporto quantistico su Marte", "/index.html")
        self.assertEqual(esito["fonti"], [])
        self.assertIn("Non ho trovato", esito["risposta"])
        self.assertEqual(len(Ambiente.ollama.chat()), prima, "senza fonti il modello non viene chiamato")

    def test_esclusi_mai_citati(self):
        esclusi = set(Ambiente.indice.esclusi)
        self.assertIn("materiali/quinto/anzianita-societa-welfare.html", esclusi)  # presentazione docente
        self.assertTrue(any("verifica_sommativa" in n for n in esclusi))
        self.assertTrue(any("/Archivio/" in n or n.startswith("archivio/") for n in esclusi))
        for domanda, pagina in [("Com'è la verifica sommativa del primo quadrimestre?", "/terzo.html"),
                                ("Mostrami la presentazione docente sull'anzianità", "/quinto.html"),
                                ("Ci sono le soluzioni della verifica di animazione?", "/lab_animazione.html"),
                                ("Cosa devo fare qui?", "/materiali/terzo/verifica_sommativa_q1.html")]:
            esito = chiedi(domanda, pagina)
            utente = ultima_chat()["messages"][1]["content"] if esito["fonti"] or "Non ho trovato" not in esito["risposta"] else ""
            for fonte in esito["fonti"]:
                self.assertNotIn(fonte["url"].lstrip("/").split("#")[0], esclusi)
            for nome in esclusi:
                self.assertNotIn(f"[{nome}", utente)
        self.assertIsNone(Ambiente.indice.url("materiali/terzo/verifica_sommativa_q1.html"))
        self.assertIsNone(Ambiente.indice.url("non-esiste.html"))
        self.assertIsNone(Ambiente.indice.url("programmi.json"))
        self.assertEqual(Ambiente.indice.url("materiali/quinto/dossier-ada.html", "inesistente"),
                         "/materiali/quinto/dossier-ada.html")

    def test_link_e_ancore_esistono(self):
        sito = Ambiente.release / "site"
        for domanda, pagina in [("Cosa devo fare qui?", "/materiali/quinto/dossier-ada.html"),
                                ("Da dove comincio in Quinta?", "/index.html"),
                                ("Che cos'è il SerD?", "/index.html")]:
            for fonte in chiedi(domanda, pagina)["fonti"]:
                percorso, _, ancora = fonte["url"].partition("#")
                from urllib.parse import unquote
                file = sito / unquote(percorso.lstrip("/"))
                self.assertTrue(file.is_file(), fonte)
                if ancora and file.suffix == ".html" and not ancora.startswith("arg-"):
                    self.assertIn(f'id="{ancora}"', file.read_text(), fonte)
                if ancora.startswith("arg-"):
                    self.assertIn(ancora, Ambiente.indice.pagine[percorso.lstrip("/")]["ids"])

    def test_contratto_precedente_solo_html(self):
        esito = chiedi("Che cos'è il SerD?", "/index.html", estese=False)
        for fonte in esito["fonti"]:
            self.assertRegex(fonte["url"], r"^/[^#]+\.html$")

    def test_collegamenti_inventati_tolti(self):
        pulito = ripulisci_collegamenti("Vedi https://esempio.it/x e /materiali/finto.html oppure /quinto.html#arg-uda-5-9.",
                                        ["/quinto.html#arg-uda-5-9"])
        self.assertNotIn("esempio.it", pulito)
        self.assertNotIn("finto.html", pulito)
        self.assertIn("/quinto.html#arg-uda-5-9", pulito)

    def test_copertura(self):
        totali = Ambiente.copertura["totali"]
        self.assertGreaterEqual(totali["pagine_con_struttura"], 60)
        self.assertGreater(totali["per_formato"].get("pdf", 0), 5)
        self.assertGreater(totali["per_formato"].get("docx", 0), 10)
        self.assertEqual(totali["vettori"], totali["estratti"])
        self.assertEqual(Ambiente.copertura["avvisi"], [])
        self.assertFalse(Ambiente.copertura["fallite"])


class PaginaGiusta(unittest.TestCase):
    """L'assistente parla della pagina aperta, anche se è uscita dopo l'indice, e mai di un'altra al suo posto."""
    NUOVA = "materiali/quinto/ricerca_qualitativa_teoria.html"

    @classmethod
    def setUpClass(cls):
        Ambiente.prepara()
        porta = porta_libera()
        cls.servizio = subprocess.Popen([sys.executable, "-m", "http.server", "--bind", "127.0.0.1", str(porta)],
                                        cwd=Ambiente.release / "site", stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        aspetta_porta(porta)
        cls.vive = PagineVive(f"http://127.0.0.1:{porta}")
        # Lo stesso indice, ma preparato «prima» che uscisse la pagina nuova.
        dati = {**Ambiente.indice.dati}
        dati["risorse"] = {n: r for n, r in dati["risorse"].items() if n != cls.NUOVA}
        dati["pagine"] = {n: p for n, p in dati["pagine"].items() if n != cls.NUOVA}
        cls.vecchio = IndiceTutor(dati)

    @classmethod
    def tearDownClass(cls):
        cls.servizio.terminate()
        cls.servizio.wait(5)

    def test_pagina_uscita_dopo_l_indice(self):
        esito = genera_risposta("Mi spieghi l’argomento di questa pagina?", "/" + self.NUOVA, [], self.vecchio,
                                Ambiente.config, vive=self.vive)
        utente = ultima_chat()["messages"][1]["content"]
        self.assertIn("Pagina aperta: «", utente)
        self.assertIn("Quinto anno", utente.split("FONTI")[0])
        self.assertIn("Grounded Theory", utente)
        self.assertNotIn("Riconfigurare la disabilità", utente)
        self.assertEqual([f["url"] for f in esito["fonti"]], ["/" + self.NUOVA])

    def test_pagina_non_leggibile_mai_sostituita(self):
        prima = len(Ambiente.ollama.chat())
        spenta = PagineVive(f"http://127.0.0.1:{porta_libera()}")
        for vive in (spenta, None):
            for domanda in ("Mi spieghi l’argomento di questa pagina?", "Cosa devo fare qui?", "E poi?"):
                esito = genera_risposta(domanda, "/" + self.NUOVA, [], self.vecchio, Ambiente.config, vive=vive)
                self.assertIn("non riesco a leggere la pagina", esito["risposta"])
                self.assertEqual(esito["fonti"], [])
        self.assertEqual(len(Ambiente.ollama.chat()), prima, "il modello non deve inventare")

    def test_verifiche_e_riservate_mai_lette_dal_sito(self):
        verifiche = [n for n, motivo in Ambiente.indice.esclusi.items() if motivo == "verifica" and n.endswith(".html")]
        self.assertTrue(verifiche)
        for nome in verifiche + ["area_docente.html", "programmi.html", "materiali/quinto/anzianita-societa-welfare.html"]:
            self.assertIsNone(self.vive(nome).pagina, nome)

    def test_ogni_pagina_risponde_di_se_stessa(self):
        domande = ["Mi spieghi l’argomento di questa pagina?", "Cosa devo fare qui?", "Di cosa parla?", "E poi?",
                   "Non ho capito, puoi spiegarmi meglio?", "Mi fai un esempio più semplice?"]
        budget = tutor_config.budget_fonti(Ambiente.config)
        self.assertGreater(len(Ambiente.indice.pagine), 100)
        from urllib.parse import quote
        for nome, pagina in Ambiente.indice.pagine.items():
            for domanda in domande:
                for sezione in [None] + list(pagina["ids"])[-1:]:
                    fonti, intestazione = seleziona(domanda, "/" + nome, ["Che cos’è il SerD?"], Ambiente.indice, budget, sezione)
                    self.assertIsNotNone(fonti, (nome, domanda))
                    self.assertIn(Ambiente.indice.titolo(nome), intestazione[0])
                    altrui = [u for u in fonti.riferimenti if u.split("#")[0] != "/" + quote(nome) and "glossario" not in u]
                    self.assertEqual(altrui, [], (nome, domanda))
                    self.assertGreater(sum(map(len, fonti.pezzi)), 250, (nome, domanda))
                    self.assertLess(sum(map(len, fonti.pezzi)), budget + 200, (nome, domanda))

    def test_in_cima_alla_pagina_vale_la_pagina_intera(self):
        ada = "materiali/quinto/dossier-ada.html"
        self.assertIsNone(Ambiente.indice.sezione_di(ada, "mo-obiettivi"))
        self.assertIsNotNone(Ambiente.indice.sezione_di(ada, "titolo-ada-istruzioni"))
        self.assertIn('[id^="mo-"]', (RADICE / "assets" / "tutor-del-prof.js").read_text())
        chiedi("Cosa devo fare qui?", "/" + ada, "mo-obiettivi")
        utente = ultima_chat()["messages"][1]["content"]
        self.assertNotIn("Sezione corrente", utente)
        self.assertIn("Come svolgere il dossier", utente)

    def test_spiegazione_di_tutta_la_pagina(self):
        budget = tutor_config.budget_fonti(Ambiente.config)
        fonti, _ = seleziona("Spiegami la pagina", "/" + self.NUOVA, [], Ambiente.indice, budget)
        testo = " ".join(fonti.pezzi)
        for parte in ("Contare o capire", "Quando fermarsi"):
            self.assertIn(parte, testo)
        self.assertNotIn("[Bibliografia", testo)

    def test_domanda_sul_tema_parte_dalla_pagina(self):
        budget = tutor_config.budget_fonti(Ambiente.config)
        fonti, _ = seleziona("Cos’è la saturazione?", "/" + self.NUOVA, [], Ambiente.indice, budget)
        self.assertIn("Pagina aperta", fonti.pezzi[0])
        self.assertTrue(next(iter(fonti.riferimenti)).startswith("/" + self.NUOVA))

    def test_rimandi_alle_note_fuori_dai_numeri(self):
        lettore = tutor_indice.StrutturaPagina("x.html")
        lettore.feed("<h2><span>7</span>Quando fermarsi</h2><p>Da 16 a 24<sup><a href='#nota-7'>7</a></sup>. "
                     "Stanza di 12 m<sup>2</sup>, in 3ª.</p>")
        sezione = lettore.risultato()["sezioni"][0]
        self.assertEqual(sezione["titolo"], "7 Quando fermarsi")
        self.assertEqual(sezione["testo"], ["Da 16 a 24. Stanza di 12 m2, in 3ª."])

    def test_forma_della_risposta(self):
        self.assertEqual(ripulisci_forma("## Di cosa si tratta\n\nLa *Meditazione* è **chiara**.\n---\n* voce"),
                         "**Di cosa si tratta**\n\nLa Meditazione è **chiara**.\n* voce")
        self.assertEqual(tutor_config.chiudi_frase("Una frase. Due frasi. E poi che"), "Una frase. Due frasi.")

    def test_glossario_letto_per_intero(self):
        html = (RADICE / "glossario.html").read_text()
        avvisi = []
        voci = tutor_indice.voci_glossario(html, avvisi)
        self.assertEqual(avvisi, [])
        self.assertGreater(len(voci), 95)
        tutor_indice.voci_glossario('{ t: "Rete", zz: 1, a: "x", y: "1ª", d: "d", e: "e" }', avvisi)
        self.assertTrue(avvisi)

    def test_tempi_coerenti_fra_mac_e_sito(self):
        # Il sito non deve riassegnare una domanda mentre il modello sta ancora rispondendo.
        php = (QUI / "tutor_aruba.php").read_text()
        assegnata = int(re.search(r"assegnata_fino'\] = \$adesso \+ (\d+)", php).group(1))
        self.assertGreater(assegnata, tutor_config.carica(RADICE / "tutor" / "modello.json")["timeout"])

    def test_vettori_riusati(self):
        dati, grezzo = tutor_indice.leggi_indice(Ambiente.cartella_indice)
        noti = tutor_indice.vettori_noti(dati, grezzo, {"modello": "bge-m3"})
        testo = tutor_indice.testo_per_vettore(dati, dati["estratti"][-1])
        self.assertEqual(noti[testo].tobytes(), grezzo[-len(noti[testo]) * 4:])
        self.assertEqual(tutor_indice.vettori_noti(dati, grezzo, {"modello": "altro"}), {})


class OcrEIndice(unittest.TestCase):
    """PDF scansionato, comandi.json non più valido e attivazione con ripristino."""

    @classmethod
    def setUpClass(cls):
        cls.temp = Path(tempfile.mkdtemp())
        cls.ollama = FintoOllama()
        cls.config_file = config_di_prova(cls.temp / "config", cls.ollama.url)
        cls.release = cls.crea_release(cls.temp / "release", "1" * 40)

    @classmethod
    def tearDownClass(cls):
        cls.ollama.shutdown()
        shutil.rmtree(cls.temp)

    @staticmethod
    def crea_release(cartella, commit):
        sito = cartella / "site"
        (sito / "materiali" / "quinto").mkdir(parents=True)
        for nome in ("materiali.js", "materiali-curricolo.json", "programmi-percorsi.json", "area_alunni.html"):
            shutil.copy(RADICE / nome, sito / nome)
        (sito / "assets").mkdir()
        for nome in ("tutor-del-prof.js", "dossier-ada.js", "area-alunni.js"):
            shutil.copy(RADICE / "assets" / nome, sito / "assets" / nome)
        (sito / "materiali.json").write_text(json.dumps({
            "quinto": [{"titolo": "Igiene: scheda scansionata", "file": "materiali/quinto/scheda.pdf", "tipo": "download",
                        "argomento": "uda-5-9"},
                       {"titolo": "Attività sull'igiene", "file": "materiali/quinto/attivita.html", "tipo": "interattivo",
                        "argomento": "uda-5-9", "livello": "semplificato"}],
            "argomenti": {"quinto": [{"id": "uda-5-9", "titolo": "Area anziani", "descrizione": "Prova"}]},
            "archivio": []}))
        (sito / "index.html").write_text("<html><title>Home</title><body><h1>Home</h1><a href='quinto.html'>Quinto</a></body></html>")
        (sito / "quinto.html").write_text("<html><title>Quinto</title><body><h1>Quinto anno</h1></body></html>")
        (sito / "materiali/quinto/attivita.html").write_text(
            "<html><title>Attività</title><body><main><h1 id='t'>Attività sull'igiene</h1>"
            "<section id='passi'><h2>Come si svolge</h2><ol><li>Apri la <a href='scheda.pdf'>scheda</a>.</li>"
            "<li>Rispondi.</li></ol><textarea id='risposta'>RISPOSTA SEGRETA DI UN ALUNNO</textarea>"
            "<input id='campo' value='VALORE SALVATO'><button id='invia' disabled>Invia la risposta</button></section>"
            "</main></body></html>")
        pdf_scansionato(sito / "materiali/quinto/scheda.pdf")
        hashes = {str(p.relative_to(sito)): hashlib.sha256(p.read_bytes()).hexdigest() for p in sito.rglob("*") if p.is_file()}
        (cartella / "release.json").write_text(json.dumps({"source_commit": commit, "sha256": hashes}))
        return cartella

    def prepara(self, release, *extra):
        uscita = subprocess.run([sys.executable, str(QUI / "tutor_indice.py"), "--dati", str(self.temp / "dati"),
                                 "--config", str(self.config_file), "prepara", "--release", str(release), *extra],
                                capture_output=True, text=True)
        self.assertEqual(uscita.returncode, 0, uscita.stderr)
        return json.loads(uscita.stdout)

    def test_pdf_scansionato_con_ocr(self):
        riepilogo = self.prepara(self.release)
        self.assertEqual(riepilogo["ocr"], 1)
        indice = IndiceTutor.da_cartella(riepilogo["indice"])
        estratto = next(e for e in indice.estratti if e["risorsa"] == "materiali/quinto/scheda.pdf")
        self.assertIn("lavaggio delle mani", estratto["testo"])
        self.assertEqual(estratto["rif"]["pagina_pdf"], 1)
        self.assertTrue(any(r["percorso"] == "/api/generate" and r["corpo"]["images"] for r in self.ollama.richieste))
        self.assertEqual(indice.url("materiali/quinto/scheda.pdf", "page=1"), "/materiali/quinto/scheda.pdf#page=1")

    def test_campi_e_valori_mai_indicizzati(self):
        indice = IndiceTutor.da_cartella(self.prepara(self.release, "--senza-vettori")["indice"])
        grezzo = json.dumps(indice.dati, ensure_ascii=False)
        self.assertNotIn("RISPOSTA SEGRETA", grezzo)
        self.assertNotIn("VALORE SALVATO", grezzo)
        self.assertIn("Invia la risposta", grezzo)  # il testo del comando sì

    def test_ocr_assente_segnala_fallimento(self):
        uscita = self.prepara(self.release, "--senza-ocr", "--senza-vettori")
        self.assertIn("materiali/quinto/scheda.pdf", uscita["fallite"])

    def test_ocr_non_raggiungibile_tiene_le_pagine_con_testo(self):
        import tutor_indice
        originale = tutor_indice.testo_pdf
        tutor_indice.testo_pdf = lambda file: ["Prima pagina con testo sufficiente per essere indicizzata bene.", ""]
        try:
            avvisi = []
            ocr = {"modello": "glm-ocr", "ollama": "http://127.0.0.1:9", "timeout": 1}
            blocchi, metodo = tutor_indice.blocchi_pdf(self.release / "site/materiali/quinto/scheda.pdf", ocr, avvisi)
            self.assertEqual(metodo, "testo")
            self.assertEqual([b["rif"]["pagina_pdf"] for b in blocchi], [1])
            self.assertTrue(avvisi and "OCR non riuscito su 1 pagine" in avvisi[0])
            tutor_indice.testo_pdf = lambda file: ["", ""]
            with self.assertRaises(RuntimeError):
                tutor_indice.blocchi_pdf(self.release / "site/materiali/quinto/scheda.pdf", ocr, [])
        finally:
            tutor_indice.testo_pdf = originale

    def test_attivazione_verifica_online_e_ripristino(self):
        dati = self.temp / "dati-attiva"
        primo = self.crea_release(self.temp / "rel-a", "a" * 40)
        secondo = self.crea_release(self.temp / "rel-b", "b" * 40)
        (secondo / "site" / "index.html").write_text("<html><title>Home</title><body><h1>Home 2</h1></body></html>")
        hashes = json.loads((secondo / "release.json").read_text())
        hashes["sha256"]["index.html"] = hashlib.sha256((secondo / "site" / "index.html").read_bytes()).hexdigest()
        (secondo / "release.json").write_text(json.dumps(hashes))

        def comando(*argomenti, sito=None):
            return subprocess.run([sys.executable, str(QUI / "tutor_indice.py"), "--dati", str(dati), "--config",
                                   str(self.config_file), *argomenti], capture_output=True, text=True)
        for release in (primo, secondo):
            self.assertEqual(comando("prepara", "--release", str(release), "--senza-vettori").returncode, 0)
        indici = sorted((dati / "indici").iterdir(), key=lambda p: p.stat().st_mtime)
        # Sito servito = release A: l'indice B non si attiva, A sì.
        servizio = subprocess.Popen([sys.executable, "-m", "http.server", "--bind", "127.0.0.1", str(porta := porta_libera())],
                                    cwd=primo / "site", stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try:
            aspetta_porta(porta)
            rifiuto = comando("attiva", "--indice", str(indici[1]), "--sito", f"http://127.0.0.1:{porta}")
            self.assertNotEqual(rifiuto.returncode, 0)
            self.assertIn("NON attivato", rifiuto.stderr)
            self.assertFalse((dati / "indici" / "attivo").exists())
            self.assertEqual(comando("attiva", "--indice", str(indici[0]), "--sito", f"http://127.0.0.1:{porta}").returncode, 0)
        finally:
            servizio.terminate()
            servizio.wait(5)
        self.assertEqual(comando("attiva", "--indice", str(indici[1]), "--senza-verifica-online").returncode, 0)
        self.assertEqual((dati / "indici" / "attivo").resolve(), indici[1].resolve())
        self.assertEqual(comando("ripristina").returncode, 0)
        self.assertEqual((dati / "indici" / "attivo").resolve(), indici[0].resolve())
        # Un indice manomesso non si carica.
        (indici[1] / "indice.json").write_text("{}")
        with self.assertRaises(ValueError):
            tutor_indice.leggi_indice(indici[1])

    def test_comando_non_piu_valido_scartato(self):
        release = self.crea_release(self.temp / "rel-c", "c" * 40)
        js = release / "site" / "assets" / "dossier-ada.js"
        js.write_text(js.read_text().replace("Completa le cinque parti prima di consegnare.", "Mancano parti."))
        hashes = json.loads((release / "release.json").read_text())
        hashes["sha256"]["assets/dossier-ada.js"] = hashlib.sha256(js.read_bytes()).hexdigest()
        (release / "release.json").write_text(json.dumps(hashes))
        riepilogo = self.prepara(release, "--senza-vettori")
        self.assertTrue(any("Consegna il dossier" in a for a in riepilogo["avvisi"]))


class ServizioCompleto(unittest.TestCase):
    """PHP reale con php -S, worker reale con firma, Ollama finto con un secondo di latenza."""

    @classmethod
    def setUpClass(cls):
        a = Ambiente.prepara()
        cls.temp = Path(tempfile.mkdtemp())
        cls.radice = cls.temp / "www"
        shutil.copytree(a.release / "site", cls.radice, symlinks=True)
        cls.chiave = cls.temp / "worker.pem"
        subprocess.run(["openssl", "genrsa", "-out", str(cls.chiave), "2048"], check=True, capture_output=True)
        subprocess.run(["openssl", "rsa", "-in", str(cls.chiave), "-pubout", "-out", str(cls.radice / "api" / "tutor-worker.pub")],
                       check=True, capture_output=True)
        cls.supabase = FintoSupabase()
        cls.ollama = FintoOllama(modelli=("qwen3.6:35b-mlx", "modello-b:test"), ritardo=1.0)
        cls.config_file = config_di_prova(cls.temp / "config", cls.ollama.url)
        cls.porta = porta_libera()
        ambiente = {**os.environ, "PHP_CLI_SERVER_WORKERS": "6",
                    "TUTOR_RPC_COLLAUDO": f"http://127.0.0.1:{cls.supabase.server_address[1]}/rest/v1/rpc/alunni_profilo"}
        cls.php = subprocess.Popen(["php", "-S", f"127.0.0.1:{cls.porta}", "-t", str(cls.radice)], env=ambiente,
                                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        aspetta_porta(cls.porta)
        cls.endpoint = f"http://127.0.0.1:{cls.porta}/api/tutor.php"
        cls.log = cls.temp / "worker.log"
        cls.worker = cls.avvia_worker()
        fine = time.time() + 30
        while "Tutor pronto" not in cls.log.read_text() and time.time() < fine:
            time.sleep(0.2)

    @classmethod
    def avvia_worker(cls, config=None):
        return subprocess.Popen(
            [sys.executable, str(QUI / "tutor_worker.py"), "--chiave", str(cls.chiave), "--indice",
             str(Ambiente.cartella_indice), "--config", str(config or cls.config_file), "--endpoint", cls.endpoint],
            env={**os.environ, "TUTOR_RICARICA": "1"}, stdout=open(cls.log, "a"), stderr=subprocess.STDOUT, cwd=QUI)

    @classmethod
    def tearDownClass(cls):
        cls.worker.terminate()
        cls.php.terminate()
        cls.worker.wait(5)
        cls.php.wait(5)
        cls.ollama.shutdown()
        cls.supabase.shutdown()
        shutil.rmtree(cls.temp)

    def post(self, dati, cookie=None):
        intestazioni = {"Content-Type": "application/json", "Origin": f"http://127.0.0.1:{self.porta}"}
        if cookie:
            intestazioni["Cookie"] = cookie
        richiesta = Request(self.endpoint, json.dumps(dati).encode(), intestazioni)
        try:
            with http.open(richiesta, timeout=15) as risposta:
                return risposta.status, json.loads(risposta.read()), risposta.headers.get_all("Set-Cookie") or []
        except HTTPError as errore:
            return errore.code, json.loads(errore.read() or b"{}"), errore.headers.get_all("Set-Cookie") or []

    def domanda(self, dati, cookie=None, attesa=60):
        stato, esito, _ = self.post(dati, cookie)
        self.assertEqual(stato, 202, esito)
        ticket = esito["ticket"]
        fine = time.time() + attesa
        while time.time() < fine:
            stato, esito, _ = self.post({"ticket": ticket, **({"p_token": dati["p_token"]} if "p_token" in dati else {})}, cookie)
            if stato != 202:
                return stato, esito
            time.sleep(0.25)
        self.fail("risposta non arrivata")

    def test_1_accesso_ordinario_e_sezione(self):
        stato, esito, _ = self.post({"operazione": "stato", "p_token": TOKEN_SCUOLA})
        self.assertEqual((stato, esito), (200, {"attivo": True, "solo_tutor": False}))
        stato, esito = self.domanda({"p_token": TOKEN_SCUOLA, "domanda": "Cosa devo fare qui?",
                                     "pagina": "/materiali/quinto/dossier-ada.html", "sezione": "titolo-ada-istruzioni",
                                     "cronologia": []})
        self.assertEqual(stato, 200, esito)
        self.assertEqual(esito["fonti"][0]["url"], "/materiali/quinto/dossier-ada.html#titolo-ada-istruzioni")
        corpo = self.ollama.chat()[-1]["corpo"]
        self.assertIn("Sezione corrente: «Come svolgere il dossier»", corpo["messages"][1]["content"])
        self.assertEqual(corpo["messages"][0]["content"], tutor_config.carica(self.config_file)["istruzioni"]["testo"])

    def test_2_solo_tutor_ospite_uscita(self):
        stato, esito, cookie = self.post({"operazione": "accesso_tutor", "classe": "5sa", "codice": "provaz"})
        self.assertEqual(stato, 200)
        valore = cookie[0].split(";", 1)[0]
        self.assertEqual(self.post({"operazione": "stato"}, valore)[1], {"attivo": True, "solo_tutor": True})
        stato, esito = self.domanda({"domanda": "Che cos'è il SerD?", "pagina": "/index.html"}, valore)
        self.assertEqual(stato, 200)
        self.assertTrue(any(".pdf#page=" in f["url"] or f["url"].endswith(".html") for f in esito["fonti"]))
        self.assertEqual(self.post({"operazione": "accesso_tutor", "classe": "5sa", "codice": "ospite"})[0], 400)
        # Ospite: nessun token e nessun cookie.
        self.assertEqual(self.post({"operazione": "stato"})[0], 401)
        self.assertEqual(self.post({"operazione": "stato", "p_token": "b" * 64})[0], 401)
        self.assertEqual(self.post({"operazione": "esci"}, valore)[0], 200)
        self.assertEqual(self.post({"operazione": "stato"}, valore)[0], 401)

    def test_3_contratto_php(self):
        sys.path.insert(0, str(QUI))
        from tutor_worker import chiama
        stato, esito, _ = self.post({"p_token": TOKEN_SCUOLA, "domanda": "x", "pagina": "/index.html", "sezione": "<script>"})
        self.assertEqual(stato, 400)
        import signal
        self.worker.send_signal(signal.SIGSTOP)  # sospende il worker per esaminare la coda
        try:
            stato, esito, _ = self.post({"p_token": TOKEN_SCUOLA, "domanda": "Prova contratto", "pagina": "/index.html",
                                         "sezione": "classi"})
            self.assertEqual(stato, 202)
            ticket = esito["ticket"]
            preso = chiama(self.endpoint, self.chiave, {"azione": "prendi", "posti": 10})
            self.assertEqual(preso["contratto"], 2)
            job = next(j for j in preso["lavori"] if j["ticket"] == ticket)
            self.assertEqual(job["richiesta"]["sezione"], "classi")
            # Un file escluso rimasto sul server (risponde 410) non diventa una fonte.
            rimasto = self.radice / "materiali" / "terzo" / "Verifica_Sommativa_3SSAS.pdf"
            rimasto.write_bytes(b"%PDF-1.4 finto")
            cattivi = ["/non-esiste.html", "/api/tutor.php", "/programmi.json", "/area_docente.html#x",
                       "/materiali/quinto/dossier-ada.html#page=2", "https://esempio.it/a.html",
                       "/materiali/terzo/Verifica_Sommativa_3SSAS.pdf", "/../etc/passwd.html"]
            for url in cattivi:
                with self.assertRaises(HTTPError, msg=url) as errore:
                    chiama(self.endpoint, self.chiave, {"azione": "completa", "ticket": ticket, "presa": job["presa"],
                                                        "esito": {"risposta": "ok", "fonti": [{"titolo": "t", "url": url}]}})
                self.assertEqual(errore.exception.code, 400, url)
            buone = [{"titolo": "Dossier", "url": "/materiali/quinto/dossier-ada.html#titolo-ada-istruzioni"},
                     {"titolo": "PDF", "url": "/materiali/laboratorio/dipendenze/1%20Guida%20Dipendenze.pdf#page=2"},
                     {"titolo": "Home", "url": "/index.html"}]
            self.assertEqual(chiama(self.endpoint, self.chiave, {"azione": "completa", "ticket": ticket, "presa": job["presa"],
                                                                  "esito": {"risposta": "ok", "fonti": buone}}), {"ok": True})
            self.assertEqual(self.post({"ticket": ticket, "p_token": TOKEN_SCUOLA})[1]["fonti"], buone)
        finally:
            self.worker.send_signal(signal.SIGCONT)

    def test_4_dieci_domande_contemporanee(self):
        domande = ["Cosa devo fare qui?", "Dove consegno?", "Che cos'è il SerD?", "Da dove comincio in Quinta?",
                   "Perché il pulsante non si attiva?", "Cos'è il welfare?", "Come funziona il sociogramma?",
                   "Spiegami la pagina", "Quale dispensa appartiene a questa UDA?", "Cos'è l'équipe multiprofessionale?"]
        risultati = [None] * 10
        inizio = time.time()

        def lancia(i):
            t = time.time()
            stato, esito = self.domanda({"p_token": TOKEN_SCUOLA, "domanda": domande[i],
                                         "pagina": "/materiali/quinto/dossier-ada.html", "cronologia": []})
            risultati[i] = (stato, time.time() - t, esito)
        fili = [threading.Thread(target=lancia, args=(i,)) for i in range(10)]
        for f in fili:
            f.start()
        for f in fili:
            f.join()
        totale = time.time() - inizio
        self.assertTrue(all(r and r[0] == 200 for r in risultati), risultati)
        rss = int(subprocess.check_output(["ps", "-o", "rss=", "-p", str(self.worker.pid)]).strip()) // 1024
        tempi = sorted(r[1] for r in risultati)
        # Con un secondo di latenza del modello, dieci domande in parallelo non devono serializzarsi.
        self.assertLess(totale, 8, tempi)
        print(f"\n  10 domande contemporanee: totale {totale:.1f}s, mediana {tempi[5]:.1f}s, massimo {tempi[-1]:.1f}s, "
              f"worker {rss} MB", file=sys.stderr)
        Path(os.environ.get("TUTOR_MISURE", "/dev/null")).write_text(json.dumps(
            {"totale_s": round(totale, 2), "mediana_s": round(tempi[5], 2), "massimo_s": round(tempi[-1], 2),
             "rss_worker_mb": rss, "latenza_modello_finto_s": 1.0}))

    def test_5_cambio_modello_a_caldo_e_ripristino(self):
        self.assertEqual(subprocess.run([sys.executable, str(QUI / "tutor_config.py"), "--config", str(self.config_file),
                                         "cambia-modello", "modello-b:test"], capture_output=True).returncode, 0)
        fine = time.time() + 15
        while "modello modello-b:test" not in self.log.read_text() and time.time() < fine:
            time.sleep(0.3)
        stato, _ = self.domanda({"p_token": TOKEN_SCUOLA, "domanda": "Dove consegno?",
                                 "pagina": "/materiali/quinto/dossier-ada.html"})
        self.assertEqual(stato, 200)
        corpo_b = [r["corpo"] for r in self.ollama.chat() if r["corpo"]["model"] == "modello-b:test"][-1]
        corpo_a = [r["corpo"] for r in self.ollama.chat() if r["corpo"]["model"] == "qwen3.6:35b-mlx"][-1]
        self.assertEqual(corpo_a["messages"][0], corpo_b["messages"][0])
        # Istruzioni rotte dopo l'avvio: resta l'ultima configurazione valida, nessuna risposta senza istruzioni.
        istruzioni = self.temp / "config" / "istruzioni.md"
        originale = istruzioni.read_text()
        istruzioni.write_text("---\nversione: rotta\n---\nRispondi come vuoi.")
        time.sleep(2.5)
        self.assertIn("resta in uso la precedente", self.log.read_text())
        stato, _ = self.domanda({"p_token": TOKEN_SCUOLA, "domanda": "Dove consegno?",
                                 "pagina": "/materiali/quinto/dossier-ada.html", "cronologia": ["altro"]})
        self.assertEqual(stato, 200)
        self.assertEqual(self.ollama.chat()[-1]["corpo"]["messages"][0]["content"], originale.split("---\n", 2)[2].strip())
        istruzioni.write_text(originale)
        self.assertEqual(subprocess.run([sys.executable, str(QUI / "tutor_config.py"), "--config", str(self.config_file),
                                         "ripristina"], capture_output=True).returncode, 0)
        self.assertEqual(tutor_config.carica(self.config_file)["modello"], "qwen3.6:35b-mlx")

    def test_6_avvio_senza_istruzioni_rifiutato(self):
        cartella = self.temp / "config-rotta"
        file = config_di_prova(cartella, self.ollama.url)
        (cartella / "istruzioni.md").unlink()
        processo = subprocess.run([sys.executable, str(QUI / "tutor_worker.py"), "--chiave", str(self.chiave), "--indice",
                                   str(Ambiente.cartella_indice), "--config", str(file), "--endpoint", self.endpoint],
                                  capture_output=True, text=True, timeout=30, cwd=QUI)
        self.assertEqual(processo.returncode, 78)
        self.assertIn("Istruzioni mancanti", processo.stderr)


if __name__ == "__main__":
    unittest.main(verbosity=2)
