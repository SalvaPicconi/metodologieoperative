#!/usr/bin/env python3
"""Esporta il sito statico alla radice del dominio Aruba, senza modificare le fonti.

Uso: python3 scripts/package_aruba.py --output /percorso/nuova-cartella
L'output deve essere assente: un'esportazione non sovrascrive una precedente.
"""
import argparse
import functools
import hashlib
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import subprocess
from urllib.parse import unquote, urlsplit
import zipfile
import base64

import cruscotto

ROOT = Path(__file__).resolve().parents[1]
DOMAIN = "https://www.metodologieoperativessas.it"
OLD = "https://salvapicconi.github.io/metodologieoperative"
CHIAVE_TUTOR = "scripts/tutor-aruba-public.pem"
EXCLUDED = {".claude", ".github", "scripts", "supabase", "programmi-src", "PWA-Metodologie-Operative", "tutor", "monitoraggio"}
# File che restano nel repository ma non vanno online: non si esportano e l'.htaccess
# risponde 410, perche la pubblicazione non cancella mai i file gia presenti sul server.
NON_PUBBLICATI = {
    "materiali/quarto/animazione-casi.pdf",  # Scelta individuale dei casi solo nella scheda online.
    "programmi.json",  # programma di materia: servito con una sessione dell'Area docente
    "materiali/quarto/verifica_sommativa_4SSAS.pdf",  # testo della verifica protetta da password
    # Testi cartacei delle verifiche 2025/26, senza link: restano nel repository per il docente.
    "materiali/biennio/Verifica_Sommativa_2SSAS_Servizi_v3.pdf",
    "materiali/terzo/Verifica_Sommativa_3SSAS.pdf",
    "materiali/terzo/Sezione_E_Laboratorio_Autobiografico_3SSAS.pdf",
    # File di lavoro senza link e con percorsi rotti: modello di verifica ed esempio tecnico.
    "materiali/verifica_template.html",
    "materiali/compresenza/docs/ESEMPIO_INTEGRAZIONE.html",
    # Anno di prova: fuori da menu e home dal 24/10/2026, con la password nel codice (titolare, 4/12/2026).
    "anno-di-prova.html",
    "anno-di-prova-presentazione.html",
}


def pubblico_per_tutor(name):
    """Le pagine riservate al personale restano fuori dall'assistenza agli alunni."""
    riservato = re.compile(r"(?:^|[\W_])(?:docente|docenti|riservat[oaie]|carola|soluzioni)(?:$|[\W_])", re.I)
    return (
        name.endswith(".html") and name not in NON_PUBBLICATI
        and not riservato.search(name)
        and name not in {"offline.html", "programmi.html", "programmazione.html",
                         "valutazione-artefatti.html", "verifiche_correzione.html", "dashboard-sito.html"}
    )


# Riservate al docente anche se il nome non lo dice: niente «Questa pagina ti è stata utile?».
SENZA_FEEDBACK = {"area_docente.html", "stroop_statistiche.html", "materiali/quinto/anzianita-societa-welfare.html"}
FEEDBACK = '<script src="/assets/feedback-pagina.js?v=1" defer></script>\n'


def con_feedback(name):
    """Tutte le pagine per alunni e visitatori, compiti e verifiche compresi (titolare, 2/1/2027)."""
    return pubblico_per_tutor(name) and name not in SENZA_FEEDBACK


# Allegati che il tutor puo leggere. Il nome e solo il primo filtro: tutor_indice.py li include
# soltanto se compaiono nel catalogo pubblico o sono collegati da una pagina pubblica inclusa.
ESTENSIONI_ALLEGATI_TUTOR = {".pdf", ".docx", ".pptx", ".vtt", ".srt"}
ALLEGATO_ESCLUSO = re.compile(
    r"(?:^|[\W_])(?:verific\w*|sommativ\w*|soluzion\w*|correttor\w*|correzion\w*|chiav[ei]|"
    r"docente|docenti|riservat[oaie]|carola)(?:$|[\W_])", re.I)


