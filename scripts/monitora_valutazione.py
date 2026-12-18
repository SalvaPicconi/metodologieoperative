#!/usr/bin/env python3
"""Monitoraggio della valutazione ponderata: controlla, registra, propone correzioni del sistema.

Procedura e significato in monitoraggio/LEGGIMI.md. Lo usano Claude e, più avanti, l'IA locale.

    python3 scripts/monitora_valutazione.py catalogo                  # controlli su pesi e obiettivi (nessun dato)
    python3 scripts/monitora_valutazione.py controlla ESTRAZIONE.json [--chi claude] [--registra]
    python3 scripts/monitora_valutazione.py riepilogo                 # criticità aperte, proposte, fase delle pagine
    python3 scripts/monitora_valutazione.py decidi ID esito "motivo" [--chi docente]
        esito: risolta | accettata | respinta | falso-allarme

ESTRAZIONE.json è il risultato di monitoraggio/estrai.sql (l'oggetto «estrazione», anche dentro una lista).
Nel registro non entrano mai nomi, codici degli alunni o testi delle risposte.
"""
from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import json
import os
import sys
from collections import Counter, defaultdict
from pathlib import Path

RADICE = Path(__file__).resolve().parent.parent
CARTELLA = RADICE / "monitoraggio"
REGOLE = CARTELLA / "regole.json"
# Il registro si può spostare (test): MONITORAGGIO_REGISTRO=/percorso/registro.jsonl
REGISTRO = Path(os.environ.get("MONITORAGGIO_REGISTRO") or CARTELLA / "registro.jsonl")
ESITI = {"risolta", "accettata", "respinta", "falso-allarme"}


def carica(p: Path):
    return json.loads(p.read_text(encoding="utf-8"))


def oggi() -> str:
    return dt.date.today().isoformat()


def regole() -> dict:
    dati = carica(REGOLE)
    dati["per_id"] = {r["id"]: r for r in dati["regole"] if r.get("attiva", True)}
    return dati


def leggi_registro() -> list[dict]:
    if not REGISTRO.exists():
        return []
    righe = []
    for n, riga in enumerate(REGISTRO.read_text(encoding="utf-8").splitlines(), 1):
        if riga.strip():
            try:
                righe.append(json.loads(riga))
            except json.JSONDecodeError as e:
                sys.exit(f"registro.jsonl, riga {n}: non è JSON ({e})")
    return righe


def scrivi_registro(voce: dict) -> None:
    with REGISTRO.open("a", encoding="utf-8") as f:
        f.write(json.dumps(voce, ensure_ascii=False, sort_keys=False) + "\n")


def impronta_catalogo() -> str:
    return hashlib.sha256((RADICE / "valutazione-pesi.json").read_bytes()).hexdigest()[:12]


def pagina(p: str) -> str:
    """Percorso dalla radice, senza prefissi: come le chiavi del catalogo."""
    p = (p or "").split("?")[0].lstrip("/")
    for pref in ("metodologieoperative/",):
        if p.startswith(pref):
            p = p[len(pref):]
    return p


# ---------------------------------------------------------------- catalogo (P1–P3)

def competenze_uda() -> dict[str, set[str]]:
    """Per ogni pagina, le competenze delle UDA che la usano (cappello e agganci delle attività)."""
    per_pagina: dict[str, set[str]] = defaultdict(set)
    for f in sorted((RADICE / "programmi-src").glob("moduli-*.json")):
        for m in carica(f).get("moduli", []):
            comp = {a.get("competenza") for c in m.get("contenuti", []) for a in c.get("agganci", [])}
            comp.add((m.get("focus") or {}).get("competenza"))
            comp.discard(None)
            for mat in m.get("materiali", []):
                per_pagina[mat.get("file", "")] |= comp
    return per_pagina


def controlla_catalogo(attive: dict) -> list[dict]:
    pesi = carica(RADICE / "valutazione-pesi.json")
    soglie = pesi["soglie"]
    att = pesi["attivita"]
    uda = competenze_uda()
    esiti = []

    def peso_da_punti(punti):
        tot = sum(punti)
        return next(s["peso"] for s in soglie if tot <= s["finoA"])

    for chiave, a in att.items():
        if "P3" in attive and a.get("punti") and a.get("peso") != peso_da_punti(a["punti"]):
            esiti.append(esito("P3", chiave, f"peso {a.get('peso')} ma i criteri danno {peso_da_punti(a['punti'])}"))
        madre = a.get("versioneDi")
        if "P3" in attive and madre and madre in att and att[madre].get("peso") != a.get("peso"):
            esiti.append(esito("P3", chiave, f"la versione pesa {a.get('peso')}, la completa {att[madre].get('peso')}"))
        comp = [c for c in a.get("competenze", []) if c != "trasversale"]
        if "P2" in attive and not chiave.startswith("uda:") and comp and chiave in uda and uda[chiave]:
            fuori = [c for c in comp if c not in uda[chiave]]
            if fuori:
                esiti.append(esito("P2", chiave, f"competenza {', '.join(fuori)} non fra quelle delle UDA della pagina "
                                                  f"({', '.join(sorted(uda[chiave]))})"))
    return esiti


