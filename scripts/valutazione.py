#!/usr/bin/env python3
"""Pesi delle attività valutate e avviso «Questa attività viene valutata».

Fonte unica: `programmi-src/valutazione-pesi.json` (griglia approvata dal docente il 18/12/2026).
Per ogni attività si scrivono i sei punteggi della griglia (0–2 ciascuno); la somma dà il peso:
0–4 peso 1 (semplice), 5–8 peso 2 (intermedia), 9–12 peso 3 (complessa). Le versioni semplificate,
intermedie o per obiettivi minimi si scrivono con `comeVersioneDi` e pesano quanto la versione completa.
La competenza, se non è scritta, è quella del cappello (focus) dell'unica UDA che usa la pagina
(`materiali-curricolo.json`); `"trasversale"` vuol dire: conta solo nella media complessiva.

Lo script, lanciato da `python3 scripts/programmi.py build` (o `check`):

1. controlla il catalogo: punteggi validi, pagine esistenti, competenze C1–C10, nessun compito o
   verifica di `assets/verifiche-correzione.json` senza peso;
2. scrive `valutazione-pesi.json` nella radice del sito, letto dall'Area docente, dalla correzione
   e dalla valutazione del laboratorio;
3. scrive in ogni pagina di compito l'avviso sulla valutazione, fra i segni
   `<!-- valutazione:inizio … -->` e `<!-- valutazione:fine -->`, subito dopo il riquadro degli
   obiettivi oppure dove la pagina ha `<!-- valutazione:qui -->`.

    python3 scripts/valutazione.py          # scrive
    python3 scripts/valutazione.py --check  # controlla senza scrivere
"""
from __future__ import annotations

import html
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FONTE = ROOT / "programmi-src" / "valutazione-pesi.json"
USCITA = ROOT / "valutazione-pesi.json"
COMPETENZE = {f"C{i}" for i in range(1, 11)}
ANNI = {"primo": "Primo anno", "secondo": "Secondo anno", "terzo": "Terzo anno",
        "quarto": "Quarto anno", "quinto": "Quinto anno"}

INIZIO = "<!-- valutazione:inizio · generato da scripts/valutazione.py dal catalogo dei pesi: non modificare a mano -->"
FINE = "<!-- valutazione:fine -->"
QUI = "<!-- valutazione:qui -->"
BLOCCO_RE = re.compile(r"\n<!-- valutazione:inizio[^>]*-->.*?<!-- valutazione:fine -->", re.S)

STILE = """<style>
aside.valutazione-avviso{box-sizing:border-box;max-width:min(900px,calc(100% - 1.5rem));margin:1rem auto;padding:.8rem 1.1rem;border-radius:12px;background:#f4f7fb;border:1px solid #d5deea;border-left:6px solid #17385a;color:#1e293b;font-size:1rem;line-height:1.5;text-align:left}
aside.valutazione-avviso p{margin:.35rem 0}
aside.valutazione-avviso .valutazione-tit{margin-top:0;font-weight:700;color:#17385a;font-size:1.05rem}
aside.valutazione-avviso .valutazione-nota{font-size:.92rem;color:#475569}
@media print{aside.valutazione-avviso{break-inside:avoid}}
</style>"""


def esc(t: str) -> str:
    return html.escape(t or "", quote=False)


def carica(percorso: Path):
    return json.loads(percorso.read_text(encoding="utf-8"))


def titoli_materiali() -> dict:
    out = {}
    for sezione, voci in carica(ROOT / "materiali.json").items():
        if isinstance(voci, list):
            for v in voci:
                f = (v.get("file") or "").split("?")[0]
                if f and f not in out:
                    out[f] = v.get("titolo", "")
    return out


def peso_da_punti(punti: list, soglie: list) -> tuple[int, str]:
    somma = sum(punti)
    for s in soglie:
        if somma <= s["finoA"]:
            return s["peso"], s["nome"]
    raise ValueError(f"somma {somma} oltre l'ultima soglia")


