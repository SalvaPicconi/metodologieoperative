#!/usr/bin/env python3
"""Monitoraggio dei PESI delle attività valutate: osserva, registra, propone, applica.

Procedura in monitoraggio/LEGGIMI.md. Lo usano Claude e, più avanti, l'IA locale.

    python3 scripts/monitora_valutazione.py catalogo
        coerenza del catalogo (punti validi, versioni agganciate a una completa)
    python3 scripts/monitora_valutazione.py osserva ATTIVITA 2,1,2,1,0,1 "motivo" [--chi claude]
        dopo un giro di correzioni: i sei criteri come li ha visti chi ha corretto il lavoro reale
    python3 scripts/monitora_valutazione.py controlla [ESTRAZIONE.json] [--chi claude] [--registra]
        catalogo + osservazioni + (se c'è) l'impegno reale da monitoraggio/estrai.sql; propone correzioni
    python3 scripts/monitora_valutazione.py decidi ID esito "motivo" [--chi docente]
        esito: accettata | respinta | falso-allarme | risolta
    python3 scripts/monitora_valutazione.py applica PR-…
        porta nel catalogo una proposta ACCETTATA dal docente e rigenera pesi e avvisi
    python3 scripts/monitora_valutazione.py riepilogo

ATTIVITA è la chiave del catalogo (percorso della pagina, o uda:<anno>:<n> per il laboratorio).
Nel registro non entrano mai nomi, codici degli alunni o testi delle risposte.
"""
from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import json
import os
import statistics
import subprocess
import sys
from collections import Counter, defaultdict
from pathlib import Path

RADICE = Path(__file__).resolve().parent.parent
CARTELLA = RADICE / "monitoraggio"
REGOLE = CARTELLA / "regole.json"
# Registro e catalogo si possono spostare per le prove (MONITORAGGIO_REGISTRO, MONITORAGGIO_CATALOGO).
REGISTRO = Path(os.environ.get("MONITORAGGIO_REGISTRO") or CARTELLA / "registro.jsonl")
CATALOGO = Path(os.environ.get("MONITORAGGIO_CATALOGO") or RADICE / "programmi-src" / "valutazione-pesi.json")
ESITI = {"risolta", "accettata", "respinta", "falso-allarme"}


def carica(p: Path):
    return json.loads(p.read_text(encoding="utf-8"))


def oggi() -> str:
    return dt.date.today().isoformat()


def ora() -> str:
    return dt.datetime.now().strftime("%Y-%m-%dT%H:%M:%S.%f")


def regole() -> dict:
    dati = carica(REGOLE)
    dati["per_id"] = {r["id"]: r for r in dati["regole"] if r.get("attiva", True)}
    return dati


def leggi_registro() -> list[dict]:
    if not REGISTRO.exists():
        return []
    out = []
    for n, riga in enumerate(REGISTRO.read_text(encoding="utf-8").splitlines(), 1):
        if riga.strip():
            try:
                out.append(json.loads(riga))
            except json.JSONDecodeError as e:
                sys.exit(f"registro, riga {n}: non è JSON ({e})")
    return out


def scrivi_registro(voce: dict) -> None:
    with REGISTRO.open("a", encoding="utf-8") as f:
        f.write(json.dumps(voce, ensure_ascii=False) + "\n")


def esito(regola: str, oggetto: str, dettaglio: str) -> dict:
    return {"regola": regola, "oggetto": oggetto, "dettaglio": dettaglio}


def pagina(p: str) -> str:
    p = (p or "").split("?")[0].lstrip("/")
    return p[len("metodologieoperative/"):] if p.startswith("metodologieoperative/") else p


# ---------------------------------------------------------------- catalogo

