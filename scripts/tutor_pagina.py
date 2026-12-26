#!/usr/bin/env python3
"""La pagina aperta, letta dal sito pubblico quando l'indice non la conosce ancora.

L'indice nasce da una pubblicazione: una pagina uscita dopo gli sarebbe sconosciuta. Qui si legge il
suo HTML da www.metodologieoperativessas.it, con lo stesso lettore dell'indice (i campi degli alunni
non si leggono) e con gli stessi divieti: niente verifiche, pagine riservate, archivi o file non
pubblicati. Se il catalogo non risponde non si legge niente: non si potrebbe escludere una verifica.
"""

from collections import namedtuple
import json
import re
import threading
import time
from pathlib import PurePosixPath
from urllib.error import HTTPError, URLError
from urllib.parse import quote
from urllib.request import HTTPRedirectHandler, ProxyHandler, Request, build_opener

from package_aruba import NON_PUBBLICATI, pubblico_per_tutor

SITO = "https://www.metodologieoperativessas.it"
MASSIMO = 3_000_000  # byte
Esito = namedtuple("Esito", "pagina risorsa motivo")


class SenzaRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


_http = build_opener(ProxyHandler({}), SenzaRedirect())


class PagineVive:
    """Pagine lette dal sito, tenute in memoria per pochi minuti."""

    def __init__(self, sito=SITO, durata=600, attesa=6):
        self.sito = sito.rstrip("/")
        self.durata = durata
        self.attesa = attesa
        self.cache = {}
        self.blocco = threading.Lock()

    def _scarica(self, nome):
        richiesta = Request(f"{self.sito}/{quote(nome, safe='/')}", headers={"User-Agent": "tutor-pagina"})
        with _http.open(richiesta, timeout=self.attesa) as risposta:
            dati = risposta.read(MASSIMO + 1)
        if len(dati) > MASSIMO:
            raise ValueError("pagina troppo grande")
        return dati.decode("utf-8", "replace")

    def _in_cache(self, chiave, calcola, durata):
        with self.blocco:
            voce = self.cache.get(chiave)
            if voce and voce[0] > time.monotonic():
                return voce[1]
        valore, vale = calcola(), durata
        if isinstance(valore, Esito) and valore.pagina is None and valore.motivo.startswith("non raggiungibile"):
            vale = 20  # un guasto di rete non deve durare dieci minuti
        with self.blocco:
            if len(self.cache) > 80:
                self.cache.clear()
            self.cache[chiave] = (time.monotonic() + vale, valore)
        return valore

    def _collocazioni(self, nome):
        """Posto della pagina nel catalogo vivo; il motivo se è una verifica, un archivio o una fonte docente."""
        from tutor_indice import ANNI, DOCENTE_TITOLO, file_catalogo, numero_uda
        catalogo = self._in_cache("materiali.json", lambda: json.loads(self._scarica("materiali.json")), self.durata)
        for voce in catalogo.get("archivio", []):
            if file_catalogo(voce.get("file"))[0] == nome:
                return [], "versione archiviata"
        luoghi, motivo = [], None
        for sezione, materiali in catalogo.items():
            if sezione in {"argomenti", "archivio"} or not isinstance(materiali, list):
                continue
            argomenti = {a["id"]: a for a in catalogo.get("argomenti", {}).get(sezione, [])}
            for materiale in materiali:
                if file_catalogo(materiale.get("file"))[0] != nome:
                    continue
                if materiale.get("tipo") == "verifica":
                    motivo = "verifica"
                elif materiale.get("archiviato"):
                    motivo = motivo or "versione archiviata"
                elif DOCENTE_TITOLO.search(materiale.get("titolo", "")):
                    motivo = motivo or "fonte docente"
                else:
                    argomento = argomenti.get(materiale.get("argomento"), {})
                    luoghi.append({
                        "sezione": sezione, "sezione_titolo": ANNI.get(sezione, sezione.replace("-", " ").capitalize()),
                        "argomento": materiale.get("argomento"), "argomento_titolo": argomento.get("titolo"),
                        "uda": numero_uda(materiale.get("argomento"))[1], "tipo": materiale.get("tipo"),
                        "livello": materiale.get("livello"), "titolo": materiale.get("titolo"),
                        "descrizione": materiale.get("descrizione", "")})
        # Basta una collocazione come verifica: nel dubbio non si legge.
        return luoghi, motivo if motivo == "verifica" or not luoghi else None

    def _leggi(self, nome):
        from tutor_indice import VERIFICA_NOME, StrutturaPagina
        if nome in NON_PUBBLICATI or not pubblico_per_tutor(nome):
            return Esito(None, None, "pagina riservata")
        if VERIFICA_NOME.search(nome):
            return Esito(None, None, "verifica")
        if any(p.casefold() == "archivio" for p in PurePosixPath(nome).parts[:-1]):
            return Esito(None, None, "versione archiviata")
        try:
            luoghi, motivo = self._collocazioni(nome)
            if motivo:
                return Esito(None, None, motivo)
            html = self._scarica(nome)
        except HTTPError as errore:
            return Esito(None, None, "pagina assente" if errore.code in {404, 410} else f"non raggiungibile ({errore.code})")
        except (URLError, OSError, ValueError, KeyError, TypeError) as errore:
            return Esito(None, None, f"non raggiungibile ({type(errore).__name__})")
        if "mo-prova-cifrata" in html:
            return Esito(None, None, "verifica")
        lettore = StrutturaPagina(nome)
        lettore.feed(html)
        struttura = lettore.risultato()
        if not any(s["testo"] for s in struttura["sezioni"]):
            return Esito(None, None, "pagina senza testo leggibile")
        titolo = (luoghi[0]["titolo"] if luoghi else None) or struttura["titolo"] or struttura["h1"] or nome
        pagina = {**struttura, "titolo": titolo, "comandi": [], "verifica_pagina": False, "catalogo": None}
        # I collegamenti della pagina non sono fonti verificate dall'indice: resta solo il loro testo.
        pagina["sezioni"] = [{**s, "link": [{"testo": v["testo"]} for v in s["link"][:12]]} for s in struttura["sezioni"]]
        return Esito(pagina, {"file": nome, "formato": "html", "metodo": "dal sito", "titolo": titolo,
                              "collocazioni": luoghi, "uda_programma": []}, None)

    def __call__(self, nome):
        return self._in_cache(f"pagina:{nome}", lambda: self._leggi(nome), self.durata)
