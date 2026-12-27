#!/usr/bin/env python3
"""Stato del sito per la dashboard dell'Area docente (dashboard-sito.html).

Tutto si ricava dai file a ogni pubblicazione: package_aruba.py chiama dati() e mette il risultato in
api/cruscotto.php, che risponde solo a una sessione docente valida. Qui non si scrive niente a mano,
tranne i punti di scripts/cruscotto-note.json, che si chiudono da soli quando il testo viene corretto.

Uso: python3 scripts/cruscotto.py            riepilogo di che cosa manca
     python3 scripts/cruscotto.py --json     dati completi
     python3 scripts/cruscotto.py --scheda F scrive in F lo stato in Markdown, per chi non apre il repository
"""
from collections import defaultdict
import hashlib
from html import unescape
import json
from pathlib import Path
import re
import subprocess
import sys
from urllib.parse import unquote

ROOT = Path(__file__).resolve().parents[1]
ANNI = [("primo", "Prima"), ("secondo", "Seconda"), ("terzo", "Terza"), ("quarto", "Quarta"), ("quinto", "Quinta")]


def leggi(nome):
    return json.loads((ROOT / nome).read_text(encoding="utf-8"))


def base(file):
    return (file or "").split("#")[0].split("?")[0]


def catalogo(materiali):
    """file -> (titolo, tipo, livello) da materiali.json, archivio escluso."""
    voci = {}

    def visita(x):
        if isinstance(x, dict):
            if x.get("file") and x.get("titolo"):
                voci.setdefault(base(x["file"]), (x["titolo"], (x.get("tipo") or "").lower(), x.get("livello", "")))
            for v in x.values():
                visita(v)
        elif isinstance(x, list):
            for v in x:
                visita(v)
    visita({k: v for k, v in materiali.items() if k != "archivio"})
    return voci


def titolo_pagina(testo, file):
    m = re.search(r"<title>(.*?)</title>", testo, re.S | re.I)
    if not m:
        return file
    return re.sub(r"\s+", " ", unescape(m.group(1))).strip().replace(" · Metodologie Operative", "")


def aperto(punto):
    percorso = ROOT / punto["file"]
    if not percorso.is_file():
        return True
    raw = percorso.read_bytes()
    if "uguale" in punto:
        return hashlib.sha256(raw).hexdigest() == punto["uguale"]
    testo = raw.decode("utf-8", "replace")
    if "cerca" in punto:
        # Anche se la frase è spezzata da grassetti o entità HTML.
        return punto["cerca"] in re.sub(r"\s+", " ", unescape(re.sub(r"<[^>]+>", "", testo)))
    if "manca" in punto:
        return punto["manca"] not in testo
    return True


def collegamenti_rotti(pagine, pubblicati):
    rotti = []
    for file, testo in pagine.items():
        corpo = re.sub(r"(?s)<script.*?</script>|<!--.*?-->", "", testo)
        for href in sorted(set(re.findall(r'(?:href|src)="([^"]+)"', corpo))):
            h = unescape(href)
            if re.match(r"[a-z][a-z0-9+.-]*:|//|#|\?|$", h, re.I) or "{" in h:
                continue
            meta = unquote(base(h))
            if meta.startswith("/"):
                meta = re.sub(r"^/(metodologieoperative/)?", "", meta) or "index.html"
            else:
                pezzi = []
                for p in (str(Path(file).parent) + "/" + meta).split("/"):
                    if p == "..":
                        pezzi and pezzi.pop()
                    elif p not in ("", "."):
                        pezzi.append(p)
                meta = "/".join(pezzi)
            if meta and meta not in pubblicati and not meta.startswith("api/") and meta + "/index.html" not in pubblicati \
                    and (meta.rstrip("/") + "/index.html") not in pubblicati:
                rotti.append({"da": file, "a": h})
    return rotti