class Catalogo:
    """Il catalogo sorgente (programmi-src/valutazione-pesi.json): criteri, soglie, attività con i loro punti."""

    def __init__(self, path: Path | None = None):
        self.path = path or CATALOGO
        self.dati = carica(self.path)
        self.soglie = self.dati["soglie"]
        self.criteri = [c["titolo"] for c in self.dati["criteri"]]
        self.voci = {a["id"]: a for a in self.dati["attivita"]}

    def madre(self, chiave: str) -> str:
        return self.voci.get(chiave, {}).get("comeVersioneDi", chiave)

    def punti(self, chiave: str):
        return self.voci.get(self.madre(chiave), {}).get("punti")

    def peso(self, punti) -> int:
        tot = sum(punti)
        return next(s["peso"] for s in self.soglie if tot <= s["finoA"])

    def impronta(self) -> str:
        return hashlib.sha256(self.path.read_bytes()).hexdigest()[:12]


def controlla_catalogo(cat: Catalogo, attive: dict) -> list[dict]:
    esiti = []
    if "P3" not in attive:
        return esiti
    for chiave, a in cat.voci.items():
        p = a.get("punti")
        if p is not None and (len(p) != len(cat.criteri) or any(x not in (0, 1, 2) for x in p)):
            esiti.append(esito("P3", chiave, f"punti {p}: servono {len(cat.criteri)} valori da 0 a 2"))
        m = a.get("comeVersioneDi")
        if m and cat.voci.get(m, {}).get("punti") is None:
            esiti.append(esito("P3", chiave, f"è versione di {m}, che non ha punti nel catalogo"))
        if p is None and not m:
            esiti.append(esito("P3", chiave, "né punti né versione di un'altra attività"))
    return esiti


# ---------------------------------------------------------------- osservazioni (W1, W2)

def decisioni(registro: list[dict]) -> dict[str, dict]:
    ult = {}
    for v in registro:
        if v.get("tipo") == "decisione":
            ult[v["riferimento"]] = v
    return ult


def osservazioni(registro: list[dict]) -> dict[str, list[dict]]:
    """Osservazioni per attività, solo quelle successive all'ultima modifica applicata al catalogo."""
    dopo = {v["attivita"]: v["data_ora"] for v in registro if v.get("tipo") == "applicata"}
    per = defaultdict(list)
    for v in registro:
        if v.get("tipo") == "osservazione" and v.get("data_ora", "") > dopo.get(v["attivita"], ""):
            per[v["attivita"]].append(v)
    return per


def controlla_osservazioni(cat: Catalogo, registro: list[dict], attive: dict, cfg: dict):
    esiti, prop = [], []
    n_min = cfg["autoCorrezione"]["osservazioniPerProposta"]
    dec = decisioni(registro)
    gia = {v["id"] for v in registro if v.get("tipo") == "proposta"}
    for att, oss in osservazioni(registro).items():
        cat_p = cat.punti(att)
        if cat_p is None:
            continue
        ult = oss[-1]
        if "W1" in attive and cat.peso(ult["punti"]) != cat.peso(cat_p):
            esiti.append(esito("W1", att, f"osservato peso {cat.peso(ult['punti'])} ({ult['chi']}, {ult['data']}), "
                                         f"catalogo {cat.peso(cat_p)}: {ult.get('motivo', '')}"))
        if "W2" not in attive or len(oss) < n_min:
            continue
        nuovi, motivi = list(cat_p), []
        for i, nome in enumerate(cat.criteri):
            valori = [o["punti"][i] for o in oss]
            sopra = [v for v in valori if v > cat_p[i]]
            sotto = [v for v in valori if v < cat_p[i]]
            verso = sopra if len(sopra) >= n_min else sotto if len(sotto) >= n_min else None
            if verso:
                nuovi[i] = Counter(verso).most_common(1)[0][0]
                motivi.append(f"«{nome}» {cat_p[i]}→{nuovi[i]} ({len(verso)} osservazioni su {len(valori)})")
        if nuovi == cat_p:
            continue
        esiti.append(esito("W2", att, "; ".join(motivi)))
        pid = "PR-" + hashlib.sha1(f"{att}|{nuovi}".encode()).hexdigest()[:6]
        if pid not in gia and dec.get(pid, {}).get("esito") not in ESITI:
            prop.append({"id": pid, "regola": "W2", "attivita": att, "punti_attuali": cat_p, "punti_proposti": nuovi,
                         "peso_attuale": cat.peso(cat_p), "peso_proposto": cat.peso(nuovi), "motivo": "; ".join(motivi)})
    return esiti, prop


