#!/usr/bin/env python3
"""Indice pubblico del Tutor del Prof., generato da un'esportazione Aruba.

L'indice unisce la mappa del sito (menu di scripts/nav.py, catalogo materiali.json, percorsi
pubblici, collegamento alle UDA) e il testo delle fonti destinate agli alunni: pagine HTML con
struttura e ancore, PDF (con OCR GLM-OCR dove manca il testo), Word, slide e trascrizioni.

    # 1. prepara un indice da un'esportazione appena fatta (non tocca il servizio)
    python3 scripts/tutor_indice.py prepara --release /percorso/release-aruba
    # 2. attivalo solo se il sito servito coincide con quella release
    python3 scripts/tutor_indice.py attiva
    # ritorno all'indice precedente
    python3 scripts/tutor_indice.py ripristina
    # tutto insieme, dalla cima remota del ramo Aruba
    python3 scripts/tutor_indice.py aggiorna --repo /percorso/metodologieoperative
"""

import argparse
import base64
from collections import deque
from datetime import datetime, timezone
import hashlib
from html.parser import HTMLParser
import html as html_lib
import json
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import subprocess
import sys
import tempfile
from urllib.parse import quote, unquote, urljoin, urlsplit
from urllib.request import ProxyHandler, Request, build_opener
import xml.etree.ElementTree as ET
import zipfile

sys.path.insert(0, str(Path(__file__).resolve().parent))
from package_aruba import NON_PUBBLICATI, allegato_pubblico_per_tutor, pubblico_per_tutor  # noqa: E402
import nav  # noqa: E402

FORMATO = 2
RADICE = Path(__file__).resolve().parents[1]
DATI_PREDEFINITI = Path(os.environ.get("TUTOR_DATI", Path.home() / ".tutor-del-prof")).expanduser()
SITO_ARUBA = "https://www.metodologieoperativessas.it"
ANNI = {"biennio": "Biennio", "terzo": "Terzo anno", "quarto": "Quarto anno", "quinto": "Quinto anno"}
NUMERO_ANNO = {"1": "biennio", "2": "biennio", "3": "terzo", "4": "quarto", "5": "quinto"}
TIPI = {"laboratorio": "Laboratorio", "teoria": "Teoria", "download": "Dispensa", "dispensa": "Dispensa",
        "interattivo": "Attività interattiva", "autentico": "Compito di realtà", "verifica": "Verifica"}
LIVELLI = {"semplificato": "Versione semplificata", "intermedio": "Livello intermedio"}
ID_SICURO = re.compile(r"[A-Za-z][A-Za-z0-9_:-]{0,63}")
VERIFICA_NOME = re.compile(r"(?:^|[\W_])(?:verific\w*|sommativ\w*)(?:$|[\W_])", re.I)
DOCENTE_TITOLO = re.compile(r"\bdocent[ei]\b|\briservat[oaie]\b", re.I)
TAG_IGNORATI = {"script", "style", "template", "textarea", "noscript", "svg", "nav", "footer", "select",
                "iframe", "canvas", "dialog"}
TAG_ANCORA_LINK = {"section", "article", "fieldset", "figure", "details", "p", "li", "ol", "ul", "table", "form",
                   "aside", "header", "label", "h1", "h2", "h3", "h4", "h5", "h6"}
# Zone di servizio (salto al contenuto, testata, briciole, barra di ritorno): si tengono i link, non il testo.
CLASSI_SOLO_LINK = {"skip", "barra", "briciole", "testata-marchio", "sito"}
VUOTI = {"br", "hr", "img", "input", "meta", "link", "source", "track", "wbr", "area", "col", "embed", "param", "base"}
TAG_BLOCCO = {"p", "li", "label", "figcaption", "dt", "dd", "td", "th", "summary", "blockquote", "caption",
              "legend", "pre", "div", "section", "article", "header", "main", "aside", "figure", "ol", "ul",
              "table", "tr", "form", "fieldset", "details", "br", "hr"}
TITOLI = {"h1": 1, "h2": 2, "h3": 3, "h4": 4}
CONTENITORI_ANCORA = {"section", "article", "fieldset", "figure", "div", "details", "aside", "header", "form"}
LIMITE_RISORSA = 60000
LUNGHEZZA_ESTRATTO = 900
# Le parole del glossario stanno nell'array VOCI di glossario.html, non nel testo della pagina.
_STRINGA_JS = r'"((?:[^"\\]|\\.)*)"'
VOCE_GLOSSARIO = re.compile(r"\{\s*t:\s*" + _STRINGA_JS + r",\s*(?:n:\s*\d+,\s*)?a:\s*" + _STRINGA_JS + r",\s*y:\s*" + _STRINGA_JS
                            + r",\s*d:\s*" + _STRINGA_JS + r",\s*e:\s*" + _STRINGA_JS + r"\s*\}")
_http = build_opener(ProxyHandler({}))


def spazi(testo):
    return " ".join(html_lib.unescape(testo).split())


def normalizza(href, base):
    """Percorso pubblico relativo alla radice (senza query) e frammento, o None se esterno."""
    if not href or href.startswith(("mailto:", "tel:", "javascript:", "data:")):
        return None
    assoluto = urljoin("https://sito.invalid/" + base, href.strip())
    parti = urlsplit(assoluto)
    if parti.netloc not in {"sito.invalid", "www.metodologieoperativessas.it", "metodologieoperativessas.it"}:
        return None
    percorso = unquote(parti.path).removeprefix("/metodologieoperative/").lstrip("/") or "index.html"
    if percorso.endswith("/"):
        percorso += "index.html"
    puro = PurePosixPath(percorso)
    if ".." in puro.parts or any(parte.startswith(".") for parte in puro.parts):
        return None
    return str(puro), unquote(parti.fragment)