def dati(pubblicati=None, commit=None):
    file_repo = [f for f in subprocess.check_output(["git", "ls-files", "-z"], cwd=ROOT).decode().split("\0") if f]
    pubblicati = set(pubblicati or file_repo)
    materiali = leggi("materiali.json")
    voci = catalogo(materiali)
    correzione = {v["pagina"] for v in leggi("assets/verifiche-correzione.json")["verifiche"]}
    compiti = leggi("assets/compiti-vacanze.json")
    assegnate = {base(p).lstrip("/") for p in re.findall(r'"(/?[^"]+\.html[^"]*)"', json.dumps(compiti["classi"], ensure_ascii=False))}
    pagine = {f: (ROOT / f).read_text(encoding="utf-8", errors="replace")
              for f in pubblicati if f.endswith(".html") and (ROOT / f).is_file()}

    def scheda(file, titolo=None):
        t = pagine.get(file, "")
        tit, tipo, livello = voci.get(file, (None, "", ""))
        return {"file": file, "titolo": titolo or tit or titolo_pagina(t, file), "tipo": tipo, "livello": livello,
                "note": len(set(re.findall(r'id="nota-(\d+)"', t))), "bibliografia": "Bibliografia" in t,
                "esercizi": file in correzione, "assegnata": file in assegnate, "online": file in pubblicati}

    prima_uda, usi, classi = {}, defaultdict(list), []
    moduli = {a: leggi(f"programmi-src/moduli-{a}-anno.json")["moduli"] for a, _ in ANNI}
    for anno, _ in ANNI:
        for u in moduli[anno]:
            for m in u.get("materiali", []):
                f = base(m.get("file"))
                prima_uda.setdefault(f, f"{anno}-{u['n']}")
                usi[f].append(f"{anno}-{u['n']}")

    da_rivedere = {}
    for anno, nome in ANNI:
        elenco = []
        for u in sorted(moduli[anno], key=lambda x: x["n"]):
            chiave, visti, righe = f"{anno}-{u['n']}", set(), []
            for m in u.get("materiali", []):
                f = base(m.get("file"))
                if f and f not in visti:
                    visti.add(f)
                    righe.append(scheda(f, m.get("titolo")))
            teorie = [r for r in righe if r["tipo"] == "teoria"]
            complete = [r for r in teorie if r["note"] and r["bibliografia"]]
            esercizi = [r for r in righe if r["esercizi"] and r["tipo"] not in ("teoria", "verifica", "laboratorio")]
            propri = [r for r in esercizi if prima_uda[r["file"]] == chiave and "ripasso" not in r["file"]]
            laboratori = [r for r in righe if r["tipo"] == "laboratorio" or re.match(r"materiali/laboratorio/|lab_", r["file"])]
            verifiche = [r for r in righe if r["tipo"] == "verifica"]
            if complete:
                for r in teorie:
                    if r not in complete:
                        da_rivedere.setdefault(r["file"], (r, []))[1].append(chiave)

            def parte(stato, pagine_parte):
                return {"stato": stato, "pagine": [r["file"] for r in pagine_parte]}
            contenuti = [c["attivita"] if isinstance(c, dict) else c for c in u.get("contenuti", [])]
            competenze = sorted({a["competenza"] for c in u.get("contenuti", []) if isinstance(c, dict)
                                 for a in c.get("agganci", []) if a.get("competenza")})
            # Le versioni si chiedono solo dove c'è un autoapprendimento proprio della UDA.
            presenti = {r["livello"] for r in righe}
            versioni = [v for v in ("intermedio", "semplificato") if v not in presenti] if propri else []
            elenco.append({
                "id": chiave, "n": u["n"], "titolo": u["titolo"], "periodo": u.get("periodo", ""),
                "ore": u.get("monteOre", ""), "sintesi": u.get("sintesi", ""), "prodotto": u.get("prodottoFinale", ""),
                "contenuti": contenuti, "competenze": competenze, "materiali": righe, "versioniMancanti": versioni,
                "parti": {
                    "teoria": parte("ok" if complete else "rivedere" if teorie else "manca", complete or teorie),
                    "esercizi": parte("ok" if propri else "condivisa" if esercizi else "manca", propri or esercizi),
                    "laboratorio": parte("ok" if laboratori else "facoltativa", laboratori),
                    "verifica": parte("ok" if verifiche else "facoltativa", verifiche),
                }})
        classi.append({"id": anno, "nome": nome, "uda": elenco})

    punti = [{**{k: p[k] for k in ("titolo", "uda", "file", "cosa", "consegna") if k in p},
              "assegnata": p["file"] in assegnate} for p in leggi("scripts/cruscotto-note.json")["punti"] if aperto(p)]
    for f, (r, dove) in da_rivedere.items():
        punti.append({"titolo": f"«{r['titolo']}» senza note e bibliografia", "uda": dove[0], "file": f,
                      "cosa": "È una seconda teoria della UDA: non ha note numerate, bibliografia e sitografia.",
                      "consegna": "Verifica i testi sulle fonti e aggiungi poche note e la bibliografia. Se ripete la teoria principale, proponi di togliere il doppione invece di correggerlo.",
                      "assegnata": r["assegnata"]})
    noti = {f"{c['id']}-{u['n']}" for c in classi for u in c["uda"]}
    ignote = [p["uda"] for p in punti if p.get("uda") and p["uda"] not in noti]
    assert not ignote, f"UDA inesistenti in cruscotto-note.json: {ignote}"

    in_uda = set(usi)
    fuori = [scheda(f) for f in voci if f not in in_uda and (f in pubblicati)]
    principali = [{"file": f, "titolo": titolo_pagina(t, f)} for f, t in sorted(pagine.items())
                  if "/" not in f and f not in in_uda and f not in voci]
    altre = [{"file": f, "titolo": titolo_pagina(t, f)} for f, t in sorted(pagine.items())
             if "/" in f and f not in in_uda and f not in voci]

    interventi = []
    for m in re.finditer(r"^- \*\*(\d{4}-\d\d-\d\d)\*\* · ([^·\n]+) · (.+)$", (ROOT / "REGISTRO.md").read_text(encoding="utf-8"), re.M):
        testo = re.sub(r"\s*\([0-9a-f]{7}, run \d+\)|\s*\(commit di questa voce\)", "", m.group(3))
        interventi.append({"data": m.group(1), "chi": m.group(2).strip(), "testo": re.sub(r"[*`]", "", testo)})
        if len(interventi) == 12:
            break
    if commit is None:
        commit = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT).decode().strip()
    return {
        "aggiornato": subprocess.check_output(["git", "log", "-1", "--format=%cI"], cwd=ROOT).decode().strip(),
        "commit": commit[:7],
        "compiti": {"attivo": bool(compiti.get("attivo")), "scadenza": compiti.get("scadenza"), "pagine": sorted(assegnate)},
        "classi": classi, "punti": punti, "rotti": collegamenti_rotti(pagine, pubblicati),
        "indice": {"principali": principali, "fuori": fuori, "altre": altre}, "interventi": interventi,
    }