def allegato_pubblico_per_tutor(name):
    """Primo filtro per PDF, Word, slide e trascrizioni: niente verifiche, chiavi, archivi o fonti docente."""
    path = Path(name)
    return (
        path.suffix.lower() in ESTENSIONI_ALLEGATI_TUTOR and name not in NON_PUBBLICATI
        and path.parts[0] not in EXCLUDED and path.parts[0] in {"materiali", "assets", "output"}
        and not any(parte.casefold() in {"archivio", "riservato", "riservata"} for parte in path.parts[:-1])
        and not ALLEGATO_ESCLUSO.search(name)
    )


class Fields(HTMLParser):
    def __init__(self):
        super().__init__()
        self.fields = []

    def handle_starttag(self, tag, attrs):
        # Non cambiare chiavi di salvataggio, identita e campi delle attivita.
        self.fields.append((tag, tuple((key, value) for key, value in attrs
                           if key in {"id", "name", "data-key", "data-field", "data-save"}
                           or key.startswith("data-progress"))))


PRESENTAZIONE_LIM = ('<link rel="stylesheet" href="/assets/presentazione-lim.css?v=4">\n'
                     '<script src="/assets/presentazione-lim.js?v=4" defer></script>\n')


@functools.lru_cache
def pagine_teoria():
    """Pagine HTML con "tipo": "teoria" nelle sezioni attive di materiali.json (l'archivio resta fuori)."""
    trovate = set()

    def cerca(voce):
        if isinstance(voce, dict):
            if voce.get("tipo") == "teoria":
                file = (voce.get("file") or "").split("?")[0].split("#")[0]
                if file.endswith(".html"):
                    trovate.add(file)
            for chiave, valore in voce.items():
                if chiave != "archivio":
                    cerca(valore)
        elif isinstance(voce, list):
            for valore in voce:
                cerca(valore)

    cerca(json.loads((ROOT / "materiali.json").read_text(encoding="utf-8")))
    return frozenset(trovate)


