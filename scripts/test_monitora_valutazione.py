#!/usr/bin/env python3
"""Prova del monitoraggio con dati finti: python3 scripts/test_monitora_valutazione.py"""
import json, os, subprocess, sys, tempfile
from pathlib import Path

SCRIPT = Path(__file__).with_name("monitora_valutazione.py")
PAG = "/materiali/biennio/gruppi_lavoro_sociale_autoapprendimento.html"
ESTR = {"estratto_il": "2026-12-18 10:00", "anno": 2026, "dal": "2026-09-01",
        "aggregati": [
            {"pagina": PAG, "autore": "qwen-locale", "n": 4, "risposte": 40, "commenti": 20,
             "lunghe_senza_commento": 12, "commenti_senza_risposta": 2, "commenti_brevi": 1,
             "commenti_ripetuti": 10, "prima": "2026-11-01", "competenze": ["C2", "C9"]},
            {"pagina": "/materiali/pagina-nuova.html", "autore": "claude", "n": 1, "risposte": 5, "commenti": 5,
             "lunghe_senza_commento": 0, "commenti_senza_risposta": 0, "commenti_brevi": 0, "commenti_ripetuti": 0,
             "prima": "2026-12-17", "competenze": []}],
        "segnalate": [
            {"id": "aaaa1111", "pagina": PAG, "classe": "2SB", "autore": "claude", "fase": None, "voto": "12",
             "voto_proposto": None, "motivato": False, "griglia10": None, "competenza": None},
            {"id": "bbbb2222", "pagina": PAG, "classe": "2SB", "autore": "docente", "fase": None, "voto": "8",
             "voto_proposto": "6,5", "motivato": False, "griglia10": 6.8, "competenza": "C2"},
            {"id": "cccc3333", "pagina": PAG, "classe": "2SB", "autore": "qwen-locale", "fase": "FINALE", "voto": None,
             "voto_proposto": None, "motivato": False, "griglia10": None, "competenza": None}],
        "laboratorio": [{"attivita": "uda:secondo:9", "n": 3, "peso": 2, "scarto_rubrica": 2}],
        "registro": [{"classe": "2SB", "quadrimestre": 1, "n": 3, "scarto_senza_nota": 1}]}

def run(*args, reg):
    r = subprocess.run([sys.executable, str(SCRIPT), *args], capture_output=True, text=True,
                       env={**os.environ, "MONITORAGGIO_REGISTRO": str(reg)})
    if r.returncode != 0:
        sys.exit(f"errore {args}: {r.stderr or r.stdout}")
    return r.stdout

with tempfile.TemporaryDirectory() as d:
    reg = Path(d) / "registro.jsonl"
    est = Path(d) / "e.json"
    est.write_text(json.dumps([{"estrazione": ESTR}]))
    out = run("controlla", str(est), "--registra", reg=reg)
    for atteso in ["P1", "P4", "C1", "C2", "C3", "C5", "V1", "V2", "V3", "V4", "L1", "R1"]:
        assert f"## {atteso} " in out, f"manca {atteso}\n{out}"
    assert "## C4 " not in out, "C4 sotto soglia non deve uscire"
    assert "C9" in out and "pagina-nuova" in out
    righe = [json.loads(x) for x in reg.read_text().splitlines()]
    testo = reg.read_text()
    assert "aaaa1111" in testo and "2SB" not in json.dumps([e for r in righe for e in r.get("esiti", []) if e["regola"].startswith("C")])
    assert not any(r["tipo"] == "proposta" for r in righe), "nessuna proposta al primo controllo"
    run("controlla", str(est), "--registra", reg=reg)
    out3 = run("controlla", str(est), "--registra", reg=reg)
    assert "Proposte di correzione" in out3, out3
    prop = [json.loads(x) for x in reg.read_text().splitlines() if '"proposta"' in x and json.loads(x)["tipo"] == "proposta"]
    assert len({p["id"] for p in prop}) == len(prop) and prop, "proposte uniche"
    out4 = run("controlla", str(est), reg=reg)
    assert "Proposte di correzione" not in out4, "una proposta già fatta non si ripete"
    run("decidi", prop[0]["id"], "accettata", "rivisto il correttore", reg=reg)
    rie = run("riepilogo", reg=reg)
    assert prop[0]["id"] not in rie.split("Proposte in attesa")[1].split("Fase")[0]
    assert "avvio" in rie
    # taratura: tre falsi allarmi sulla stessa regola
    for o in ("a", "b", "c"):
        run("decidi", f"C4|{o}", "falso-allarme", "domande chiuse", reg=reg)
    out5 = run("controlla", str(est), "--registra", reg=reg)
    assert "PR-TC4" in out5, out5
    # pagina pulita per 3 controlli → regime
    pulita = dict(ESTR, aggregati=[dict(ESTR["aggregati"][1], pagina="/materiali/biennio/bisogni-relazione-aiuto.html")],
                  segnalate=[], laboratorio=[], registro=[])
    est.write_text(json.dumps(pulita))
    for _ in range(3):
        run("controlla", str(est), "--registra", reg=reg)
    assert "bisogni-relazione-aiuto.html: regime" in run("riepilogo", reg=reg)
print("monitoraggio: tutte le prove superate")