# ---------------------------------------------------------------- dati (P1, P4, C*, V*, L1, R1)

def esito(regola: str, oggetto: str, dettaglio: str, valore=None) -> dict:
    e = {"regola": regola, "oggetto": oggetto, "dettaglio": dettaglio}
    if valore is not None:
        e["valore"] = valore
    return e


def quota(a, b) -> float:
    return round(a / b, 2) if b else 0.0


def controlla_dati(estr: dict, attive: dict) -> list[dict]:
    att = carica(RADICE / "valutazione-pesi.json")["attivita"]
    esiti = []
    oggi_d = dt.date.today()
    for g in estr.get("aggregati", []):
        p = pagina(g["pagina"])
        ogg = f"{p} · {g['autore']}"
        num = lambda k: int(g.get(k) or 0)
        if "P1" in attive and p not in att:
            esiti.append(esito("P1", p, f"{num('n')} correzioni, pagina assente dal catalogo dei pesi"))
        if "P4" in attive and p in att:
            ammesse = set(att[p].get("competenze", []))
            fuori = [c for c in g.get("competenze", []) if c not in ammesse]
            if fuori:
                esiti.append(esito("P4", ogg, f"competenze {', '.join(fuori)} nelle correzioni, catalogo {', '.join(sorted(ammesse)) or '—'}"))
        r = attive
        if "C1" in r and quota(num("lunghe_senza_commento"), num("risposte")) >= r["C1"]["soglia"]:
            esiti.append(esito("C1", ogg, f"{num('lunghe_senza_commento')} risposte lunghe senza commento su {num('risposte')}",
                               quota(num("lunghe_senza_commento"), num("risposte"))))
        if "C2" in r and num("commenti_senza_risposta") > 0:
            esiti.append(esito("C2", ogg, f"{num('commenti_senza_risposta')} commenti senza risposta corrispondente",
                               num("commenti_senza_risposta")))
        if "C3" in r and quota(num("commenti_ripetuti"), num("commenti")) >= r["C3"]["soglia"]:
            esiti.append(esito("C3", ogg, f"{num('commenti_ripetuti')} commenti identici su {num('commenti')}",
                               quota(num("commenti_ripetuti"), num("commenti"))))
        if "C4" in r and quota(num("commenti_brevi"), num("commenti")) >= r["C4"]["soglia"]:
            esiti.append(esito("C4", ogg, f"{num('commenti_brevi')} commenti brevi su {num('commenti')}",
                               quota(num("commenti_brevi"), num("commenti"))))
        if "C5" in r and g["autore"] == "qwen-locale" and g.get("prima"):
            giorni = (oggi_d - dt.date.fromisoformat(g["prima"])).days
            if giorni > r["C5"]["giorni"]:
                esiti.append(esito("C5", ogg, f"{num('n')} correzioni dell'IA locale non riviste, la più vecchia da {giorni} giorni", num("n")))
    for s in estr.get("segnalate", []):
        ogg = f"{pagina(s['pagina'])} · {s['autore']} · {s['id']}"
        v = numero(s.get("voto"))
        if "V1" in attive and s.get("voto") not in (None, "") and (v is None or not 1 <= v <= 10):
            esiti.append(esito("V1", ogg, f"voto «{s.get('voto')}»"))
        g10 = numero(s.get("griglia10"))
        if "V2" in attive and v is not None and g10 is not None and abs(v - g10) >= 1 and not s.get("motivato"):
            esiti.append(esito("V2", ogg, f"voto {v} · griglia {g10}"))
        vp = numero(s.get("voto_proposto"))
        if "V3" in attive and v is not None and vp is not None and abs(v - vp) >= 1 and not s.get("motivato"):
            esiti.append(esito("V3", ogg, f"voto {v} · proposta automatica {vp}"))
        if "V4" in attive and s.get("fase") == "FINALE" and (s.get("voto") in (None, "") or not s.get("competenza")):
            esiti.append(esito("V4", ogg, "manca " + " e ".join(x for x, ok in (("voto", s.get("voto")), ("competenza", s.get("competenza"))) if not ok)))
    for l in estr.get("laboratorio", []):
        if "L1" in attive and int(l.get("scarto_rubrica") or 0) > 0:
            esiti.append(esito("L1", l["attivita"], f"{l['scarto_rubrica']} voti su {l['n']} lontani dalla rubrica",
                               quota(int(l["scarto_rubrica"]), int(l["n"]))))
    for g in estr.get("registro", []):
        if "R1" in attive and int(g.get("scarto_senza_nota") or 0) > 0:
            esiti.append(esito("R1", f"{g['classe']} · {g['quadrimestre']}° quadrimestre",
                               f"{g['scarto_senza_nota']} voti confermati lontani dalla media, senza nota"))
    return esiti