def transform(name, raw, tutor=False):
    if name.endswith(".html"):
        text = raw.decode("utf-8")
        text = text.replace(OLD, DOMAIN)
        # Anche l'indirizzo visibile dei collegamenti al sito.
        text = text.replace(OLD.removeprefix("https://"), DOMAIN.removeprefix("https://"))
        # Le configurazioni pathPrefixes, prive dello slash finale, restano intatte.
        if name in {"index.html", "offline.html"}:
            text = text.replace("/metodologieoperative/", "/")
        before, after = Fields(), Fields()
        before.feed(raw.decode("utf-8"))
        after.feed(text)
        assert before.fields == after.fields, f"Campi cambiati: {name}"
        # Misure minime di tocco per i controlli ricorrenti (assets/tocco.css), dopo gli stili della pagina;
        # si aggiunge dopo il controllo dei campi, che confronta tutti i tag della pagina.
        chiusura = text.lower().find("</head>")
        if chiusura >= 0:
            text = text[:chiusura] + '<link rel="stylesheet" href="/assets/tocco.css?v=1">\n' + text[chiusura:]
        # «Presentazione LIM» nelle pagine di teoria elencate in materiali.json (assets/presentazione-lim.js).
        if chiusura >= 0 and name in pagine_teoria():
            text = text[:chiusura] + PRESENTAZIONE_LIM + text[chiusura:]
        if con_feedback(name):
            # Feedback anonimo in fondo alla pagina (assets/feedback-pagina.js), prima dell'ultimo </body>.
            fine = text.lower().rfind("</body>")
            text = text[:fine] + FEEDBACK + text[fine:] if fine >= 0 else text + FEEDBACK
        if tutor and pubblico_per_tutor(name):
            if name == "index.html":
                # Niente pulsante «Installa App» né istruzioni di installazione in home.
                assert "pwa-install" not in text and "Come installare" not in text, "Invito a installare l'app in home"
            if name == "materiali/quinto/dossier-ada.html":
                text = text.replace(
                    'apri la <strong>Chat con il tutor</strong> sotto la risposta. Hai cinque messaggi in tutto il dossier.',
                    'apri l’<strong>Assistente del Prof.</strong> dal pulsante in basso.',
                )
            risorse = ('<link rel="stylesheet" href="/assets/tutor-del-prof.css?v=11">\n'
                       '<script type="module" src="/assets/tutor-del-prof.js?v=11"></script>\n')
            # Prima dell'ultimo </body>: alcune pagine contengono «</body>» dentro i loro script (stampa, esportazione).
            fine = text.lower().rfind("</body>")
            text = text[:fine] + risorse + text[fine:] if fine >= 0 else text + risorse
        return text.encode("utf-8")
    if name in {"manifest.json", "service-worker.js"}:
        text = raw.decode("utf-8").replace("/metodologieoperative/", "/")
        if name == "service-worker.js":
            text = text.replace("metop-lab-v25", "metop-aruba-v2")
            if tutor:
                text = re.sub(r"(const CACHE_NAME = '[^']+)'", r"\1-tutor11'", text, count=1)
        return text.encode("utf-8")
    return raw


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", required=True, type=Path)
    modalita_tutor = parser.add_mutually_exclusive_group()
    modalita_tutor.add_argument("--tutor", action="store_true", help="Includi il tutor nelle pagine degli alunni.")
    modalita_tutor.add_argument("--senza-tutor", action="store_true", help="Disattiva frontend e servizio Aruba.")
    args = parser.parse_args()
    dest = args.output.resolve()
    if dest.exists():
        parser.error("La cartella di output esiste gia: usare una nuova destinazione.")
    if dest == ROOT or ROOT in dest.parents:
        parser.error("L'esportazione deve essere fuori dal repository.")
    files = subprocess.check_output(["git", "ls-files", "-z"], cwd=ROOT).decode().split("\0")
    tutor_aruba = CHIAVE_TUTOR in files and not args.senza_tutor
    tutor = (args.tutor or tutor_aruba) and not args.senza_tutor
    dest.mkdir(parents=True)
    site = dest / "site"
    changed, hashes = [], {}
    for name in filter(None, files):
        path = Path(name)
        if path.parts[0] in EXCLUDED or path.name.startswith(".") or name in NON_PUBBLICATI:
            continue
        if len(path.parts) == 1 and path.suffix.lower() in {".md", ".txt"}:
            continue
        raw = (ROOT / path).read_bytes()
        output = transform(name, raw, tutor=tutor)
        target = site / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(output)
        hashes[name] = hashlib.sha256(output).hexdigest()
        if output != raw:
            changed.append(name)

    if tutor_aruba:
        api = site / "api"
        api.mkdir(exist_ok=True)
        for origine, nome in (("scripts/tutor_aruba.php", "tutor.php"), (CHIAVE_TUTOR, "tutor-worker.pub")):
            dati = (ROOT / origine).read_bytes()
            if nome == "tutor.php":
                segnaposto = b"const NON_PUBBLICATI_TUTOR = [];"
                assert dati.count(segnaposto) == 1, "Segnaposto NON_PUBBLICATI_TUTOR assente"
                elenco = json.dumps(sorted(NON_PUBBLICATI), ensure_ascii=False).encode()
                dati = dati.replace(segnaposto, b"const NON_PUBBLICATI_TUTOR = " + elenco + b";")
            (api / nome).write_bytes(dati)
            hashes["api/" + nome] = hashlib.sha256(dati).hexdigest()

    # Dashboard dell'Area docente: stato del sito ricalcolato a ogni pubblicazione, dietro la sessione docente.
    api = site / "api"
    api.mkdir(exist_ok=True)
    stato = json.dumps(cruscotto.dati(pubblicati=set(hashes)), ensure_ascii=False, separators=(",", ":")).encode()
    dati = (ROOT / "scripts/cruscotto_aruba.php").read_bytes()
    segnaposto = b"const DATI_CRUSCOTTO = '';"
    assert dati.count(segnaposto) == 1, "Segnaposto DATI_CRUSCOTTO assente"
    dati = dati.replace(segnaposto, b"const DATI_CRUSCOTTO = '" + base64.b64encode(stato) + b"';")
    (api / "cruscotto.php").write_bytes(dati)
    hashes["api/cruscotto.php"] = hashlib.sha256(dati).hexdigest()

    # Compatibilita dei link prefissati, HTTPS e un solo dominio per i salvataggi locali.
    htaccess = '''# Metodologie Operative SSAS - esportazione Aruba
DirectoryIndex index.html
RewriteEngine On
RewriteRule ^\\.tutor-state(?:/|$) - [F,END,NC]
''' + ('' if tutor_aruba else "RewriteRule ^api/tutor[.]php$ - [G,END,NC]\n") + '''
RewriteCond %{HTTPS} !=on [OR]
RewriteCond %{HTTP_HOST} !^www\\.metodologieoperativessas\\.it$ [NC]
RewriteRule ^ https://www.metodologieoperativessas.it%{REQUEST_URI} [R=302,L]
RewriteRule ^metodologieoperative(?:/(.*))?$ /$1 [R=302,L]
''' + "".join(f"RewriteRule ^{re.escape(name)}$ - [G,L]\n" for name in sorted(NON_PUBBLICATI)) + '''<IfModule mod_headers.c>
  <FilesMatch "^(service-worker\\.js|manifest\\.json)$">
    Header set Cache-Control "no-cache"
  </FilesMatch>
</IfModule>
'''
    (site / ".htaccess").write_text(htaccess)
    hashes[".htaccess"] = hashlib.sha256(htaccess.encode()).hexdigest()
    # Tutti i file indispensabili all'installazione della PWA devono essere presenti.
    sw = (site / "service-worker.js").read_text()
    cache_list = sw.split("const STATIC_CACHE_URLS = [", 1)[1].split("];", 1)[0]
    for url in re.findall(r"'([^']+)'", cache_list):
        local = unquote(urlsplit(url).path).lstrip("/") or "index.html"
        assert (site / local).is_file(), f"Risorsa PWA assente: {url}"
    manifest = json.loads((site / "manifest.json").read_text())
    assert manifest["start_url"] == manifest["scope"] == "/"
    for icon in manifest["icons"]:
        assert (site / icon["src"].lstrip("/")).is_file()
    # Nessuna trasformazione dei dataset o del protocollo di salvataggio.
    assert not (site / "programmi.json").exists()
    for name in ["programmi-percorsi.json", "materiali-curricolo.json", "materiali.json",
                 "assets/progress.js", "assets/progress-global.js",
                 "assets/progress-dashboard.js", "assets/docente-accesso.js"]:
        assert (site / name).read_bytes() == (ROOT / name).read_bytes(), name
    release = {
        "domain": DOMAIN,
        "source_commit": subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT).decode().strip(),
        "transformed_files": changed,
        "sha256": hashes,
        "checks": ["identificatori HTML conservati", "dataset identici", "progress identico",
                   "PWA cache presente", "icone presenti", "prefissi Supabase conservati"],
        "pending": ["attivazione Aruba", "upload ed estrazione", "HTTPS e redirect Apache",
                    "CORS Supabase", "collaudo online senza scritture studenti",
                    "rientro con i codici esistenti; bozze browser sul vecchio indirizzo"],
    }
    (dest / "release.json").write_text(json.dumps(release, ensure_ascii=False, indent=2) + "\n")
    archive = dest / "metodologieoperativessas-aruba.zip"
    with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED) as zipped:
        for path in sorted(site.rglob("*")):
            if path.is_file():
                zipped.write(path, path.relative_to(site))
    print(json.dumps({"archive": str(archive), "files": len(hashes),
                      "transformed": len(changed), "bytes": archive.stat().st_size,
                      "checks": release["checks"]}, ensure_ascii=False))


if __name__ == "__main__":
    main()