def risolvi(errori: list) -> dict:
    """Legge e controlla il catalogo; restituisce il contenuto di valutazione-pesi.json."""
    fonte = carica(FONTE)
    criteri, soglie = fonte["criteri"], fonte["soglie"]
    curricolo = carica(ROOT / "materiali-curricolo.json")["materiali"]
    moduli = carica(ROOT / "programmi.json")["moduli"]
    per_uda = {f"uda:{k}:{m['n']}{m.get('suffisso', '')}": m for k, a in ANNI.items() for m in moduli if m["anno"] == a}
    titoli = titoli_materiali()
    nomi = {}
    for c in carica(ROOT / "programmi.json")["curricolo"]:
        nomi.setdefault(c["competenza"], re.sub(r"^Competenza in uscita n°\s*\d+:\s*", "", c["competenzaTitolo"]).strip())

    grezze = {}
    for v in fonte["attivita"]:
        if v["id"] in grezze:
            errori.append(f"attività ripetuta: {v['id']}")
        grezze[v["id"]] = v

    def competenze_di(v) -> list:
        c = v.get("competenza")
        if c is None:
            if v["id"].startswith("uda:"):
                m = per_uda.get(v["id"])
                c = ((m or {}).get("focus") or {}).get("competenza") or "trasversale"
            else:
                voci = curricolo.get(v["id"], [])
                trovate = sorted({x.get("competenza") or "trasversale" for x in voci})
                if len(trovate) != 1:
                    errori.append(f"{v['id']}: la pagina sta in UDA con competenze diverse {trovate or '—'}: scrivi \"competenza\"")
                    return []
                c = trovate[0]
        lista = c if isinstance(c, list) else [c]
        for x in lista:
            if x != "trasversale" and x not in COMPETENZE:
                errori.append(f"{v['id']}: competenza non valida «{x}»")
        return [] if lista == ["trasversale"] else lista

    out = {}
    for v in fonte["attivita"]:
        vid = v["id"]
        if v.get("tipo") not in ("compito", "verifica", "laboratorio"):
            errori.append(f"{vid}: tipo deve essere compito, verifica o laboratorio")
        if vid.startswith("uda:"):
            m = per_uda.get(vid)
            if not m:
                errori.append(f"{vid}: UDA inesistente")
                continue
            titolo = v.get("titolo") or f"Prova esperta · {m['provaEsperta']['titolo']}"
            anni = [m["anno"]]
        else:
            if not (ROOT / vid).exists():
                errori.append(f"{vid}: la pagina non esiste")
            titolo = v.get("titolo") or titoli.get(vid) or vid
            anni = v.get("anni") or sorted({x["anno"] for x in curricolo.get(vid, [])}, key=list(ANNI.values()).index)
        if v.get("tipo") == "laboratorio" and not anni:
            errori.append(f"{vid}: attività di laboratorio senza anno: scrivi \"anni\" (es. [\"Terzo anno\"])")
        base = v
        if "comeVersioneDi" in v:
            base = grezze.get(v["comeVersioneDi"])
            if not base or "punti" not in base:
                errori.append(f"{vid}: comeVersioneDi deve indicare un'attività con i punti")
                continue
        punti = base.get("punti")
        if not (isinstance(punti, list) and len(punti) == len(criteri) and all(p in (0, 1, 2) for p in punti)):
            errori.append(f"{vid}: servono {len(criteri)} punti, ciascuno 0, 1 o 2")
            continue
        peso, livello = peso_da_punti(punti, soglie)
        if "competenza" not in v and "comeVersioneDi" in v:
            comp = competenze_di(base)
        else:
            comp = competenze_di(v)
        voce = {"tipo": v["tipo"], "titolo": titolo, "peso": peso, "livello": livello, "punti": punti,
                "competenze": comp, "anni": anni}
        if "comeVersioneDi" in v:
            voce["versioneDi"] = v["comeVersioneDi"]
        for k in ("nota", "avviso"):
            if v.get(k):
                voce[k] = v[k]
        out[vid] = voce

    # Ogni compito o verifica corretto sul sito deve avere il suo peso.
    for voce in carica(ROOT / "assets" / "verifiche-correzione.json")["verifiche"]:
        if voce["pagina"] not in out:
            errori.append(f"{voce['pagina']} ({voce['chiave']}): manca nel catalogo dei pesi")
        else:
            out[voce["pagina"]].setdefault("chiavi", []).append(voce["chiave"])

    return {
        "_nota": "Generato da scripts/valutazione.py da programmi-src/valutazione-pesi.json: non modificare a mano.",
        "criteri": criteri,
        "soglie": soglie,
        "versioni": fonte.get("versioni", ""),
        "livelliCompetenza": fonte["livelliCompetenza"],
        "quadrimestri": fonte["quadrimestri"],
        "competenze": {k: nomi[k] for k in sorted(nomi, key=lambda c: int(c[1:]))},
        "attivita": out,
    }


