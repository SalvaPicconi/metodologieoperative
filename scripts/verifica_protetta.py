#!/usr/bin/env python3
"""Cifra e decifra il testo delle verifiche protette (AES-256-GCM).

  python3 scripts/verifica_protetta.py cifra <pagina.html> <testo.html> <file-chiave>
  python3 scripts/verifica_protetta.py apri  <pagina.html> <testo.html> <file-chiave>

`cifra` mette nella pagina il testo della prova letto da <testo.html>; `apri` fa il contrario, per modificarla.
La chiave (64 cifre esadecimali) sta in private.verifiche_protette su Supabase. Né la chiave né il testo in
chiaro vanno messi nel repository, che è pubblico: si lavora in una cartella fuori dal progetto.
"""
import base64
import re
import secrets
import sys
from pathlib import Path

from cryptography.hazmat.primitives.ciphers.aead import AESGCM

RADICE = Path(__file__).resolve().parent.parent
BLOCCO = re.compile(r'(<script type="text/plain" id="mo-prova-cifrata">)([^<]*)(</script>)')


def main():
    if len(sys.argv) != 5 or sys.argv[1] not in {"cifra", "apri"}:
        sys.exit(__doc__)
    azione, pagina, testo, chiave = sys.argv[1], *map(Path, sys.argv[2:])
    for f in (testo, chiave):
        if RADICE in f.resolve().parents:
            sys.exit(f"{f}: testo e chiave devono stare fuori dal repository")
    aes = AESGCM(bytes.fromhex(chiave.read_text().strip()))
    html = pagina.read_text(encoding="utf-8")
    m = BLOCCO.search(html)
    if not m:
        sys.exit(f"{pagina}: manca il blocco «mo-prova-cifrata»")
    if azione == "apri":
        dati = base64.b64decode(m[2])
        testo.write_text(aes.decrypt(dati[:12], dati[12:], None).decode(), encoding="utf-8")
        return
    iv = secrets.token_bytes(12)
    cifrato = base64.b64encode(iv + aes.encrypt(iv, testo.read_text(encoding="utf-8").encode(), None)).decode()
    pagina.write_text(html[:m.start(2)] + cifrato + html[m.end(2):], encoding="utf-8")


if __name__ == "__main__":
    main()