VERSIONI = {"intermedio": "intermedia", "semplificato": "semplificata"}
SEGNI = {"ok": "c'è", "manca": "MANCA", "rivedere": "da rivedere", "condivisa": "in comune", "facoltativa": "–"}


def scheda_markdown(d):
    """Fotografia dello stato: si rigenera, non si corregge a mano."""
    righe = ["# Stato del sito Metodologie Operative", "",
             f"File generato da `scripts/cruscotto.py --scheda` sul commit `{d['commit']}` del {d['aggiornato'][:16].replace('T', ' ')}. "
             "Non si modifica a mano: si rigenera dopo ogni pubblicazione. Se il ramo pubblicato è più avanti, vale il ramo.", "",
             "«In comune» vuol dire che gli esercizi servono a più UDA e manca una pagina dedicata. "
             "Il trattino indica una parte facoltativa che non c'è."]
    if d["compiti"]["attivo"]:
        righe += ["", f"**Pagine assegnate come compito, da non modificare fino al {d['compiti']['scadenza']}:** "
                  + ", ".join(f"`{p}`" for p in d["compiti"]["pagine"]) + "."]
    for c in d["classi"]:
        righe += ["", f"## {c['nome']}", "", "| UDA | Titolo | Teoria | Autoapprendimento | Versioni mancanti | Laboratorio | Verifica |",
                  "|---|---|---|---|---|---|---|"]
        for u in c["uda"]:
            s = {k: SEGNI[v["stato"]] for k, v in u["parti"].items()}
            righe.append(f"| {u['n']} | {u['titolo']} | {s['teoria']} | {s['esercizi']} | "
                         f"{', '.join(VERSIONI[v] for v in u['versioniMancanti']) or '–'} | {s['laboratorio']} | {s['verifica']} |")
    righe += ["", "## Punti da correggere", ""]
    righe += [f"- `{p['uda']}` · {p['titolo']} (`{p['file']}`){' · pagina assegnata' if p['assegnata'] else ''}" for p in d["punti"]]
    righe += ["", "## Collegamenti rotti", ""] + [f"- `{r['da']}` → `{r['a']}`" for r in d["rotti"]]
    return "\n".join(righe) + "\n"


def main():
    d = dati()
    if "--scheda" in sys.argv:
        Path(sys.argv[sys.argv.index("--scheda") + 1]).write_text(scheda_markdown(d), encoding="utf-8")
        return
    if "--json" in sys.argv:
        print(json.dumps(d, ensure_ascii=False, indent=1))
        return
    for c in d["classi"]:
        for u in c["uda"]:
            stati = " · ".join(f"{k} {v['stato']}" for k, v in u["parti"].items())
            versioni = f"  | senza versione {' e '.join(VERSIONI[v] for v in u['versioniMancanti'])}" if u["versioniMancanti"] else ""
            print(f"{c['nome']:8} {u['n']:2}  {stati}  | {u['titolo'][:46]}{versioni}")
    print("\nPunti aperti:", *(f"- {p['uda']} {p['titolo']}{' [assegnata]' if p['assegnata'] else ''}" for p in d["punti"]), sep="\n")
    print("\nCollegamenti rotti:", *(f"- {r['da']} → {r['a']}" for r in d["rotti"]), sep="\n")
    print("\nFuori dalle UDA:", *(x["file"] for x in d["indice"]["fuori"]), sep="\n  ")
    print("\nAltre pagine:", *(x["file"] for x in d["indice"]["altre"]), sep="\n  ")


if __name__ == "__main__":
    main()