def numero(x):
    if x is None:
        return None
    try:
        return float(str(x).replace(",", "."))
    except ValueError:
        return None


# ---------------------------------------------------------------- auto-correzione

def chiave(e: dict) -> str:
    return f"{e['regola']}|{e['oggetto']}"


def decisioni(registro: list[dict]) -> dict[str, dict]:
    """Ultima decisione per criticità o proposta (per chiave o per id di proposta)."""
    ult = {}
    for v in registro:
        if v.get("tipo") == "decisione":
            ult[v["riferimento"]] = v
    return ult


def proposte(registro: list[dict], nuovi: list[dict], cfg: dict) -> list[dict]:
    """Criticità ripetute → proposta di correzione del sistema; falsi allarmi ripetuti → taratura della regola."""
    auto = cfg["autoCorrezione"]
    dec = decisioni(registro)
    controlli = [v for v in registro if v.get("tipo") == "controllo"]
    viste: dict[str, set] = defaultdict(set)
    for i, v in enumerate(controlli):
        for e in v.get("esiti", []):
            viste[chiave(e)].add(i)
    for e in nuovi:
        viste[chiave(e)].add(len(controlli))
    gia = {v["id"] for v in registro if v.get("tipo") == "proposta"}
    out = []
    for k, volte in viste.items():
        if len(volte) < auto["ripetizioniPerProposta"]:
            continue
        pid = "PR-" + hashlib.sha1(k.encode()).hexdigest()[:6]
        stato = dec.get(pid, {}).get("esito") or dec.get(k, {}).get("esito")
        if pid in gia or stato in ESITI:
            continue
        reg, ogg = k.split("|", 1)
        r = cfg["per_id"].get(reg, {})
        out.append({"id": pid, "regola": reg, "oggetto": ogg, "volte": len(volte),
                    "proposta": r.get("rimedio", ""), "motivo": f"«{r.get('titolo', reg)}» vista in {len(volte)} controlli"})
    falsi = Counter(v["riferimento"].split("|", 1)[0] for v in dec.values() if v.get("esito") == "falso-allarme"
                    and "|" in v["riferimento"])
    for reg, n in falsi.items():
        if n >= auto["falsiAllarmiPerTaratura"]:
            pid = "PR-T" + reg
            if pid in gia or pid in dec:
                continue
            out.append({"id": pid, "regola": reg, "oggetto": "regola", "volte": n,
                        "proposta": "Tarare la regola: alzare la soglia, restringere i campi contati o spegnerla, scrivendolo in «storia».",
                        "motivo": f"{n} falsi allarmi registrati"})
    return out


def fasi(registro: list[dict], cfg: dict) -> dict[str, str]:
    """avvio: si controlla ogni correzione · regime: dopo N controlli consecutivi senza criticità sulla pagina."""
    n = cfg["autoCorrezione"]["controlliPuliti"]
    storia: dict[str, list[bool]] = defaultdict(list)
    for v in registro:
        if v.get("tipo") != "controllo":
            continue
        con = {e["oggetto"].split(" · ")[0] for e in v.get("esiti", [])}
        for p in v.get("pagine", []):
            storia[p].append(p in con)
    return {p: ("regime" if len(s) >= n and not any(s[-n:]) else "avvio") for p, s in storia.items()}


# ---------------------------------------------------------------- uscite

