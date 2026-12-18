#!/usr/bin/env python3
"""Scrive in ogni pagina di attività il riquadro «Obiettivi di apprendimento».

Il riquadro non si scrive a mano: nasce dai programmi, come la riga «Nel programma»
delle pagine anno. Per ogni pagina elencata in `materiali-curricolo.json` (generato da
`scripts/programmi.py build`) lo script inserisce, fra i segni

    <!-- obiettivi:inizio ... -->  ...  <!-- obiettivi:fine -->

le UDA che usano la pagina, con competenza, abilità e conoscenze del cappello della UDA
(campo `focus` in `programmi-src/moduli-*.json`). Se più UDA hanno gli stessi obiettivi,
compaiono una volta sola con tutti i titoli.

    python3 scripts/programmi.py build    # prima: aggiorna materiali-curricolo.json
    python3 scripts/obiettivi.py          # scrive o aggiorna i riquadri
    python3 scripts/obiettivi.py --check  # controlla senza scrivere

Il riquadro è solo testo: non ha campi, non tocca salvataggi né correzioni.
Restano fuori le verifiche, le guide alle verifiche e le pagine riservate al docente
(`ESCLUSE`). Dove il riquadro va messo in un punto preciso, nella pagina si scrive
`<!-- obiettivi:qui -->`; altrimenti va subito dopo l'apertura di <main>, o dopo la
prima </header>, o in testa al <body>.
"""
from __future__ import annotations

import html
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

# Pagine che non ricevono il riquadro, con il motivo.
ESCLUSE = {
    "materiali/quinto/anzianita-societa-welfare.html": "presentazione riservata al docente",
    "materiali/terzo/ripasso-terzo-anno.html": "ripasso dell'intero anno: rimanda a sei UDA",
}


def esclusa(percorso: str) -> str | None:
    if percorso in ESCLUSE:
        return ESCLUSE[percorso]
    nome = percorso.rsplit("/", 1)[-1]
    if "verifica" in nome:
        return "verifica o guida alla verifica"
    return None


INIZIO = "<!-- obiettivi:inizio · generato da scripts/obiettivi.py dai programmi: non modificare a mano -->"
FINE = "<!-- obiettivi:fine -->"
QUI = "<!-- obiettivi:qui -->"
BLOCCO_RE = re.compile(r"\n?<!-- obiettivi:inizio[^>]*-->.*?<!-- obiettivi:fine -->\n?", re.S)

STILE = """<style>
details.mo-obiettivi{box-sizing:border-box;max-width:min(900px,calc(100% - 1.5rem));margin:1rem auto;padding:0;background:#fff;border:1px solid #e3e6ee;border-left:6px solid #ec166c;border-radius:12px;color:#1e293b;font-size:1rem;line-height:1.5;text-align:left}
details.mo-obiettivi>summary.mo-ob-tit{cursor:pointer;list-style:none;display:flex;flex-wrap:wrap;align-items:baseline;gap:.2rem .6rem;padding:.75rem 1rem;margin:0;font-weight:700;font-size:1.05rem;color:#17385a;background:none;border:0}
details.mo-obiettivi>summary.mo-ob-tit::-webkit-details-marker{display:none}
details.mo-obiettivi>summary.mo-ob-tit::before{content:"▸";color:#d6105f;font-size:.9em}
details.mo-obiettivi[open]>summary.mo-ob-tit::before{content:"▾"}
details.mo-obiettivi .mo-ob-sub{font-weight:400;font-size:.9rem;color:#475569}
details.mo-obiettivi .mo-ob-corpo{padding:0 1rem .8rem}
details.mo-obiettivi .mo-ob-uda{border-top:1px solid #e3e6ee;padding:.6rem 0 .2rem}
details.mo-obiettivi .mo-ob-uda-tit{margin:.2rem 0 .5rem;font-weight:700;color:#d6105f;font-size:.95rem}
details.mo-obiettivi .mo-ob-et{margin:.6rem 0 .2rem;font-weight:700;font-size:.82rem;letter-spacing:.06em;text-transform:uppercase;color:#17385a}
details.mo-obiettivi .mo-ob-testo{margin:.1rem 0}
details.mo-obiettivi .mo-ob-nota{margin:.2rem 0;color:#475569;font-size:.92rem}
details.mo-obiettivi ul.mo-ob-lista{margin:.2rem 0 .3rem;padding-left:1.3rem}
details.mo-obiettivi ul.mo-ob-lista li{margin:.15rem 0}
details.mo-obiettivi .mo-ob-cod{display:inline-block;min-width:2.2em;margin-right:.3rem;padding:0 .35rem;border-radius:999px;background:#ec166c;color:#fff;font-weight:700;font-size:.85rem;text-align:center}
@media print{details.mo-obiettivi{break-inside:avoid}details.mo-obiettivi .mo-ob-corpo{display:block}}
</style>"""


def esc(t: str) -> str:
    return html.escape(t or "", quote=False)


def moduli_per_anno() -> dict:
    """Contenuti delle UDA, per le UDA senza competenza di indirizzo."""
    out = {}
    for nome in ("primo", "secondo", "terzo", "quarto", "quinto"):
        dati = json.loads((ROOT / f"programmi-src/moduli-{nome}-anno.json").read_text(encoding="utf-8"))
        for m in dati["moduli"]:
            out[(dati.get("anno") or f"{nome.capitalize()} anno", m["n"])] = m
    return out


def competenza_breve(titolo: str) -> str:
    return re.sub(r"^Competenza in uscita n°\s*\d+:\s*", "", titolo or "").strip()