class StrutturaPagina(HTMLParser):
    """Titolo, sezioni con ancore reali, passi, consegne, testo dei comandi e collegamenti.

    Il testo dei campi (textarea, valori degli input) non viene letto: resta solo l'etichetta.
    """

    def __init__(self, nome):
        super().__init__(convert_charrefs=True)
        self.nome = nome
        self.titolo_pagina = []
        self.meta = {}
        self.ignorati = []
        self.pila = []
        self.sezioni = [self._sezione(None, "", 0)]
        self.ids = {}
        self.tag_ids = {}
        self.buffer = []
        self.tipo_blocco = "p"
        self.in_titolo_pagina = False
        self.titolo_corrente = None
        self.link = None
        self.bottone = None
        self.liste = []
        self.apice = None

    @staticmethod
    def _sezione(ancora, titolo, livello):
        return {"ancora": ancora, "titolo": titolo, "livello": livello, "testo": [], "passi": [],
                "comandi": [], "link": []}

    @property
    def corrente(self):
        return self.sezioni[-1]

    def _svuota(self):
        testo = spazi("".join(self.buffer))
        self.buffer = []
        if not testo:
            return
        if self.titolo_corrente is not None:
            self.titolo_corrente.append(testo)
            return
        if self.tipo_blocco == "li" and self.liste and self.liste[-1][0] == "ol":
            self.liste[-1][1] += 1
            self.corrente["passi"].append(testo)
            testo = f"{self.liste[-1][1]}. {testo}"
        self.corrente["testo"].append(testo)

    def handle_starttag(self, tag, attrs):
        attributi = dict(attrs)
        if tag == "title":
            self.in_titolo_pagina = True
        if tag == "meta" and attributi.get("name") in {"page-id", "description"}:
            self.meta[attributi["name"]] = attributi.get("content", "")
        if self.ignorati or tag in TAG_IGNORATI:
            if tag in TAG_IGNORATI:
                self.ignorati.append(tag)
            return
        ident = attributi.get("id")
        if ident and ID_SICURO.fullmatch(ident):
            self.ids.setdefault(ident, len(self.sezioni) - 1)
            self.tag_ids.setdefault(ident, tag)
        if tag == "sup":
            self.apice = [len(self.buffer), False]
        elif tag == "a" and self.apice:
            self.apice[1] = True
        if tag in TITOLI:
            self._svuota()
            ancora = ident if ident and ID_SICURO.fullmatch(ident) else None
            if ancora is None:
                # Un contenitore che inizia proprio con questo titolo gli presta la sua ancora.
                for voce in reversed(self.pila):
                    if voce[3]:
                        break
                    if voce[2] and voce[1] and ID_SICURO.fullmatch(voce[1]):
                        ancora = voce[1]
                        break
            self.sezioni.append(self._sezione(ancora, "", TITOLI[tag]))
            if ancora:
                self.ids[ancora] = len(self.sezioni) - 1
            self.titolo_corrente = []
        elif tag in TAG_BLOCCO:
            self._svuota()
            self.tipo_blocco = tag
        if tag in {"ol", "ul"}:
            self.liste.append([tag, 0])
        if tag == "a":
            self.link = [attributi.get("href"), []]
        if tag == "button":
            self._svuota()
            self.bottone = [attributi.get("id"), "disabled" in attributi, attributi.get("type", "submit"), []]
        if tag == "input" and attributi.get("type") in {"submit", "button"} and attributi.get("value"):
            self.corrente["comandi"].append({"testo": spazi(attributi["value"]), "id": attributi.get("id")})
        if tag not in VUOTI:
            # tag, id, contenitore, testo già visto al suo interno, zona di servizio
            servizio = bool(CLASSI_SOLO_LINK & set((attributi.get("class") or "").split()))
            self.pila.append([tag, ident, tag in CONTENITORI_ANCORA, False, servizio])

    def handle_endtag(self, tag):
        if tag == "title":
            self.in_titolo_pagina = False
        if self.ignorati:
            if self.ignorati[-1] == tag:
                self.ignorati.pop()
            return
        if tag == "sup" and self.apice:
            # Il rimando a una nota («24⁷») non fa parte del numero; un esponente («m²») sì.
            inizio, rimando = self.apice
            self.apice = None
            if rimando and re.fullmatch(r"[\s\d,;–\[\]()*-]*", "".join(self.buffer[inizio:])):
                del self.buffer[inizio:]
        if tag == "a" and self.link:
            href, testo = self.link
            self.link = None
            destinazione = normalizza(href, self.nome)
            if destinazione:
                self.corrente["link"].append({"testo": spazi("".join(testo)), "file": destinazione[0],
                                              "ancora": destinazione[1]})
        if tag == "button" and self.bottone:
            ident, disattivato, tipo, testo = self.bottone
            self.bottone = None
            etichetta = spazi("".join(testo))
            self.buffer = []
            if etichetta:
                self.corrente["comandi"].append({"testo": etichetta, "id": ident, "disattivato_all_avvio": disattivato})
        if tag in TITOLI and self.titolo_corrente is not None:
            self._svuota()
            self.corrente["titolo"] = spazi(" ".join(self.titolo_corrente))
            self.titolo_corrente = None
        elif tag in TAG_BLOCCO:
            self._svuota()
        if tag in {"ol", "ul"} and self.liste:
            self.liste.pop()
        if any(voce[0] == tag for voce in self.pila):
            while self.pila and self.pila.pop()[0] != tag:
                pass

    def handle_data(self, data):
        if self.in_titolo_pagina:
            self.titolo_pagina.append(data)
            return
        if self.ignorati:
            return
        if self.link is not None:
            self.link[1].append(data)
        if any(voce[4] for voce in self.pila):
            return
        if data.strip():
            for voce in self.pila:
                voce[3] = True
        if self.bottone is not None:
            self.bottone[3].append(data)
            return
        # «<span>7</span>Quando fermarsi» è un numero accanto a un titolo, non una parola sola.
        if self.buffer and self.buffer[-1][-1:].isdigit() and data[:1].isalpha() and data[0] not in "ªº":
            self.buffer.append(" ")
        self.buffer.append(data)

    def risultato(self):
        self._svuota()
        sezioni = [s for s in self.sezioni if s["titolo"] or s["testo"] or s["passi"] or s["comandi"]]
        mappa = {id(s): i for i, s in enumerate(sezioni)}
        originali = {i: mappa.get(id(s)) for i, s in enumerate(self.sezioni)}
        ids = {}
        for ident, indice in self.ids.items():
            nuovo = originali.get(indice)
            if nuovo is None:
                # Sezione vuota: l'ancora vale per la successiva non vuota.
                nuovo = next((originali[j] for j in range(indice, len(self.sezioni)) if originali.get(j) is not None), None)
            if nuovo is not None:
                ids[ident] = nuovo
        # Una sezione senza ancora propria si raggiunge dal primo elemento con id al suo interno.
        for ident, indice in ids.items():
            if sezioni[indice]["ancora"] or self.tag_ids.get(ident) in TAG_ANCORA_LINK:
                sezioni[indice].setdefault("ancora_link", sezioni[indice]["ancora"] or ident)
        for sezione in sezioni:
            sezione.setdefault("ancora_link", sezione["ancora"])
        h1 = next((s["titolo"] for s in sezioni if s["livello"] == 1), "")
        return {"titolo": spazi("".join(self.titolo_pagina)).split(" · ")[0] or h1, "h1": h1,
                "page_id": self.meta.get("page-id"), "descrizione": self.meta.get("description", ""),
                "sezioni": sezioni, "ids": ids}


# ---------------------------------------------------------------- allegati

def testo_pdf(file):
    """Pagine di testo del PDF; None se nessun estrattore è disponibile."""
    if shutil.which("pdftotext"):
        uscita = subprocess.run(["pdftotext", "-layout", "-enc", "UTF-8", str(file), "-"],
                                capture_output=True, timeout=120)
        if uscita.returncode == 0:
            pagine = uscita.stdout.decode("utf-8", "replace").split("\f")
            if pagine and not pagine[-1].strip():
                pagine.pop()
            return [spazi(p) for p in pagine]
    try:
        from pypdf import PdfReader  # facoltativo
    except ImportError:
        return None
    return [spazi(pagina.extract_text() or "") for pagina in PdfReader(str(file)).pages]


def ocr_pagina(file, numero, ocr):
    """Una pagina del PDF letta con GLM-OCR tramite Ollama su loopback."""
    if not shutil.which("pdftoppm"):
        raise RuntimeError("pdftoppm assente: impossibile preparare l'immagine per l'OCR")
    with tempfile.TemporaryDirectory() as cartella:
        prefisso = Path(cartella) / "p"
        subprocess.run(["pdftoppm", "-f", str(numero), "-l", str(numero), "-r", "150", "-png", str(file), str(prefisso)],
                       check=True, capture_output=True, timeout=60)
        immagine = next(Path(cartella).glob("p*.png"))
        dati = base64.b64encode(immagine.read_bytes()).decode()
    corpo = {"model": ocr["modello"], "prompt": ocr.get("prompt", "Text Recognition:"), "images": [dati],
             "stream": False, "keep_alive": "1m",
             # Un'immagine di pagina supera i 2048 token di contesto predefiniti dell'Ollama del tutor.
             "options": {"temperature": 0, "num_ctx": 8192}}
    richiesta = Request(ocr["ollama"] + "/api/generate", json.dumps(corpo).encode(), {"Content-Type": "application/json"})
    with _http.open(richiesta, timeout=ocr.get("timeout", 180)) as risposta:
        return spazi(json.load(risposta).get("response", ""))