# ---------------------------------------------------------------- impegno reale (W3)

def controlla_impegno(cat: Catalogo, estr, attive: dict) -> list[dict]:
    if "W3" not in attive or not estr:
        return []
    righe = []
    for r in estr.get("pagine", []):
        p = pagina(r["pagina"])
        if cat.punti(p) is not None and int(r.get("elaborati") or 0) >= 3:
            righe.append((p, cat.peso(cat.punti(p)), float(r.get("caratteri_medi") or 0)))
    per_peso = defaultdict(list)
    for _, peso, car in righe:
        per_peso[peso].append(car)
    # Confronto dentro la stessa fascia (fra fasce diverse non regge: il peso 3 è spesso un prodotto di laboratorio
    # con poco testo). Si segnala solo nel verso in cui il peso potrebbe cambiare: più del doppio della mediana
    # della propria fascia (peso più alto, se non è già 3) o meno della metà (peso più basso, se non è già 1).
    mediana = {k: statistics.median(v) for k, v in per_peso.items() if len(v) >= 3}
    esiti = []
    for p, peso, car in righe:
        med = mediana.get(peso)
        if not med:
            continue
        if peso < 3 and car > 2 * med:
            esiti.append(esito("W3", p, f"peso {peso}: in media {car:.0f} caratteri per elaborato, più del doppio delle "
                                        f"altre attività di peso {peso} (mediana {med:.0f}). Forse merita un peso più alto."))
        elif peso > 1 and car < med / 2:
            esiti.append(esito("W3", p, f"peso {peso}: in media {car:.0f} caratteri per elaborato, meno della metà delle "
                                        f"altre attività di peso {peso} (mediana {med:.0f}). Forse merita un peso più basso."))
    return esiti


def proposte_taratura(registro: list[dict], cfg: dict) -> list[dict]:
    """Falsi allarmi ripetuti su una regola → proposta di tararla: il controllo corregge anche se stesso."""
    dec = decisioni(registro)
    gia = {v["id"] for v in registro if v.get("tipo") == "proposta"}
    falsi = Counter(k.split("|", 1)[0] for k, v in dec.items() if v.get("esito") == "falso-allarme" and "|" in k)
    out = []
    for reg, n in falsi.items():
        pid = "PR-T" + reg
        if n >= cfg["autoCorrezione"]["falsiAllarmiPerTaratura"] and pid not in gia and pid not in dec:
            out.append({"id": pid, "regola": reg, "attivita": "regola",
                        "motivo": f"{n} falsi allarmi: alzare la soglia, cambiare il dato usato o spegnere la regola (in «storia»)"})
    return out


# ---------------------------------------------------------------- uscite