def testo(esiti: list[dict], prop: list[dict], cfg: dict, intestazione: str) -> str:
    righe = [f"# {intestazione}", ""]
    if not esiti:
        righe.append("Nessuna criticità.")
    per_reg = defaultdict(list)
    for e in esiti:
        per_reg[e["regola"]].append(e)
    for reg in sorted(per_reg, key=lambda x: ({"alta": 0, "media": 1, "bassa": 2}.get(cfg["per_id"][x]["gravita"], 3), x)):
        r = cfg["per_id"][reg]
        righe.append(f"## {reg} · {r['titolo']} ({r['gravita']}) · {len(per_reg[reg])}")
        righe.append(f"Rimedio: {r['rimedio']}")
        if r.get("affidabilita"):
            righe.append(f"Affidabilità: {r['affidabilita']}")
        righe += [f"- {e['oggetto']}: {e['dettaglio']}" for e in per_reg[reg]]
        righe.append("")
    if prop:
        righe.append("## Proposte di correzione del sistema (decide il docente)")
        righe += [f"- {p['id']} · {p['regola']} · {p['oggetto']}: {p['proposta']} ({p['motivo']})" for p in prop]
    return "\n".join(righe)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("catalogo")
    c = sub.add_parser("controlla")
    c.add_argument("estrazione")
    c.add_argument("--chi", default="claude")
    c.add_argument("--registra", action="store_true")
    c.add_argument("--nota", default="")
    sub.add_parser("riepilogo")
    d = sub.add_parser("decidi")
    d.add_argument("riferimento", help="id di proposta (PR-…) o criticità «REGOLA|oggetto»")
    d.add_argument("esito", choices=sorted(ESITI))
    d.add_argument("motivo")
    d.add_argument("--chi", default="docente")
    a = ap.parse_args()
    cfg = regole()
    attive = cfg["per_id"]
    reg = leggi_registro()

    if a.cmd == "catalogo":
        es = controlla_catalogo(attive)
        print(testo(es, [], cfg, f"Catalogo dei pesi · {oggi()}"))
        sys.exit(1 if any(attive[e["regola"]]["gravita"] == "alta" for e in es) else 0)

    if a.cmd == "controlla":
        estr = carica(Path(a.estrazione))
        if isinstance(estr, list):
            estr = estr[0]
        estr = estr.get("estrazione", estr)
        if isinstance(estr, str):
            estr = json.loads(estr)
        es = controlla_catalogo(attive) + controlla_dati(estr, attive)
        prop = proposte(reg, es, cfg)
        print(testo(es, prop, cfg, f"Controllo della valutazione · {oggi()} · dati del {estr.get('estratto_il', '?')}"))
        if a.registra:
            pagine = sorted({pagina(g["pagina"]) for g in estr.get("aggregati", [])})
            scrivi_registro({"tipo": "controllo", "data": oggi(), "chi": a.chi, "dati": estr.get("estratto_il"),
                             "dal": estr.get("dal"), "catalogo": impronta_catalogo(), "regole": cfg["versione"],
                             "pagine": pagine, "correzioni": sum(int(g.get("n") or 0) for g in estr.get("aggregati", [])),
                             "esiti": es, "nota": a.nota})
            for p in prop:
                scrivi_registro({"tipo": "proposta", "data": oggi(), "chi": a.chi, **p})
            print(f"\nRegistrato in {REGISTRO.name}: {len(es)} criticità, {len(prop)} proposte.")
        return

    if a.cmd == "decidi":
        scrivi_registro({"tipo": "decisione", "data": oggi(), "chi": a.chi, "riferimento": a.riferimento,
                         "esito": a.esito, "motivo": a.motivo})
        print(f"Decisione registrata: {a.riferimento} → {a.esito}")
        return

    if a.cmd == "riepilogo":
        dec = decisioni(reg)
        controlli = [v for v in reg if v.get("tipo") == "controllo"]
        print(f"# Riepilogo del monitoraggio · {len(controlli)} controlli")
        if controlli:
            ult = controlli[-1]
            aperte = [e for e in ult["esiti"] if dec.get(chiave(e), {}).get("esito") not in ESITI]
            print(f"\nUltimo controllo: {ult['data']} ({ult['chi']}), {ult['correzioni']} correzioni, {len(aperte)} criticità aperte.")
            for e in aperte:
                print(f"- {e['regola']} · {e['oggetto']}: {e['dettaglio']}")
        pend = [v for v in reg if v.get("tipo") == "proposta" and dec.get(v["id"], {}).get("esito") not in ESITI]
        print(f"\nProposte in attesa di decisione: {len(pend)}")
        for p in pend:
            print(f"- {p['id']} · {p['regola']} · {p['oggetto']}: {p['proposta']}")
        fs = fasi(reg, cfg)
        if fs:
            print("\nFase delle pagine (avvio = ogni correzione si controlla; regime = a campione):")
            for p, f in sorted(fs.items()):
                print(f"- {p}: {f}")


if __name__ == "__main__":
    main()