def voci_glossario(html, avvisi=None):
    """Una voce del glossario per blocco: parola, definizione, anno in cui si incontra ed esempio."""
    def js(valore):
        return json.loads('"' + valore.replace("\\'", "'") + '"')
    blocchi = []
    for t, _, y, d, e in VOCE_GLOSSARIO.findall(html):
        t, y, d, e = js(t), js(y), js(d), js(e)
        blocchi.append({"testo": f"{t}: {d} Si incontra dalla {y} classe. Esempio: {e}",
                        "rif": {"ancora": "gl-lista", "sezione": f"Glossario · {t}"}})
    attese = len(re.findall(r"\{\s*t:\s*\"", html))
    if attese != len(blocchi) and avvisi is not None:
        avvisi.append(f"glossario.html: lette {len(blocchi)} parole su {attese}, l'array VOCI ha cambiato forma")
    return blocchi


def blocchi_pdf(file, ocr, avvisi=None):
    """Testo per pagina; OCR solo dove manca. Se l'OCR di qualche pagina non riesce, il resto del
    PDF resta indicizzato e l'esito finisce negli avvisi; fallisce solo un PDF rimasto senza testo."""
    pagine = testo_pdf(file)
    if pagine is None:
        raise RuntimeError("nessun estrattore PDF (pdftotext o pypdf)")
    metodo = "testo"
    vuote = [i for i, p in enumerate(pagine) if len(p) < 40]
    if vuote:
        if not ocr:
            if len(vuote) == len(pagine):
                raise RuntimeError("PDF senza testo estraibile e OCR non configurato")
        else:
            riuscite, errore = 0, None
            for i in vuote:
                try:
                    letto = ocr_pagina(file, i + 1, ocr)
                except Exception as e:  # noqa: BLE001 - una pagina non blocca le altre
                    errore = f"{type(e).__name__}: {e}"
                    continue
                if len(letto) > len(pagine[i]):
                    pagine[i] = letto
                riuscite += 1
            if errore and not riuscite and len(vuote) == len(pagine):
                raise RuntimeError(f"OCR non riuscito: {errore}")
            if errore and avvisi is not None:
                avvisi.append(f"{Path(file).name}: OCR non riuscito su {len(vuote) - riuscite} pagine "
                              f"({errore}); indicizzato il testo delle altre")
            if riuscite:
                metodo = "ocr" if riuscite == len(pagine) else "testo+ocr"
    blocchi = [{"testo": p, "rif": {"pagina_pdf": i + 1}} for i, p in enumerate(pagine) if p]
    if not blocchi:
        raise RuntimeError("nessun testo dopo l'estrazione")
    return blocchi, metodo


W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
A = "{http://schemas.openxmlformats.org/drawingml/2006/main}"


def blocchi_docx(file):
    with zipfile.ZipFile(file) as archivio:
        radice = ET.fromstring(archivio.read("word/document.xml"))
    blocchi, titolo, parti = [], None, []
    for paragrafo in radice.iter(W + "p"):
        testo = spazi("".join(t.text or "" for t in paragrafo.iter(W + "t")))
        if not testo:
            continue
        stile = paragrafo.find(f"{W}pPr/{W}pStyle")
        nome_stile = (stile.get(W + "val") if stile is not None else "") or ""
        if re.match(r"(?i)(heading|titolo|title)", nome_stile):
            if parti:
                blocchi.append({"testo": " ".join(parti), "rif": {"sezione": titolo} if titolo else {}})
            titolo, parti = testo, [testo]
        else:
            parti.append(testo)
    if parti:
        blocchi.append({"testo": " ".join(parti), "rif": {"sezione": titolo} if titolo else {}})
    if not blocchi:
        raise RuntimeError("documento Word senza testo")
    return blocchi, "testo"


def blocchi_pptx(file):
    with zipfile.ZipFile(file) as archivio:
        nomi = sorted((n for n in archivio.namelist() if re.fullmatch(r"ppt/slides/slide\d+\.xml", n)),
                      key=lambda n: int(re.search(r"(\d+)", n.rsplit("/", 1)[1]).group(1)))
        blocchi = []
        for nome in nomi:
            radice = ET.fromstring(archivio.read(nome))
            testo = spazi(" ".join(t.text or "" for t in radice.iter(A + "t")))
            if testo:
                blocchi.append({"testo": testo, "rif": {"slide": int(re.search(r"(\d+)\.xml$", nome).group(1))}})
    if not blocchi:
        raise RuntimeError("presentazione senza testo")
    return blocchi, "testo"