def testo(esiti, prop, cfg, titolo) -> str:
    out = [f"# {titolo}", ""]
    if not esiti:
        out.append("Nessuna segnalazione sui pesi.")
    per = defaultdict(list)
    for e in esiti:
        per[e["regola"]].append(e)
    ordine = {"alta": 0, "media": 1, "bassa": 2}
    for reg in sorted(per, key=lambda r: (ordine.get(cfg["per_id"][r]["gravita"], 3), r)):
        r = cfg["per_id"][reg]
        out.append(f"## {reg} · {r['titolo']} ({r['gravita']}) · {len(per[reg])}")
        out.append(f"Rimedio: {r['rimedio']}")
        if r.get("affidabilita"):
            out.append(f"Affidabilità: {r['affidabilita']}")
        out += [f"- {e['oggetto']}: {e['dettaglio']}" for e in per[reg]]
        out.append("")
    if prop:
        out.append("## Proposte (decide il docente)")
        for p in prop:
            if "punti_proposti" in p:
                out.append(f"- {p['id']} · {p['attivita']}: punti {p['punti_attuali']} → {p['punti_proposti']}, "
                           f"peso {p['peso_attuale']} → {p['peso_proposto']}. {p['motivo']}")
            else:
                out.append(f"- {p['id']} · regola {p['regola']}: {p['motivo']}")
    return "\n".join(out)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("catalogo")
    o = sub.add_parser("osserva")
    o.add_argument("attivita")
    o.add_argument("punti", help="sei valori da 0 a 2, separati da virgole, nell'ordine dei criteri")
    o.add_argument("motivo")
    o.add_argument("--chi", default="claude")
    o.add_argument("--elaborati", type=int, default=None, help="quanti elaborati ha visto chi osserva")
    c = sub.add_parser("controlla")
    c.add_argument("estrazione", nargs="?")
    c.add_argument("--chi", default="claude")
    c.add_argument("--registra", action="store_true")
    c.add_argument("--nota", default="")
    d = sub.add_parser("decidi")
    d.add_argument("riferimento")
    d.add_argument("esito", choices=sorted(ESITI))
    d.add_argument("motivo")
    d.add_argument("--chi", default="docente")
    ap_ = sub.add_parser("applica")
    ap_.add_argument("proposta")
    ap_.add_argument("--senza-build", action="store_true")
    sub.add_parser("riepilogo")
    a = ap.parse_args()

    cfg = regole()
    attive = cfg["per_id"]
    reg = leggi_registro()
    cat = Catalogo()

    if a.cmd == "catalogo":
        es = controlla_catalogo(cat, attive)
        print(testo(es, [], cfg, f"Catalogo dei pesi · {oggi()}"))
        sys.exit(1 if es else 0)

    if a.cmd == "osserva":
        try:
            punti = [int(x) for x in a.punti.replace(" ", "").split(",")]
        except ValueError:
            sys.exit("punti: sei numeri interi da 0 a 2, per esempio 2,1,2,1,0,1")
        if len(punti) != len(cat.criteri) or any(x not in (0, 1, 2) for x in punti):
            sys.exit(f"punti: servono {len(cat.criteri)} valori da 0 a 2 ({', '.join(cat.criteri)})")
        att = cat.madre(a.attivita)
        if cat.punti(att) is None:
            sys.exit(f"{a.attivita}: non è nel catalogo dei pesi (regola P1)")
        cp = cat.punti(att)
        voce = {"tipo": "osservazione", "data": oggi(), "data_ora": ora(), "chi": a.chi, "attivita": att,
                "punti": punti, "peso": cat.peso(punti), "punti_catalogo": cp, "peso_catalogo": cat.peso(cp),
                "motivo": a.motivo}
        if a.elaborati is not None:
            voce["elaborati"] = a.elaborati
        scrivi_registro(voce)
        diff = [f"{cat.criteri[i]} {cp[i]}→{punti[i]}" for i in range(len(punti)) if punti[i] != cp[i]]
        print(f"Osservazione registrata: {att} · peso osservato {cat.peso(punti)}, catalogo {cat.peso(cp)}"
              + (f" · differenze: {'; '.join(diff)}" if diff else " · uguale al catalogo"))
        return

    if a.cmd == "controlla":
        estr = None
        if a.estrazione:
            estr = carica(Path(a.estrazione))
            if isinstance(estr, list):
                estr = estr[0]
            estr = estr.get("estrazione", estr)
        es = controlla_catalogo(cat, attive)
        if estr and "P1" in attive:
            es += [esito("P1", pagina(r["pagina"]), f"{r['elaborati']} elaborati corretti, pagina assente dal catalogo")
                   for r in estr.get("pagine", []) if cat.punti(pagina(r["pagina"])) is None]
        e_oss, prop = controlla_osservazioni(cat, reg, attive, cfg)
        es += e_oss + controlla_impegno(cat, estr, attive)
        prop += proposte_taratura(reg, cfg)
        titolo = f"Controllo dei pesi · {oggi()}" + (f" · dati del {estr.get('estratto_il')}" if estr else "")
        print(testo(es, prop, cfg, titolo))
        if a.registra:
            scrivi_registro({"tipo": "controllo", "data": oggi(), "data_ora": ora(), "chi": a.chi,
                             "dati": (estr or {}).get("estratto_il"), "catalogo": cat.impronta(),
                             "regole": cfg["versione"], "esiti": es, "nota": a.nota})
            for p in prop:
                scrivi_registro({"tipo": "proposta", "data": oggi(), "chi": a.chi, **p})
            print(f"\nRegistrato: {len(es)} segnalazioni, {len(prop)} proposte.")
        return

    if a.cmd == "decidi":
        scrivi_registro({"tipo": "decisione", "data": oggi(), "data_ora": ora(), "chi": a.chi,
                         "riferimento": a.riferimento, "esito": a.esito, "motivo": a.motivo})
        print(f"Decisione registrata: {a.riferimento} → {a.esito}")
        return

    if a.cmd == "applica":
        prop = next((v for v in reg if v.get("tipo") == "proposta" and v["id"] == a.proposta), None)
        if not prop or "punti_proposti" not in prop:
            sys.exit(f"{a.proposta}: proposta di nuovo punteggio non trovata nel registro")
        d = decisioni(reg).get(a.proposta)
        if not d or d["esito"] != "accettata" or d.get("chi") != "docente":
            sys.exit(f"{a.proposta}: si applica solo dopo «decidi {a.proposta} accettata … --chi docente»")
        if any(v.get("tipo") == "applicata" and v.get("proposta") == a.proposta for v in reg):
            sys.exit(f"{a.proposta}: già applicata")
        voce = cat.voci[prop["attivita"]]
        if voce.get("punti") != prop["punti_attuali"]:
            sys.exit(f"{prop['attivita']}: il catalogo è cambiato dopo la proposta ({voce.get('punti')}): rifare il controllo")
        # Il catalogo sorgente è JSON con rientro di 2 spazi: si riscrive nello stesso formato (diff minimo).
        voce["punti"] = prop["punti_proposti"]
        testo_cat = json.dumps(cat.dati, ensure_ascii=False, indent=2) + "\n"
        cat.path.write_text(testo_cat, encoding="utf-8")
        scrivi_registro({"tipo": "applicata", "data": oggi(), "data_ora": ora(), "chi": "claude",
                         "proposta": a.proposta, "attivita": prop["attivita"],
                         "punti": prop["punti_proposti"], "peso": cat.peso(prop["punti_proposti"])})
        print(f"Applicata {a.proposta}: {prop['attivita']} punti {prop['punti_proposti']}, peso {cat.peso(prop['punti_proposti'])}.")
        if not a.senza_build:
            subprocess.run([sys.executable, str(RADICE / "scripts" / "programmi.py"), "build"], check=True)
            print("Pesi e avvisi rigenerati: controllare, committare e pubblicare (cambiano le pagine dell'attività).")
        return

    if a.cmd == "riepilogo":
        dec = decisioni(reg)
        oss = osservazioni(reg)
        print(f"# Monitoraggio dei pesi · {sum(len(v) for v in oss.values())} osservazioni in corso su {len(oss)} attività")
        for att, lista in sorted(oss.items()):
            ult = lista[-1]
            print(f"- {att}: {len(lista)} osservazioni, ultima peso {ult['peso']} (catalogo {cat.peso(cat.punti(att))})")
        pend = [v for v in reg if v.get("tipo") == "proposta" and dec.get(v["id"], {}).get("esito") not in ESITI]
        print(f"\nProposte in attesa del docente: {len(pend)}")
        for p in pend:
            print(f"- {p['id']} · {p['attivita']}: {p.get('punti_attuali', '')} → {p.get('punti_proposti', '')} {p['motivo']}")
        acc = [v for v in reg if v.get("tipo") == "proposta" and dec.get(v["id"], {}).get("esito") == "accettata"
               and not any(x.get("tipo") == "applicata" and x.get("proposta") == v["id"] for x in reg)]
        if acc:
            print("\nAccettate e da applicare: " + ", ".join(p["id"] for p in acc))


if __name__ == "__main__":
    main()
