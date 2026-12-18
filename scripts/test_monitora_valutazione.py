#!/usr/bin/env python3
"""Prova del monitoraggio dei pesi con dati finti: python3 scripts/test_monitora_valutazione.py
Non tocca il registro né il catalogo veri: lavora su copie in una cartella temporanea."""
import json, os, shutil, subprocess, sys, tempfile
from pathlib import Path

RADICE = Path(__file__).resolve().parent.parent
SCRIPT = RADICE / "scripts" / "monitora_valutazione.py"
ATT = "materiali/biennio/bisogni-relazione-aiuto.html"      # punti [2,1,1,1,0,1] = 6, peso 2
VERS = "materiali/biennio/welfare-semplificato-inclusivo.html"  # versione della completa

def run(*args, env, ok=True):
    r = subprocess.run([sys.executable, str(SCRIPT), *args], capture_output=True, text=True, env=env)
    if ok and r.returncode != 0:
        sys.exit(f"errore {args}: {r.stderr or r.stdout}")
    return r

with tempfile.TemporaryDirectory() as d:
    d = Path(d)
    cat = d / "valutazione-pesi.json"
    shutil.copy(RADICE / "programmi-src" / "valutazione-pesi.json", cat)
    env = {**os.environ, "MONITORAGGIO_REGISTRO": str(d / "registro.jsonl"), "MONITORAGGIO_CATALOGO": str(cat)}
    punti0 = next(a for a in json.loads(cat.read_text())["attivita"] if a["id"] == ATT)["punti"]
    assert punti0 == [2, 1, 1, 1, 0, 1], punti0

    # osservazioni non valide
    assert run("osserva", ATT, "2,1,1", "x", env=env, ok=False).returncode != 0
    assert run("osserva", ATT, "3,1,1,1,0,1", "x", env=env, ok=False).returncode != 0
    assert run("osserva", "materiali/inesistente.html", "1,1,1,1,1,1", "x", env=env, ok=False).returncode != 0

    # una versione si registra sulla completa
    out = run("osserva", VERS, "2,1,1,1,0,1", "come la completa", env=env).stdout
    assert "welfare-4-fasi-COMPLETO.html" in out

    # tre giri: il lavoro reale chiede più autonomia e integra più UDA → peso 3
    for i in range(3):
        out = run("osserva", ATT, "2,2,1,2,2,1", f"giro {i+1}: elaborati lunghi, collegano più UDA", "--elaborati", "16", env=env).stdout
        assert "peso osservato 3" in out
    c = run("controlla", "--registra", env=env).stdout
    assert "## W1 " in c and "## W2 " in c and "Proposte" in c, c
    prop = [json.loads(x) for x in (d / "registro.jsonl").read_text().splitlines() if '"tipo": "proposta"' in x]
    assert len(prop) == 1 and prop[0]["punti_proposti"] == [2, 2, 1, 2, 2, 1] and prop[0]["peso_proposto"] == 3, prop
    pid = prop[0]["id"]
    # la stessa proposta non si ripete
    assert "Proposte" not in run("controlla", "--registra", env=env).stdout

    # senza decisione del docente non si applica; con decisione di Claude nemmeno
    assert run("applica", pid, "--senza-build", env=env, ok=False).returncode != 0
    run("decidi", pid, "accettata", "prova", "--chi", "claude", env=env)
    assert run("applica", pid, "--senza-build", env=env, ok=False).returncode != 0
    run("decidi", pid, "accettata", "giusto: è un lavoro lungo e autonomo", "--chi", "docente", env=env)
    run("applica", pid, "--senza-build", env=env)
    nuovo = next(a for a in json.loads(cat.read_text())["attivita"] if a["id"] == ATT)["punti"]
    assert nuovo == [2, 2, 1, 2, 2, 1], nuovo
    assert run("applica", pid, "--senza-build", env=env, ok=False).returncode != 0, "non si applica due volte"
    # dopo l'applicazione le vecchie osservazioni non contano più
    c = run("controlla", env=env).stdout
    assert "## W1 " not in c and "## W2 " not in c, c

    # una proposta respinta non si ripresenta
    for i in range(3):
        run("osserva", ATT, "0,1,1,0,0,0", "breve", env=env)
    p2 = [json.loads(x) for x in run("controlla", "--registra", env=env).stdout.splitlines() if False]
    reg = [json.loads(x) for x in (d / "registro.jsonl").read_text().splitlines()]
    pid2 = [v for v in reg if v["tipo"] == "proposta"][-1]["id"]
    assert pid2 != pid
    run("decidi", pid2, "respinta", "erano alunni assenti", env=env)
    assert pid2 not in run("controlla", env=env).stdout

    # W3: impegno reale fuori fascia (servono almeno due attività per fascia)
    estr = {"estratto_il": "2026-12-18 10:00", "pagine": [
        {"pagina": "/materiali/biennio/welfare-4-fasi-COMPLETO.html", "elaborati": 10, "caratteri_medi": 9000},
        {"pagina": "/materiali/biennio/tssas_percorso_completo_v2.html", "elaborati": 10, "caratteri_medi": 3000},
        {"pagina": "/materiali/quinto/caso-professionale.html", "elaborati": 10, "caratteri_medi": 2500},
        {"pagina": "/materiali/quarto/riconfigurare-la-disabilita/autoapprendimento.html", "elaborati": 10, "caratteri_medi": 2600},
        {"pagina": "/materiali/pagina-nuova.html", "elaborati": 2, "caratteri_medi": 10}]}
    (d / "e.json").write_text(json.dumps([{"estrazione": estr}]))
    c = run("controlla", str(d / "e.json"), env=env).stdout
    assert "## P1 " in c and "pagina-nuova" in c, c

    # taratura: tre falsi allarmi sulla stessa regola
    for o in "abc":
        run("decidi", f"W3|{o}", "falso-allarme", "classe con molte assenze", env=env)
    assert "PR-TW3" in run("controlla", env=env).stdout

    assert "Proposte in attesa" in run("riepilogo", env=env).stdout
print("monitoraggio dei pesi: tutte le prove superate")