def blocchi_trascrizione(file):
    righe = file.read_text(encoding="utf-8", errors="replace").splitlines()
    finestre = {}
    inizio = None
    for riga in righe:
        tempo = re.match(r"\s*(?:(\d+):)?(\d{1,2}):(\d{2})[.,]\d{3}\s*-->", riga)
        if tempo:
            ore, minuti, secondi = int(tempo.group(1) or 0), int(tempo.group(2)), int(tempo.group(3))
            inizio = ore * 3600 + minuti * 60 + secondi
            continue
        if inizio is None or not riga.strip() or riga.strip().isdigit() or riga.startswith(("WEBVTT", "NOTE")):
            continue
        finestre.setdefault(inizio // 60, []).append(re.sub(r"<[^>]+>", "", riga))
    blocchi = [{"testo": spazi(" ".join(testi)), "rif": {"minuto": minuto}} for minuto, testi in sorted(finestre.items())]
    if not blocchi:
        raise RuntimeError("trascrizione senza testo")
    return blocchi, "testo"


# ---------------------------------------------------------------- catalogo e mappa

def configurazioni_pagine(sito):
    """Le pagine catalogo e la loro sezione, lette da materiali.js (fonte statica pubblica)."""
    sorgente = (sito / "materiali.js").read_text(encoding="utf-8")
    blocco = re.search(r"const CONFIGURAZIONI_PAGINE = \{(.*?)\};", sorgente, re.S).group(1)
    return {chiave: pagina + ".html" for pagina, chiave in re.findall(r"'([^']+)':\s*'([^']+)'", blocco)}


def menu_pubblico():
    """Menu, gerarchia e alias da scripts/nav.py; il livello Docente resta fuori."""
    voci = [{"titolo": nav.IN_EVIDENZA[0], "file": nav.IN_EVIDENZA[1], "livello": "In evidenza"}]
    for titolo_livello, _, _, elementi in nav.LIVELLI:
        if titolo_livello.casefold() == "docente":
            continue
        voci += [{"titolo": voce, "file": href, "livello": titolo_livello} for voce, href in elementi]
    alias = {pagina: {"padre": padre, "titolo": titolo} for pagina, (padre, titolo) in nav.ALIAS.items()
             if pubblico_per_tutor(padre)}
    return voci, alias


def numero_uda(argomento_id):
    trovato = re.fullmatch(r"uda-(\d)-(\d+)", argomento_id or "")
    return (trovato.group(1), int(trovato.group(2))) if trovato else (None, None)


def file_catalogo(valore):
    parti = urlsplit(valore or "")
    return unquote(parti.path).lstrip("/"), parti.query, unquote(parti.fragment)


class Indicizzatore:
    def __init__(self, release, config=None, log=print, precedente=None):
        self.precedente = precedente or {}
        self.release = Path(release).resolve()
        self.sito = self.release / "site"
        self.manifest = json.loads((self.release / "release.json").read_text(encoding="utf-8"))
        self.config = config or {}
        self.log = log
        self.risorse = {}
        self.esclusi = {}
        self.falliti = {}
        self.avvisi = []

    # -- inclusione
    def escludi(self, nome, motivo):
        if nome not in self.risorse:
            self.esclusi.setdefault(nome, motivo)

    def verifica_integrita(self):
        hashes = self.manifest["sha256"]
        for nome, impronta in hashes.items():
            file = self.sito / nome
            if not file.is_file() or hashlib.sha256(file.read_bytes()).hexdigest() != impronta:
                raise RuntimeError(f"L'esportazione non coincide con release.json: {nome}")

    def ammissibile(self, nome):
        if nome in NON_PUBBLICATI:
            return "non pubblicato (NON_PUBBLICATI)"
        if not (self.sito / nome).is_file():
            return "assente dall'esportazione"
        if nome.endswith(".html"):
            if not pubblico_per_tutor(nome):
                return "pagina riservata o esclusa da pubblico_per_tutor()"
            if VERIFICA_NOME.search(nome):
                return "verifica"
            if any(p.casefold() == "archivio" for p in PurePosixPath(nome).parts[:-1]):
                return "versione archiviata"
            return None
        if not allegato_pubblico_per_tutor(nome):
            if PurePosixPath(nome).suffix.lower() in {".pdf", ".docx", ".pptx", ".vtt", ".srt"}:
                return "allegato escluso (verifiche, correzioni, archivio o fonti docente)"
            return "formato non testuale"
        return None

    def costruisci(self):
        self.verifica_integrita()
        catalogo = json.loads((self.sito / "materiali.json").read_text(encoding="utf-8"))
        pagine_sezione = configurazioni_pagine(self.sito)
        voci_menu, alias = menu_pubblico()
        titoli_menu = {v["file"]: v["titolo"] for v in voci_menu}
        curricolo = json.loads((self.sito / "materiali-curricolo.json").read_text(encoding="utf-8")).get("materiali", {})
        percorsi = json.loads((self.sito / "programmi-percorsi.json").read_text(encoding="utf-8")).get("moduli", [])

        collocazioni, catalogo_esclusi, argomenti_indice = {}, {}, {}
        for sezione, lista in catalogo.get("argomenti", {}).items():
            for posizione, argomento in enumerate(lista):
                argomenti_indice[(sezione, argomento["id"])] = (posizione, argomento)
        for sezione, materiali in catalogo.items():
            if sezione in {"argomenti", "archivio"} or not isinstance(materiali, list):
                continue
            pagina = pagine_sezione.get(sezione)
            for materiale in materiali:
                nome, query, frammento = file_catalogo(materiale.get("file"))
                if not nome:
                    continue
                anno, n = numero_uda(materiale.get("argomento"))
                posizione, argomento = argomenti_indice.get((sezione, materiale.get("argomento")), (None, None))
                voce = {
                    "sezione": sezione, "sezione_titolo": ANNI.get(sezione) or titoli_menu.get(pagina, sezione),
                    "pagina": pagina, "ancora": f"arg-{materiale['argomento']}" if materiale.get("argomento") else None,
                    "argomento": materiale.get("argomento"), "argomento_titolo": (argomento or {}).get("titolo"),
                    "argomento_ordine": posizione, "uda": n, "tipo": materiale.get("tipo"),
                    "livello": materiale.get("livello"), "ordine": materiale.get("ordine"),
                    "titolo": materiale.get("titolo"), "descrizione": materiale.get("descrizione", ""),
                    "versione": query or None, "ancora_risorsa": frammento or None,
                    "quadrimestre": materiale.get("quadrimestre"),
                }
                if materiale.get("archiviato"):
                    catalogo_esclusi.setdefault(nome, "versione archiviata")
                elif materiale.get("tipo") == "verifica":
                    catalogo_esclusi.setdefault(nome, "verifica")
                elif DOCENTE_TITOLO.search(materiale.get("titolo", "")):
                    catalogo_esclusi.setdefault(nome, "fonte docente")
                else:
                    collocazioni.setdefault(nome, []).append(voce)
        archiviati = {}
        for voce in catalogo.get("archivio", []):
            nome = file_catalogo(voce.get("file"))[0]
            catalogo_esclusi.setdefault(nome, "versione archiviata")
            sostituto = file_catalogo(voce.get("sostituitoDa"))[0]
            archiviati[nome] = {"titolo": voce.get("titolo"), "sostituito_da": sostituto, "motivo": voce.get("motivo")}
        for modulo in percorsi:
            for materiale in modulo.get("materiali", []):
                nome = file_catalogo(materiale.get("file"))[0]
                if nome and nome not in catalogo_esclusi:
                    collocazioni.setdefault(nome, []).append({
                        "sezione": modulo.get("sezione") or "programma", "sezione_titolo": modulo.get("anno"),
                        "pagina": f"{modulo['sezione']}.html" if modulo.get("sezione") else None, "ancora": None,
                        "argomento": None, "argomento_titolo": modulo.get("titolo"), "uda": modulo.get("n"),
                        "anno_percorso": modulo.get("anno"), "tipo": None, "livello": None,
                        "titolo": materiale.get("titolo"), "descrizione": modulo.get("sintesi", ""), "percorso": True,
                    })
        for nome, motivo in catalogo_esclusi.items():
            if nome not in collocazioni:
                self.escludi(nome, motivo)

        # Visita: menu, catalogo e percorsi come semi; poi i link statici delle sole pagine incluse.
        semi = ["index.html"] + [v["file"] for v in voci_menu] + list(alias) + list(collocazioni)
        coda = deque(dict.fromkeys(semi))
        visti = set()
        pagine = {}
        while coda:
            nome = coda.popleft()
            if nome in visti:
                continue
            visti.add(nome)
            if nome in catalogo_esclusi and nome not in collocazioni:
                continue
            motivo = self.ammissibile(nome)
            if motivo:
                self.escludi(nome, motivo)
                continue
            if nome.endswith(".html"):
                parser = StrutturaPagina(nome)
                parser.feed((self.sito / nome).read_text(encoding="utf-8", errors="replace"))
                struttura = parser.risultato()
                pagine[nome] = struttura
                self.risorse[nome] = {"file": nome, "formato": "html", "metodo": "struttura"}
                for sezione in struttura["sezioni"]:
                    for link in sezione["link"]:
                        if link["file"] not in visti:
                            coda.append(link["file"])
            else:
                self.risorse[nome] = {"file": nome, "formato": PurePosixPath(nome).suffix.lower().lstrip(".")}
        # Trascrizioni dei video: si leggono se il video sta in una pagina inclusa.
        for nome, struttura in list(pagine.items()):
            sorgente = (self.sito / nome).read_text(encoding="utf-8", errors="replace")
            for traccia in re.findall(r"<track\b[^>]*\bsrc=\"([^\"]+\.(?:vtt|srt))\"", sorgente, re.I):
                destinazione = normalizza(traccia, nome)
                if destinazione and destinazione[0] not in self.risorse:
                    motivo = self.ammissibile(destinazione[0])
                    if motivo:
                        self.escludi(destinazione[0], motivo)
                    else:
                        self.risorse[destinazione[0]] = {"file": destinazione[0], "formato": "trascrizione",
                                                         "pagina_video": nome}
        for nome in list(self.esclusi):
            if nome in self.risorse:
                del self.esclusi[nome]
        # Tutti i file pubblicati e non raggiunti restano fuori, con il motivo.
        for nome in self.manifest["sha256"]:
            if nome not in self.risorse and nome not in self.esclusi:
                suffisso = PurePosixPath(nome).suffix.lower()
                if suffisso in {".html", ".pdf", ".docx", ".pptx", ".vtt", ".srt"}:
                    motivo = self.ammissibile(nome) or "non collegato da catalogo, menu o pagine pubbliche"
                    self.escludi(nome, motivo)

        ancore_catalogo = {}
        for sezione, pagina in pagine_sezione.items():
            if pagina in pagine:
                ancore_catalogo[pagina] = sezione
        comandi = self.comandi()
        risultato_pagine = {}
        estratti = []
        for nome, risorsa in sorted(self.risorse.items()):
            luoghi = collocazioni.get(nome, [])
            titolo = (luoghi[0]["titolo"] if luoghi else None)
            if nome.endswith(".html"):
                struttura = pagine[nome]
                titolo = titolo or struttura["titolo"] or alias.get(nome, {}).get("titolo") or titoli_menu.get(nome) or nome
                record = {"titolo": titolo, "h1": struttura["h1"], "descrizione": struttura["descrizione"],
                          "page_id": struttura["page_id"], "sezioni": [], "ids": struttura["ids"],
                          "comandi": comandi.get(nome, []) + comandi.get("*", []),
                          "verifica_pagina": False, "catalogo": ancore_catalogo.get(nome)}
                for sezione in struttura["sezioni"]:
                    link = []
                    for voce in sezione["link"]:
                        if voce["file"] in self.risorse:
                            link.append({"testo": voce["testo"], "file": voce["file"], "ancora": voce["ancora"] or None})
                    record["sezioni"].append({k: sezione[k] for k in ("ancora", "ancora_link", "titolo", "livello", "testo", "passi", "comandi")}
                                             | {"link": link[:12]})
                if nome in ancore_catalogo:
                    self.sezioni_catalogo(record, ancore_catalogo[nome], catalogo, collocazioni)
                risultato_pagine[nome] = record
                blocchi = self.blocchi_pagina(record)
                if nome == "glossario.html":
                    blocchi += voci_glossario((self.sito / nome).read_text(encoding="utf-8", errors="replace"),
                                              self.avvisi)
                risorsa["metodo"] = "struttura"
            else:
                titolo = titolo or PurePosixPath(nome).stem.replace("_", " ")
                try:
                    blocchi, metodo = self.blocchi_allegato(nome, risorsa)
                    risorsa["metodo"] = metodo
                except Exception as errore:  # un allegato rotto non ferma l'indice
                    self.falliti[nome] = f"{type(errore).__name__}: {errore}"[:300]
                    risorsa["metodo"] = "fallito"
                    blocchi = []
            risorsa.update({"titolo": titolo, "collocazioni": luoghi, "uda_programma": [
                {"anno": u.get("anno"), "n": u.get("n"), "titolo": u.get("titolo")} for u in curricolo.get(nome, [])]})
            if nome in archiviati:
                risorsa["archiviato"] = archiviati[nome]
            risorsa["estratti"] = self.aggiungi_estratti(estratti, nome, blocchi)
        estratti += self.schede_catalogo(catalogo, collocazioni, pagine_sezione, voci_menu, alias, risultato_pagine)
        risorse_fallite = [n for n in self.falliti if n in self.risorse]
        for nome in risorse_fallite:
            self.risorse[nome]["fallito"] = self.falliti[nome]
        return {
            "formato": FORMATO, "commit": self.manifest["source_commit"],
            "creato": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "release_sha256": self.manifest["sha256"],
            "menu": voci_menu, "alias": alias, "pagine_catalogo": pagine_sezione,
            "argomenti": catalogo.get("argomenti", {}), "archiviati": archiviati,
            "risorse": self.risorse, "pagine": risultato_pagine, "estratti": estratti,
            "esclusi": dict(sorted(self.esclusi.items())), "falliti": self.falliti, "avvisi": self.avvisi,
        }

    def comandi(self):
        file = RADICE / "tutor" / "comandi.json"
        dati = json.loads(file.read_text(encoding="utf-8"))["pagine"]
        valide = {}
        for pagina, voci in dati.items():
            for voce in voci:
                sorgente = self.sito / voce["fonte"]
                testo = sorgente.read_text(encoding="utf-8") if sorgente.is_file() else ""
                mancanti = [c for c in voce["controlli"] if c not in testo]
                if mancanti:
                    self.avvisi.append(f"comandi.json: «{voce['comando']}» ({pagina}) scartato, {voce['fonte']} "
                                       f"non contiene più: {mancanti[0]}")
                    continue
                valide.setdefault(pagina, []).append({"comando": voce["comando"], "spiegazione": voce["spiegazione"]})
        return valide

    def sezioni_catalogo(self, record, sezione, catalogo, collocazioni):
        """Le pagine anno costruiscono gli argomenti in JavaScript: ancore e contenuti dal catalogo."""
        for argomento in catalogo.get("argomenti", {}).get(sezione, []):
            materiali = [(nome, voce) for nome, luoghi in collocazioni.items() for voce in luoghi
                         if voce["sezione"] == sezione and voce["argomento"] == argomento["id"] and nome in self.risorse]
            if not materiali:
                continue  # ciò che è vuoto non compare
            materiali.sort(key=lambda m: (m[1]["ordine"] if m[1]["ordine"] is not None else 99,
                                          ["", "intermedio", "semplificato"].index(m[1]["livello"] or "")))
            ancora = f"arg-{argomento['id']}"
            indice = len(record["sezioni"])
            for chiave in [ancora] + [f"arg-{a}" for a in argomento.get("alias", [])]:
                record["ids"][chiave] = indice
            record["sezioni"].append({
                "ancora": ancora, "ancora_link": ancora, "titolo": argomento["titolo"], "livello": 3,
                "testo": [argomento.get("descrizione", "")] + [
                    f"{i}. {voce['titolo']} ({TIPI.get(voce['tipo'], 'Materiale')}"
                    f"{', ' + LIVELLI[voce['livello']] if voce['livello'] in LIVELLI else ''})"
                    for i, (_, voce) in enumerate(materiali, 1)],
                "passi": [voce["titolo"] for _, voce in materiali],
                "comandi": [], "link": [{"testo": voce["titolo"], "file": nome, "ancora": voce.get("ancora_risorsa")}
                                        for nome, voce in materiali][:12],
            })

    def blocchi_pagina(self, record):
        blocchi = []
        for sezione in record["sezioni"]:
            parti = [sezione["titolo"]] if sezione["titolo"] else []
            parti += sezione["testo"] + [f"Pulsante «{c['testo']}»" for c in sezione["comandi"]]
            testo = " ".join(p for p in parti if p)
            if testo:
                blocchi.append({"testo": testo, "rif": {"ancora": sezione["ancora_link"], "sezione": sezione["titolo"] or None}})
        return blocchi

    def blocchi_allegato(self, nome, risorsa):
        file = self.sito / nome
        formato = risorsa["formato"]
        prima = self.precedente.get("risorse", {}).get(nome, {})
        if formato == "pdf" and "ocr" in (prima.get("metodo") or "") and not prima.get("fallito") \
                and self.precedente.get("release_sha256", {}).get(nome) == self.manifest["sha256"].get(nome):
            # Stesso PDF già letto con l'OCR: si riusa la lettura.
            return [{"testo": e["testo"], "rif": e["rif"]} for e in self.precedente["estratti"]
                    if e["risorsa"] == nome], prima["metodo"]
        if formato == "pdf":
            return blocchi_pdf(file, self.config.get("ocr"), self.avvisi)
        if formato == "docx":
            return blocchi_docx(file)
        if formato == "pptx":
            return blocchi_pptx(file)
        if formato in {"trascrizione", "vtt", "srt"}:
            return blocchi_trascrizione(file)
        raise RuntimeError(f"formato non gestito: {formato}")

    def aggiungi_estratti(self, estratti, nome, blocchi):
        """Estratti brevi, una sola copia per risorsa anche se compare in più sezioni."""
        conteggio, totale = 0, 0
        for blocco in blocchi:
            parole = blocco["testo"].split()
            inizio = 0
            while inizio < len(parole) and totale < LIMITE_RISORSA:
                pezzo, lunghezza = [], 0
                fine = inizio
                while fine < len(parole) and lunghezza + len(parole[fine]) < LUNGHEZZA_ESTRATTO:
                    lunghezza += len(parole[fine]) + 1
                    pezzo.append(parole[fine])
                    fine += 1
                if not pezzo:
                    pezzo, fine = [parole[inizio][:LUNGHEZZA_ESTRATTO]], inizio + 1
                testo = " ".join(pezzo)
                if len(testo) >= 40 or not conteggio:
                    estratti.append({"risorsa": nome, "testo": testo, "rif": {k: v for k, v in blocco["rif"].items() if v is not None}})
                    conteggio += 1
                    totale += len(testo)
                # Sovrapposizione di circa un sesto, per non spezzare le frasi ai margini.
                inizio = fine if fine >= len(parole) else max(inizio + 1, fine - max(1, len(pezzo) // 6))
        return conteggio

    def schede_catalogo(self, catalogo, collocazioni, pagine_sezione, voci_menu, alias, pagine):
        """Schede sintetiche per domande sulla struttura: classi, UDA, sezioni e menu."""
        schede = []
        for sezione, argomenti in catalogo.get("argomenti", {}).items():
            pagina = pagine_sezione.get(sezione)
            if pagina not in self.risorse:
                continue
            nome_sezione = ANNI.get(sezione) or next((v["titolo"] for v in voci_menu if v["file"] == pagina), sezione)
            elenco = []
            for posizione, argomento in enumerate(argomenti):
                materiali = [(nome, voce) for nome, luoghi in collocazioni.items() for voce in luoghi
                             if voce["sezione"] == sezione and voce["argomento"] == argomento["id"] and nome in self.risorse]
                if not materiali:
                    continue
                materiali.sort(key=lambda m: (m[1]["ordine"] if m[1]["ordine"] is not None else 99,
                                              ["", "intermedio", "semplificato"].index(m[1]["livello"] or "")))
                anno, n = numero_uda(argomento["id"])
                etichetta = f"UDA {n} · {argomento['titolo']}" if n else argomento["titolo"]
                elenco.append(etichetta)
                righe = [f"{i}. {voce['titolo']} ({TIPI.get(voce['tipo'], 'Materiale')}"
                         f"{', ' + LIVELLI[voce['livello']] if voce['livello'] in LIVELLI else ''})"
                         for i, (_, voce) in enumerate(materiali, 1)]
                altrove = sorted({f"{v['sezione_titolo']}" for nome, _ in materiali for v in collocazioni[nome]
                                  if v["sezione"] != sezione and v.get("sezione_titolo")})
                # Documenti (Word, PDF, slide) collegati dalle pagine della UDA.
                allegati = []
                for nome, _ in materiali:
                    for sezione_pagina in pagine.get(nome, {}).get("sezioni", []):
                        for link in sezione_pagina["link"]:
                            if not link["file"].endswith(".html") and link["file"] in self.risorse \
                                    and link["file"] not in allegati and link["file"] not in dict(materiali):
                                allegati.append(link["file"])
                if allegati:
                    righe.append("Documenti collegati: " + "; ".join(
                        f"{PurePosixPath(a).stem.replace('_', ' ')} ({PurePosixPath(a).suffix.lstrip('.').upper()})"
                        for a in allegati[:6]) + ".")
                testo = (f"{nome_sezione}, {etichetta}. {argomento.get('descrizione', '')} "
                         f"Materiali in ordine: {' '.join(righe)}"
                         + (f" Alcuni materiali compaiono anche in: {', '.join(altrove)}." if altrove else ""))
                schede.append({"risorsa": pagina, "testo": spazi(testo), "scheda": "uda" if n else "argomento",
                               "rif": {"ancora": f"arg-{argomento['id']}", "sezione": etichetta},
                               "sezione_catalogo": sezione, "argomento": argomento["id"], "uda": n,
                               "materiali": [nome for nome, _ in materiali] + allegati[:6]})
            if elenco:
                testo = (f"Percorso di {nome_sezione} nella pagina «{nome_sezione}». Si comincia dal primo argomento "
                         f"e si procede in quest'ordine: " + "; ".join(f"{i}) {e}" for i, e in enumerate(elenco, 1))
                         + ". Dentro ogni argomento le schede vanno da teoria e dispense alle attività; "
                           "le versioni semplificate seguono la versione completa.")
                schede.append({"risorsa": pagina, "testo": testo, "scheda": "sezione", "sezione_catalogo": sezione,
                               "rif": {"sezione": f"Percorso di {nome_sezione}"}})
        livelli = {}
        for voce in voci_menu:
            if voce["file"] in self.risorse:
                livelli.setdefault(voce["livello"], []).append(voce["titolo"])
        testo = "Menu del sito: " + " ".join(f"{livello}: {', '.join(v)}." for livello, v in livelli.items())
        testo += " " + " ".join(f"«{a['titolo']}» si raggiunge da {a['padre']}." for a in alias.values())
        schede.append({"risorsa": "index.html", "testo": testo, "scheda": "menu", "rif": {"sezione": "Menu del sito"}})
        return schede


# ---------------------------------------------------------------- vettori BGE-M3

def incorpora(testi, embedding, lotto=32):
    """Vettori normalizzati BGE-M3 tramite Ollama /api/embed (loopback)."""
    vettori = []
    for inizio in range(0, len(testi), lotto):
        corpo = {"model": embedding["modello"], "input": testi[inizio:inizio + lotto], "keep_alive": "5m"}
        richiesta = Request(embedding["ollama"] + "/api/embed", json.dumps(corpo).encode(),
                            {"Content-Type": "application/json"})
        with _http.open(richiesta, timeout=max(60, embedding.get("timeout", 4) * 10)) as risposta:
            vettori += json.load(risposta)["embeddings"]
    normalizzati = []
    for vettore in vettori:
        norma = sum(x * x for x in vettore) ** 0.5 or 1.0
        normalizzati.append([x / norma for x in vettore])
    return normalizzati


def vettori_noti(precedente, grezzo, embedding):
    """Vettori dell'indice precedente per testo: si ricalcolano solo gli estratti cambiati."""
    meta = (precedente or {}).get("vettori")
    if not grezzo or not meta or (precedente.get("embedding") or {}).get("modello") != embedding["modello"]:
        return {}
    import array
    numeri = array.array("f")
    numeri.frombytes(grezzo)
    if sys.byteorder != "little":
        numeri.byteswap()
    d = meta["dimensioni"]
    return {testo_per_vettore(precedente, e): numeri[i * d:(i + 1) * d]
            for i, e in enumerate(precedente["estratti"][:meta["numero"]])}


def testo_per_vettore(indice, estratto):
    risorsa = indice["risorse"].get(estratto["risorsa"], {})
    sezione = estratto["rif"].get("sezione")
    return f"{risorsa.get('titolo', '')}{' · ' + sezione if sezione else ''}\n{estratto['testo']}"[:2000]


# ---------------------------------------------------------------- copertura e cartelle

def copertura(indice):
    incluse = [{"file": n, "formato": r["formato"], "metodo": r.get("metodo"), "estratti": r.get("estratti", 0),
                "collocazioni": len(r.get("collocazioni", []))}
               for n, r in sorted(indice["risorse"].items()) if not r.get("fallito")]
    per_formato = {}
    for voce in incluse:
        per_formato[voce["formato"]] = per_formato.get(voce["formato"], 0) + 1
    motivi = {}
    for motivo in indice["esclusi"].values():
        motivi[motivo] = motivi.get(motivo, 0) + 1
    return {
        "commit": indice["commit"], "creato": indice["creato"],
        "totali": {"risorse_incluse": len(incluse), "estratti": len(indice["estratti"]),
                   "pagine_con_struttura": len(indice["pagine"]), "per_formato": per_formato,
                   "ocr": sum(1 for v in incluse if "ocr" in (v["metodo"] or "")),
                   "multi_collocazione": sum(1 for v in incluse if v["collocazioni"] > 1),
                   "escluse": len(indice["esclusi"]), "fallite": len(indice["falliti"]),
                   "vettori": indice.get("vettori", {}).get("numero", 0)},
        "esclusioni_per_motivo": dict(sorted(motivi.items(), key=lambda x: -x[1])),
        "incluse": incluse, "escluse": indice["esclusi"], "fallite": indice["falliti"], "avvisi": indice["avvisi"],
    }


def scrivi_indice(indice, vettori, cartella):
    cartella.mkdir(parents=True)
    if vettori:
        import array
        dati = array.array("f", (x for vettore in vettori for x in vettore))
        if sys.byteorder != "little":
            dati.byteswap()
        (cartella / "vettori.f32").write_bytes(dati.tobytes())
        indice["vettori"] = {"file": "vettori.f32", "numero": len(vettori), "dimensioni": len(vettori[0]),
                             "sha256": hashlib.sha256(dati.tobytes()).hexdigest()}
    corpo = json.dumps(indice, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    (cartella / "indice.json").write_bytes(corpo)
    riepilogo = copertura(indice)
    (cartella / "copertura.json").write_text(json.dumps(riepilogo, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (cartella / "PRONTO").write_text(hashlib.sha256(corpo).hexdigest() + "\n")
    return riepilogo


def cartella_indici(dati):
    cartella = Path(dati).expanduser() / "indici"
    cartella.mkdir(parents=True, exist_ok=True)
    return cartella


def leggi_indice(cartella):
    """Carica e controlla un indice preparato. Solleva ValueError se incompleto."""
    cartella = Path(cartella)
    if (cartella / "indice.json").is_file() is False:
        raise ValueError(f"Indice assente in {cartella}")
    corpo = (cartella / "indice.json").read_bytes()
    pronto = (cartella / "PRONTO").read_text().strip() if (cartella / "PRONTO").is_file() else ""
    if hashlib.sha256(corpo).hexdigest() != pronto:
        raise ValueError(f"Indice incompleto o modificato: {cartella}")
    indice = json.loads(corpo)
    if indice.get("formato") != FORMATO:
        raise ValueError(f"Formato di indice non supportato: {indice.get('formato')}")
    vettori = None
    meta = indice.get("vettori")
    if meta:
        grezzo = (cartella / meta["file"]).read_bytes()
        if hashlib.sha256(grezzo).hexdigest() != meta["sha256"] or len(grezzo) != meta["numero"] * meta["dimensioni"] * 4:
            raise ValueError("Vettori dell'indice danneggiati")
        vettori = grezzo
    return indice, vettori


def sostituisci_collegamento(collegamento, destinazione):
    temporaneo = collegamento.with_name(collegamento.name + ".nuovo")
    if temporaneo.is_symlink() or temporaneo.exists():
        temporaneo.unlink()
    temporaneo.symlink_to(destinazione.name)
    os.replace(temporaneo, collegamento)


def hash_online(base, nome):
    richiesta = Request(base.rstrip("/") + "/" + "/".join(p for p in nome.split("/")),
                        headers={"Cache-Control": "no-cache", "User-Agent": "tutor-indice"})
    with _http.open(richiesta, timeout=20) as risposta:
        return hashlib.sha256(risposta.read()).hexdigest()


def verifica_online(indice, base, campione=12):
    """Il sito servito deve coincidere con la release dell'indice: confronto degli hash pubblici."""
    hashes = indice["release_sha256"]
    fissi = ["index.html", "materiali.json", "assets/tutor-del-prof.js", "area_alunni.html"]
    altri = sorted((n for n in indice["pagine"] if n not in fissi), key=lambda n: hashlib.sha256(n.encode()).hexdigest())
    diversi = []
    for nome in [n for n in fissi if n in hashes] + altri[:campione]:
        try:
            impronta = hash_online(base, quote(nome))
        except OSError as errore:
            diversi.append(f"{nome}: {errore}")
            continue
        if impronta != hashes[nome]:
            diversi.append(f"{nome}: hash diverso")
    return diversi


def prepara(args):
    from tutor_config import carica
    config = carica(args.config)
    if args.senza_ocr:
        config["ocr"] = None
    precedente, grezzo = None, None
    attivo = cartella_indici(args.dati) / "attivo"
    if attivo.exists():
        try:
            precedente, grezzo = leggi_indice(attivo.resolve())
        except (OSError, ValueError) as errore:
            print(f"Indice attivo non riutilizzabile: {errore}", file=sys.stderr)
    indicizzatore = Indicizzatore(args.release, config, precedente=precedente)
    indice = indicizzatore.costruisci()
    vettori = None
    if config.get("embedding") and not args.senza_vettori:
        testi = [testo_per_vettore(indice, e) for e in indice["estratti"]]
        try:
            noti = vettori_noti(precedente, grezzo, config["embedding"])
            nuovi = list(dict.fromkeys(t for t in testi if t not in noti))
            noti.update(zip(nuovi, incorpora(nuovi, config["embedding"])))
            vettori = [noti[t] for t in testi]
            indice["embedding"] = {"modello": config["embedding"]["modello"]}
        except OSError as errore:
            raise SystemExit(f"BGE-M3 non raggiungibile ({errore}). Riprova o usa --senza-vettori.") from None
    commit = indice["commit"][:12]
    nome = f"{commit}-{datetime.now().strftime('%Y%m%d%H%M%S%f')}"
    cartella = cartella_indici(args.dati) / nome
    riepilogo = scrivi_indice(indice, vettori, cartella)
    print(json.dumps({"indice": str(cartella), **riepilogo["totali"],
                      "esclusioni_per_motivo": riepilogo["esclusioni_per_motivo"],
                      "fallite": riepilogo["fallite"], "avvisi": riepilogo["avvisi"]}, ensure_ascii=False, indent=2))
    return cartella


def attiva(args):
    cartelle = cartella_indici(args.dati)
    destinazione = Path(args.indice).resolve() if args.indice else max(
        (c for c in cartelle.iterdir() if c.is_dir() and not c.is_symlink() and (c / "PRONTO").is_file()),
        key=lambda c: c.stat().st_mtime, default=None)
    if destinazione is None or destinazione.parent != cartelle.resolve():
        raise SystemExit("Nessun indice preparato da attivare in " + str(cartelle))
    indice, _ = leggi_indice(destinazione)
    if not args.senza_verifica_online:
        diversi = verifica_online(indice, args.sito)
        if diversi:
            raise SystemExit("Indice NON attivato: il sito servito non coincide con la release "
                             f"{indice['commit'][:12]}.\n  " + "\n  ".join(diversi[:8]))
    attivo = cartelle / "attivo"
    if attivo.is_symlink() and attivo.resolve() != destinazione:
        sostituisci_collegamento(cartelle / "precedente", attivo.resolve())
    sostituisci_collegamento(attivo, destinazione)
    # Si tengono l'attivo, il precedente e i tre più recenti.
    tenuti = {attivo.resolve(), (cartelle / "precedente").resolve() if (cartelle / "precedente").is_symlink() else None}
    vecchi = sorted((c for c in cartelle.iterdir() if c.is_dir() and not c.is_symlink()), key=lambda c: c.stat().st_mtime)
    for cartella in vecchi[:-3]:
        if cartella.resolve() not in tenuti:
            shutil.rmtree(cartella)
    print(f"Indice attivo: {destinazione.name} (release {indice['commit'][:12]}). Il worker lo carica entro 30 secondi.")


def ripristina(args):
    cartelle = cartella_indici(args.dati)
    attivo, precedente = cartelle / "attivo", cartelle / "precedente"
    if not precedente.is_symlink() or not precedente.resolve().is_dir():
        raise SystemExit("Nessun indice precedente da ripristinare.")
    leggi_indice(precedente.resolve())
    corrente = attivo.resolve() if attivo.is_symlink() else None
    sostituisci_collegamento(attivo, precedente.resolve())
    if corrente:
        sostituisci_collegamento(precedente, corrente)
    print(f"Ripristinato l'indice {attivo.resolve().name}. Il worker lo carica entro 30 secondi.")


def stato(args):
    cartelle = cartella_indici(args.dati)
    for nome in ("attivo", "precedente"):
        collegamento = cartelle / nome
        if collegamento.is_symlink():
            dati = json.loads((collegamento.resolve() / "copertura.json").read_text(encoding="utf-8"))
            print(f"{nome}: {collegamento.resolve().name} · release {dati['commit'][:12]} · {json.dumps(dati['totali'], ensure_ascii=False)}")
        else:
            print(f"{nome}: nessuno")


def differenze(release, args):
    """File cambiati rispetto all'indice attivo e, fra questi, quelli che il sito non serve ancora."""
    nuovi = json.loads((release / "release.json").read_text(encoding="utf-8"))["sha256"]
    attivo = cartella_indici(args.dati) / "attivo"
    vecchi = json.loads((attivo.resolve() / "indice.json").read_text(encoding="utf-8")).get("release_sha256", {}) \
        if attivo.exists() else {}
    cambiati = sorted(n for n, impronta in nuovi.items() if vecchi.get(n) != impronta)
    tolti = [n for n in vecchi if n not in nuovi]
    leggibili = [n for n in cambiati if PurePosixPath(n).suffix in {".html", ".json", ".js", ".css", ".pdf", ".docx", ".vtt"}
                 and not n.startswith((".", "api/"))]
    in_attesa = []
    for nome in leggibili[-60:]:
        try:
            if hash_online(args.sito, quote(nome)) != nuovi[nome]:
                in_attesa.append(nome)
        except OSError as errore:
            in_attesa.append(f"{nome} ({errore})")
        if len(in_attesa) == 5:
            break
    return cambiati + tolti, in_attesa


def sincronizza(args):
    """Aggiorna l'indice solo se il sito pubblicato è cambiato. Lo lancia il worker ogni pochi minuti."""
    registro = cartella_indici(args.dati).parent / "sincronia.json"
    uscita = subprocess.run(["git", "-C", str(Path(args.repo).resolve()), "ls-remote", "origin", f"refs/heads/{args.ramo}"],
                            check=True, capture_output=True, text=True, timeout=60).stdout.split()
    if not uscita:
        raise SystemExit(f"Ramo {args.ramo} non trovato")
    commit = uscita[0]
    try:
        fatto = json.loads(registro.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        fatto = {}
    if fatto.get("commit") == commit:
        return
    args.commit = commit
    esito = aggiorna(args, solo_se_cambiato=True)
    temporaneo = registro.with_suffix(".nuovo")
    temporaneo.write_text(json.dumps({"commit": commit, "esito": esito,
                                      "quando": datetime.now().isoformat(timespec="seconds")}, ensure_ascii=False) + "\n",
                          encoding="utf-8")
    os.replace(temporaneo, registro)
    print(f"Sincronia con {commit[:12]}: {esito}")


def aggiorna(args, solo_se_cambiato=False):
    """Esporta la cima remota del ramo Aruba in una cartella nuova, prepara e attiva l'indice."""
    repo = Path(args.repo).resolve()
    subprocess.run(["git", "-C", str(repo), "fetch", "--quiet", "origin", args.ramo], check=True)
    commit = args.commit or subprocess.check_output(["git", "-C", str(repo), "rev-parse", "FETCH_HEAD"], text=True).strip()
    with tempfile.TemporaryDirectory(prefix="tutor-aggiorna-") as temporanea:
        albero = Path(temporanea) / "albero"
        subprocess.run(["git", "-C", str(repo), "worktree", "add", "--detach", str(albero), commit], check=True,
                       capture_output=True)
        try:
            release = Path(temporanea) / "release"
            subprocess.run([sys.executable, str(albero / "scripts" / "package_aruba.py"), "--output", str(release)],
                           check=True, cwd=albero, stdout=subprocess.DEVNULL if solo_se_cambiato else None)
            if solo_se_cambiato:
                cambiati, in_attesa = differenze(release, args)
                if not cambiati:
                    return "nessun file del sito cambiato"
                if in_attesa:
                    # Il rilascio su Aruba è in corso: si riprova al prossimo giro, senza preparare niente.
                    raise SystemExit("Il sito non serve ancora questa revisione: " + ", ".join(in_attesa[:3]))
            comando = [sys.executable, str(albero / "scripts" / "tutor_indice.py"), "--dati", str(args.dati)]
            if args.config:
                comando += ["--config", args.config]
            subprocess.run(comando + ["prepara", "--release", str(release)]
                           + (["--senza-vettori"] if args.senza_vettori else []), check=True)
            subprocess.run(comando + ["attiva", "--sito", args.sito], check=True)
            return "indice aggiornato"
        finally:
            subprocess.run(["git", "-C", str(repo), "worktree", "remove", "--force", str(albero)], check=False)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--dati", default=str(DATI_PREDEFINITI), help="Cartella dati del tutor (indici).")
    parser.add_argument("--config", help="Configurazione del modello (predefinita: tutor/modello.json).")
    comandi = parser.add_subparsers(dest="comando", required=True)
    p = comandi.add_parser("prepara")
    p.add_argument("--release", required=True, type=Path)
    p.add_argument("--senza-vettori", action="store_true")
    p.add_argument("--senza-ocr", action="store_true")
    p = comandi.add_parser("attiva")
    p.add_argument("--indice", help="Cartella dell'indice (predefinita: l'ultima preparata).")
    p.add_argument("--sito", default=SITO_ARUBA)
    p.add_argument("--senza-verifica-online", action="store_true", help="Solo per collaudo locale.")
    comandi.add_parser("ripristina")
    comandi.add_parser("stato")
    p = comandi.add_parser("aggiorna")
    p.add_argument("--repo", required=True)
    p.add_argument("--ramo", default="codex/aruba-metodologieoperativessas")
    p.add_argument("--commit")
    p.add_argument("--sito", default=SITO_ARUBA)
    p.add_argument("--senza-vettori", action="store_true")
    p = comandi.add_parser("sincronizza", help="Come aggiorna, ma solo se il sito pubblicato è cambiato.")
    p.add_argument("--repo", required=True)
    p.add_argument("--ramo", default="codex/aruba-metodologieoperativessas")
    p.add_argument("--sito", default=SITO_ARUBA)
    p.add_argument("--senza-vettori", action="store_true")
    args = parser.parse_args()
    {"prepara": prepara, "attiva": attiva, "ripristina": ripristina, "stato": stato, "aggiorna": aggiorna,
     "sincronizza": sincronizza}[args.comando](args)


if __name__ == "__main__":
    main()