def blocco(voce: dict) -> str:
    comp = voce["competenze"]
    if not comp:
        scopo = "serve alla <strong>valutazione finale</strong> (questa attività non rientra in una competenza di indirizzo)"
    elif len(comp) == 1:
        scopo = f"serve ad assegnare il livello della <strong>competenza {esc(comp[0])}</strong> e la valutazione finale"
    else:
        elenco = ", ".join(comp[:-1]) + " e " + comp[-1]
        scopo = f"serve ad assegnare il livello delle <strong>competenze {esc(elenco)}</strong> e la valutazione finale"
    nomi = {"semplice": "un’attività semplice", "intermedia": "di livello intermedio", "complessa": "di livello complesso"}
    righe = [
        f'<aside class="valutazione-avviso" data-peso="{voce["peso"]}" data-competenza="{esc(" ".join(comp) or "trasversale")}" '
        'aria-label="Come viene valutata questa attività">',
        '<p class="valutazione-tit">📋 Questa attività viene valutata</p>',
        "<p>Il voto di questa attività entra, insieme alle attività di laboratorio e alle verifiche, in una "
        f"<strong>media ponderata</strong>: {scopo}. Le attività più impegnative pesano di più: questa è "
        f"<strong>{nomi[voce['livello']]} (peso {voce['peso']} su 3)</strong>."
        + (" Questa versione pesa quanto quella completa." if voce.get("versioneDi") else "") + "</p>",
    ]
    if voce.get("avviso"):
        righe.append(f"<p>{voce['avviso']}</p>")
    righe.append('<p class="valutazione-nota">La media è una proposta: il voto finale lo decide il docente, '
                 "guardando tutto il tuo percorso.</p>")
    righe.append("</aside>")
    return f"{INIZIO}\n" + "".join(righe) + f"\n{STILE}\n{FINE}"


def inserisci(testo: str, nuovo: str) -> str:
    """Toglie il blocco vecchio e mette il nuovo subito dopo il punto d'aggancio (sempre lo stesso)."""
    testo = BLOCCO_RE.sub("", testo, count=1)
    if QUI in testo:
        m = re.search(re.escape(QUI), testo)
    else:
        m = re.search(r"<!-- obiettivi:fine -->", testo)
        for modello in (r"<main\b[^>]*>", r"</header>", r'<div class="barra[^"]*">(?:(?!<div).)*?</div>', r"<body\b[^>]*>"):
            if m:
                break
            m = re.search(modello, testo, re.I | re.S)
    if not m:
        raise ValueError("nessun punto di inserimento")
    return testo[: m.end()] + "\n" + nuovo + testo[m.end():]


def main(controlla: bool | None = None) -> int:
    if controlla is None:
        controlla = "--check" in sys.argv
    errori: list = []
    dati = risolvi(errori)
    if errori:
        print("  Catalogo dei pesi: errori")
        for e in errori:
            print("   -", e)
        return 1
    testo = json.dumps(dati, ensure_ascii=False, indent=1) + "\n"
    da_scrivere = []
    if not USCITA.exists() or USCITA.read_text(encoding="utf-8") != testo:
        da_scrivere.append((USCITA, testo))
    invariate = 0
    for vid, voce in dati["attivita"].items():
        if voce["tipo"] != "compito" or not vid.endswith(".html"):
            continue
        file = ROOT / vid
        vecchio = file.read_text(encoding="utf-8")
        nuovo = inserisci(vecchio, blocco(voce))
        if nuovo == vecchio:
            invariate += 1
        else:
            da_scrivere.append((file, nuovo))
    if controlla:
        for file, _ in da_scrivere:
            print(f"  da aggiornare  {file.relative_to(ROOT)}")
        print(f"  Avvisi sulla valutazione: {invariate} pagine allineate, {len(da_scrivere)} file da aggiornare"
              + (" (python3 scripts/valutazione.py)." if da_scrivere else "."))
        return 1 if da_scrivere else 0
    for file, nuovo in da_scrivere:
        file.write_text(nuovo, encoding="utf-8")
        print(f"  scritto  {file.relative_to(ROOT)}")
    print(f"\n  {len(da_scrivere)} file scritti, {invariate} pagine già allineate.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