def blocco(voci: list, moduli: dict) -> str:
    # Raggruppa le UDA con gli stessi obiettivi.
    gruppi = []
    for v in voci:
        chiave = (v.get("competenza"), v.get("competenzaIntermedia"), tuple(v.get("abilita") or []),
                  tuple(v.get("conoscenze") or []), v.get("ripiegoEuropea"))
        for g in gruppi:
            if g["chiave"] == chiave:
                g["uda"].append(v)
                break
        else:
            gruppi.append({"chiave": chiave, "uda": [v]})

    parti = []
    for g in gruppi:
        v = g["uda"][0]
        titoli = " · ".join(f"{esc(u['anno'])}, UDA {u['n']}: {esc(u['titolo'])}" for u in g["uda"])
        r = [f'<div class="mo-ob-uda">', f'<p class="mo-ob-uda-tit">{titoli}</p>']
        r.append('<p class="mo-ob-et">Competenza</p>')
        if v.get("competenza"):
            r.append(f'<p class="mo-ob-testo"><span class="mo-ob-cod">{esc(v["competenza"])}</span>'
                     f'{esc(competenza_breve(v.get("competenzaTitolo")))}</p>')
            if v.get("competenzaIntermedia"):
                r.append(f'<p class="mo-ob-nota">Traguardo dell\'anno: {esc(v["competenzaIntermedia"])}</p>')
        elif v.get("ripiegoEuropea"):
            r.append(f'<p class="mo-ob-testo">{esc(v["ripiegoEuropea"])} '
                     f'<span class="mo-ob-nota">(competenza chiave europea)</span></p>')
        if v.get("abilita"):
            r.append('<p class="mo-ob-et">Abilità</p><ul class="mo-ob-lista">'
                     + "".join(f"<li>{esc(a)}</li>" for a in v["abilita"]) + "</ul>")
        elif not v.get("competenza"):
            # UDA senza competenza di indirizzo: le attività della UDA dicono che cosa si impara a fare.
            mod = moduli.get((v["anno"], v["n"])) or {}
            att = [c.get("attivita", "") for c in mod.get("contenuti", []) if c.get("attivita")]
            if att:
                r.append('<p class="mo-ob-et">Abilità (dalle attività della UDA)</p><ul class="mo-ob-lista">'
                         + "".join(f"<li>{esc(a)}</li>" for a in att) + "</ul>")
        if v.get("conoscenze"):
            r.append('<p class="mo-ob-et">Conoscenze</p><ul class="mo-ob-lista">'
                     + "".join(f"<li>{esc(c)}</li>" for c in v["conoscenze"]) + "</ul>")
        elif v.get("competenza") and v.get("ripiegoEuropea"):
            r.append('<p class="mo-ob-et">Conoscenze</p>'
                     f'<p class="mo-ob-nota">Per questa competenza il curricolo non assegna conoscenze a '
                     f'Metodologie Operative: riferimento alla competenza chiave europea «{esc(v["ripiegoEuropea"])}».</p>')
        r.append("</div>")
        parti.append("".join(r))

    return (
        f"{INIZIO}\n"
        '<details class="mo-obiettivi" id="mo-obiettivi">'
        '<summary class="mo-ob-tit">Obiettivi di apprendimento '
        '<span class="mo-ob-sub">competenza, abilità e conoscenze</span></summary>'
        f'<div class="mo-ob-corpo">{"".join(parti)}</div></details>\n'
        f"{STILE}\n{FINE}"
    )


def inserisci(testo: str, nuovo: str) -> str:
    testo = BLOCCO_RE.sub("", testo, count=1) if INIZIO.split(" ·")[0] in testo else testo
    if QUI in testo:
        return testo.replace(QUI, QUI + "\n" + nuovo, 1)
    # Dopo l'apertura di <main>, o dopo la testata, o dopo la barra «← Materiali del …», o in testa.
    for modello in (r"<main\b[^>]*>", r"</header>", r'<div class="barra[^"]*">(?:(?!<div).)*?</div>', r"<body\b[^>]*>"):
        m = re.search(modello, testo, re.I | re.S)
        if m:
            return testo[: m.end()] + "\n" + nuovo + "\n" + testo[m.end():]
    raise ValueError("nessun punto di inserimento")


def main(controlla: bool | None = None) -> int:
    if controlla is None:
        controlla = "--check" in sys.argv
    curricolo = json.loads((ROOT / "materiali-curricolo.json").read_text(encoding="utf-8"))["materiali"]
    moduli = moduli_per_anno()
    da_scrivere, saltate, invariate = [], [], 0
    for percorso, voci in curricolo.items():
        pagina = percorso.split("#")[0].split("?")[0]
        if not pagina.endswith(".html"):
            continue
        motivo = esclusa(pagina)
        if motivo:
            saltate.append((pagina, motivo))
            continue
        file = ROOT / pagina
        vecchio = file.read_text(encoding="utf-8")
        nuovo = inserisci(vecchio, blocco(voci, moduli))
        if nuovo == vecchio:
            invariate += 1
        else:
            da_scrivere.append((file, nuovo))

    if not controlla:
        for pagina, motivo in saltate:
            print(f"  saltata  {pagina}  ({motivo})")
    if controlla:
        for file, _ in da_scrivere:
            print(f"  da aggiornare  {file.relative_to(ROOT)}")
        print(f"  Obiettivi di apprendimento: {invariate} pagine allineate, {len(da_scrivere)} da aggiornare"
              + (" (python3 scripts/obiettivi.py)." if da_scrivere else "."))
        return 1 if da_scrivere else 0
    for file, nuovo in da_scrivere:
        file.write_text(nuovo, encoding="utf-8")
        print(f"  scritta  {file.relative_to(ROOT)}")
    print(f"\n  {len(da_scrivere)} pagine scritte, {invariate} già allineate, {len(saltate)} saltate.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
