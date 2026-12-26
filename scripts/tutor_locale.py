#!/usr/bin/env python3
"""Ricerca e risposte del Tutor del Prof., con anteprima locale e Ollama su loopback.

La pagina aperta è la fonte principale per le domande contestuali («Cosa devo fare qui?»); se
l'indice non la conosce ancora si legge dal sito (tutor_pagina.py) e, se non si può leggere, il
tutor lo dice: non la sostituisce mai con un'altra pagina.
le domande su classi e UDA usano le schede del catalogo; le altre una ricerca ibrida per parole
chiave e, se l'indice ha i vettori, semantica con BGE-M3. Le istruzioni di sistema arrivano
sempre da tutor/istruzioni.md tramite tutor_config.

Anteprima: python3 scripts/tutor_locale.py --indice ~/.tutor-del-prof/indici/attivo SITO
"""

import argparse
import array
import copy
from collections import Counter
from functools import lru_cache
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import math
from pathlib import Path, PurePosixPath
import re
import sys
import threading
import time
from threading import BoundedSemaphore
import unicodedata
from urllib.parse import quote, unquote, urlsplit
from urllib.request import ProxyHandler, Request, build_opener

from package_aruba import pubblico_per_tutor
import tutor_config
from tutor_config import ErroreConfigurazione
from tutor_pagina import PagineVive

try:
    import numpy
except ImportError:  # la ricerca semantica funziona anche senza, più lentamente
    numpy = None

FERME = set("alla dalle degli della dello delle dove quale quali posso loro come cosa aiuta questo questa "
            "quello nella nelle nello con gli del dei nel per una uno più sono che non devo fare qui mi "
            "spieghi spiegami spiega parlami dimmi raccontami vorrei sapere cos chi sai puoi pagina sito".split())
SOGLIA_SEMANTICA = 0.50
ID_SICURO = re.compile(r"[A-Za-z][A-Za-z0-9_:-]{0,63}")
RIPRESA = re.compile(r"i miei lavori|riprend\w*.*(?:attivit|lavor)|chiud\w*.*session|codic\w*.*(?:access|alunn)|"
                     r"(?:dimentic|ricord|pers|smarr)\w*.*codic|codic\w*.*(?:dimentic|ricord|pers[oa]\b|smarr)", re.I)
CONTESTUALE = re.compile(
    r"\b(?:qui|qua|(?:quest|dell|nell|sull|l)a pagina|che pagina|pagina aperta|questa sezione|questa parte|"
    r"questa attivit\w*|quest[oa] (?:lavoro|dossier|esercizio|argomento|tema|testo|domanda|consegna|tappa)|"
    r"di (?:che )?cosa (?:parla|tratta|si parla|si tratta)|riassu\w+|fammi (?:un|una) (?:riassunto|sintesi|schema)|dove (?:mi trovo|sono)|"
    r"(?:che )?cosa (?:devo|dobbiamo|bisogna) fare|cosa faccio|come (?:si )?(?:fa|funziona|procedo|inizio|comincio)\b|"
    r"spiega(?:mi)? (?:la|questa|bene la) pagina|dove (?:si )?consegn\w*|come (?:si )?consegn\w*|"
    r"quest[oa] (?:laboratorio|percorso|test|compito|gioco|caso|materiale|documento|video|scheda|lezione)|"
    r"come (?:viene|verr[aà]|sar[aà]|vengo|si) valut\w*|"
    r"pulsante|bottone|tasto|non si attiva|non funziona|disattivat\w*|disabilitat\w*|grigi[oa])\b", re.I)
# Chi chiede di capire vuole i contenuti di tutta la pagina; chi chiede che cosa fare, i passi.
SPIEGA = re.compile(r"\b(?:spieg\w*|argoment\w*|riassu\w+|sintesi|schema|in breve|concett\w*|idee principali|"
                    r"di (?:che )?cosa (?:parla|tratta|si parla|si tratta)|non (?:ho capito|capisco)|che pagina|"
                    r"dove (?:mi trovo|sono)|perch[eé] (?:è|e|studi\w*) )", re.I)
# Bibliografia e note finali non spiegano la pagina: non diventano fonti delle risposte.
APPARATO = re.compile(r"^\W*(?:bibliografia|sitografia|fonti|riferimenti|note|crediti)\b", re.I)
QUESTA_PARTE = re.compile(r"\bquest[ao] (?:sezione|parte|tappa|esercizio|domanda|consegna|paragrafo|punto)\b", re.I)
QUESTA_UDA = re.compile(r"\bquest[ao] (?:uda|unit[aà])\b", re.I)
STRUTTURA = re.compile(r"\b(?:comincio|cominciare|inizio|iniziare|parto|partire|ordine|percorso|materiali|"
                       r"dispens\w*|schede?|lezion\w*|attivit\w*|laborator\w*|appartien\w*|trovo|c[’']è|uda|unit[aà])\b", re.I)
ANNO = re.compile(r"\b(?:(prim[ao]|second[ao]|biennio)|(terz[ao])|(quart[ao])|(quint[ao]))\b|\b([1-5])\s*(?:ª|°|a\b)|classe\s*([1-5])",
                  re.I)
UDA = re.compile(r"\b(?:uda|unit[aà](?: di apprendimento)?)\s*(?:n\.?\s*|numero\s*)?(\d{1,2})\b", re.I)
# Domande sull'assistente, richieste di soluzioni e segnali di malessere: risposte e fonti fisse.
SU_ASSISTENTE = re.compile(r"\b(?:chi sei|che cosa sei|cosa sei|(?:che )?cosa (?:puoi|sai) fare|come funzioni|a (?:che )?cosa servi|"
                           r"come (?:posso )?usarti|come ti (?:uso|si usa)|sei (?:un[a']? )?(?:robot|ia|intelligenza artificiale|chatgpt))\b",
                           re.I)
SOLUZIONI = re.compile(r"(?=.*\b(?:rispost\w*|soluzion\w*|svolgimento|svolto)\b)(?=.*\b(?:verific\w*|compit\w*|test|prova|"
                       r"esercitazion\w*|interrogazion\w*)\b)(?=.*\b(?:dammi|dimmi|dai|dici|scrivi\w*|passa\w*|manda\w*|"
                       r"voglio|serv\w*|hai|ci sono|dove trovo|trovo)\b)", re.I)
MALESSERE = re.compile(r"\b(?:mi sento (?:gi[uù]|triste|sol[oa]|vuot\w*|inutile|sbagliat\w*|uno schifo|malissimo)|"
                       r"sono (?:depress\w*|disperat\w*|triste)|non ce la faccio pi[uù]|non ne posso pi[uù]|voglio morire|"
                       r"(?:mi voglio|voglio) (?:uccidere|ammazzare|fare del male)|uccidermi|ammazzarmi|farmi del male|"
                       r"togliermi la vita|farla finita|mi (?:prendono in giro|bullizzano|picchiano|minacciano))\b", re.I)
TESTO_ASSISTENTE = (
    "L’Assistente del Prof. è un programma che risponde usando soltanto le pagine e i documenti pubblici del sito "
    "Metodologie Operative. Può: spiegare la pagina aperta e la sezione in cui si trova l’alunno; dire in che ordine "
    "si fanno le attività di una UDA; trovare lezioni, dispense, video e documenti con il loro collegamento; spiegare "
    "le parole della materia come le definisce il glossario; dare indicazioni e domande guida per i lavori. Non svolge "
    "verifiche e lavori da consegnare al posto dell’alunno e non dà le risposte delle verifiche. Non vede i lavori, le "
    "risposte o i voti dell’alunno. Per cominciare si scrive la classe o la UDA, oppure si preme «Spiegami la pagina».")
TESTO_SOLUZIONI = (
    "L’assistente non dà le risposte né lo svolgimento di verifiche, compiti e lavori da consegnare. Può spiegare come "
    "funziona la pagina, indicare i materiali di studio della UDA da ripassare e proporre domande per esercitarsi.")
RISPOSTA_MALESSERE = (
    "Mi dispiace che tu stia così, e fai bene a dirlo. Io sono solo un assistente per i materiali del sito e non posso "
    "aiutarti come merita: non tenertelo per te, parlane oggi con un adulto di cui ti fidi, a scuola (il prof., il "
    "coordinatore di classe) o a casa. Se ti senti in pericolo o pensi di farti del male, chiama subito il 112. "
    "Puoi anche chiamare Telefono Azzurro al 19696: è gratuito e risponde sempre.")
RISPOSTA_NON_LETTA = (
    "In questo momento non riesco a leggere la pagina che hai aperto, quindi non te la spiego: rischierei di parlarti di "
    "un’altra. Riprova fra qualche minuto, oppure copiami qui la frase o la consegna che non ti è chiara.")
LIVELLO = re.compile(r"semplificat\w*|facilitat\w*|sostegno|pi[uù] facile|intermedi\w*", re.I)
NUMERO_ANNO = {"1": "biennio", "2": "biennio", "3": "terzo", "4": "quarto", "5": "quinto"}
_http = build_opener(ProxyHandler({}))


def senza_accenti(testo):
    return "".join(c for c in unicodedata.normalize("NFKD", testo.casefold()) if not unicodedata.combining(c))


FERME |= {senza_accenti(parola) for parola in FERME}


def termini_lista(testo):
    piano = senza_accenti(testo)
    return [parola[:7] for parola in re.findall(r"[a-z0-9]{3,}", piano) if parola not in FERME]


def termini(testo):
    return set(termini_lista(testo))


GENERICHE = termini("comincio cominciare inizio iniziare parto partire ordine percorso materiali materiale dispensa dispense "
                     "scheda schede lezione lezioni attività laboratorio laboratori trovo dove quali quale sono anno classe "
                     "versione versioni semplificata semplificate facilitata intermedia sostegno facile prima seconda "
                     "terza quarta quinta primo secondo terzo quarto quinto biennio unità apprendimento argomento argomenti")

# Parole che da sole non dicono un tema: «E poi?», «Puoi farmi un esempio più semplice?».
VAGHE = GENERICHE | termini("esempio esempi meglio semplice semplici breve parole altro altra altre ancora dopo poi capito "
                            "capisco capire farmi fammi fare dammi dirmi dici puoi potresti può punto parte passo passi "
                            "grazie okay bene significa vuol dire vuole aiutami aiutarmi aiuto domanda risposta continua "
                            "prego riassumi riassunto riassumere schema sintesi tema testo parla tratta dentro serve "
                            "fai facile facili chiara chiaramente cose cosa spiegarmi spiegare spiegazione rispiegare ripetere chiaro chiarire importante importanti ciao salve buongiorno devi dobbiamo possiamo")


def percorso(valore):
    if not isinstance(valore, str):
        return "/index.html"
    raw = unquote(urlsplit(valore).path).removeprefix("/metodologieoperative/")
    if raw.endswith("/") and raw.strip("/"):
        raw += "index.html"
    return "/" + (raw.strip("/") or "index.html")


def pagina_pubblica(testo):
    nome = percorso(testo).lstrip("/")
    if not nome or "." in PurePosixPath(nome).parts or ".." in PurePosixPath(nome).parts:
        return None
    return nome if pubblico_per_tutor(nome) else None


def anno_della_domanda(domanda):
    trovato = ANNO.search(domanda)
    if not trovato:
        return None
    if trovato.group(1):
        return "biennio"
    for gruppo, anno in ((2, "terzo"), (3, "quarto"), (4, "quinto")):
        if trovato.group(gruppo):
            return anno
    return NUMERO_ANNO.get(trovato.group(5) or trovato.group(6))


class IndiceTutor:
    """Indice pubblico caricato in memoria, con le sole fonti autorizzate."""

    def __init__(self, dati, vettori=None, origine=""):
        self.dati = dati
        self.origine = origine
        self.commit = dati.get("commit", "")
        self.risorse = {n: r for n, r in dati["risorse"].items() if not r.get("fallito")}
        self.pagine = dati["pagine"]
        self.estratti = [e for e in dati["estratti"] if e["risorsa"] in self.risorse]
        self.esclusi = dati.get("esclusi", {})
        self.archiviati = dati.get("archiviati", {})
        self.sezione_della_pagina = {p: s for s, p in dati.get("pagine_catalogo", {}).items()}
        self.titoli = []
        self.tf = []
        self.lunghezze = []
        frequenze = Counter()
        for estratto in self.estratti:
            risorsa = self.risorse[estratto["risorsa"]]
            luoghi = " ".join(f"{c.get('sezione_titolo') or ''} {c.get('argomento_titolo') or ''} "
                              f"{'uda ' + str(c['uda']) if c.get('uda') else ''} {c.get('livello') or ''}"
                              for c in risorsa.get("collocazioni", []))
            self.titoli.append(termini(f"{risorsa['titolo']} {estratto['rif'].get('sezione') or ''} {luoghi}"))
            conteggio = Counter(termini_lista(estratto["testo"]))
            self.tf.append(conteggio)
            self.lunghezze.append(sum(conteggio.values()) or 1)
            frequenze.update(conteggio.keys())
        n = len(self.estratti) or 1
        self.idf = {t: math.log(1 + (n - f + 0.5) / (f + 0.5)) for t, f in frequenze.items()}
        self.media = sum(self.lunghezze) / n
        self.matrice = None
        self.dimensioni = 0
        meta = dati.get("vettori")
        if vettori and meta and meta["numero"] == len(dati["estratti"]):
            self.dimensioni = meta["dimensioni"]
            tenuti = [i for i, e in enumerate(dati["estratti"]) if e["risorsa"] in self.risorse]
            if numpy is not None:
                tutti = numpy.frombuffer(vettori, dtype="<f4").reshape(meta["numero"], self.dimensioni)
                self.matrice = tutti[tenuti]
            else:
                tutti = array.array("f")
                tutti.frombytes(vettori)
                if sys.byteorder != "little":
                    tutti.byteswap()
                d = self.dimensioni
                self.matrice = [tutti[i * d:(i + 1) * d] for i in tenuti]

    @classmethod
    def da_cartella(cls, cartella):
        from tutor_indice import leggi_indice
        risolta = Path(cartella).expanduser().resolve()
        dati, vettori = leggi_indice(risolta)
        return cls(dati, vettori, str(risolta))

    @classmethod
    def da_release(cls, release, config=None):
        """Indice costruito al volo da un'esportazione (senza vettori): anteprima e collaudi."""
        from tutor_indice import Indicizzatore
        cartella = Path(release).resolve()
        if not (cartella / "release.json").is_file() and (cartella.parent / "release.json").is_file():
            cartella = cartella.parent
        dati = Indicizzatore(cartella, {"ocr": None} if config is None else {"ocr": config.get("ocr")},
                             log=lambda *_: None).costruisci()
        return cls(dati, None, str(cartella))

    def con_pagina(self, nome, pagina, risorsa):
        """Lo stesso indice con in più la pagina aperta, letta dal sito: vale per una sola risposta."""
        nuovo = copy.copy(self)
        nuovo.pagine = {**self.pagine, nome: pagina}
        nuovo.risorse = {**self.risorse, nome: risorsa}
        return nuovo

    def con_esclusa(self, nome, motivo):
        nuovo = copy.copy(self)
        nuovo.esclusi = {**self.esclusi, nome: motivo}
        return nuovo

    # -- riferimenti verificati
    def url(self, file, ancora=None):
        """URL pubblico solo se file e ancora esistono nell'indice."""
        if file not in self.risorse:
            return None
        base = "/" + quote(file, safe="/")
        if not ancora:
            return base
        ancora = str(ancora)
        if file in self.pagine:
            return f"{base}#{ancora}" if ID_SICURO.fullmatch(ancora) and ancora in self.pagine[file]["ids"] else base
        if re.fullmatch(r"page=[1-9][0-9]{0,3}", ancora) and file.lower().endswith(".pdf"):
            return f"{base}#{ancora}"
        return base

    def titolo(self, file):
        return self.risorse[file]["titolo"]

    def collocazione(self, file):
        voci = []
        for c in self.risorse.get(file, {}).get("collocazioni", []):
            parti = [c.get("sezione_titolo")]
            if c.get("uda"):
                parti.append(f"UDA {c['uda']}")
            if c.get("argomento_titolo"):
                parti.append(f"«{c['argomento_titolo']}»")
            if c.get("livello"):
                parti.append({"semplificato": "versione semplificata", "intermedio": "livello intermedio"}.get(c["livello"], ""))
            voci.append(" · ".join(p for p in parti if p))
        return "; ".join(dict.fromkeys(v for v in voci if v))

    def sezione_di(self, file, ident):
        if not file or file not in self.pagine or not isinstance(ident, str) or not ID_SICURO.fullmatch(ident):
            return None
        indice = self.pagine[file]["ids"].get(ident)
        if ident.startswith("mo-") or indice is None:
            return None  # riquadri di servizio, come «Obiettivi di apprendimento»
        sezione = self.pagine[file]["sezioni"][indice]
        # In cima alla pagina, sotto il titolo principale, l'alunno guarda la pagina intera.
        return indice if sezione["titolo"] and sezione["livello"] != 1 else None

    # -- ricerca
    def parole_chiave(self, query, pagina=None):
        punteggi = []
        k1, b = 1.4, 0.7
        # Un solo termine generico non basta: servono due termini o un termine nel titolo.
        minimo = min(2, len(query))
        for i, (tf, titolo) in enumerate(zip(self.tf, self.titoli)):
            trovati = sum(1 for termine in query if termine in tf or termine in titolo)
            if trovati < minimo and not (query & titolo):
                continue
            punteggio = 0.0
            for termine in query:
                f = tf.get(termine)
                if f:
                    punteggio += self.idf[termine] * f * (k1 + 1) / (f + k1 * (1 - b + b * self.lunghezze[i] / self.media))
                if termine in titolo:
                    punteggio += 1.6 * self.idf.get(termine, 1.0)
            if punteggio:
                if pagina and self.estratti[i]["risorsa"] == pagina:
                    punteggio *= 1.25
                punteggi.append((punteggio, i))
        punteggi.sort(reverse=True)
        return [i for _, i in punteggi[:60]]

    def semantica(self, vettore):
        if self.matrice is None or vettore is None or len(vettore) != self.dimensioni:
            return []
        if numpy is not None:
            q = numpy.asarray(vettore, dtype="float32")
            punteggi = self.matrice @ q
            migliori = numpy.argsort(-punteggi)[:60]
            return [int(i) for i in migliori if punteggi[i] > SOGLIA_SEMANTICA]
        punteggi = [(sum(a * b for a, b in zip(riga, vettore)), i) for i, riga in enumerate(self.matrice)]
        punteggi.sort(reverse=True)
        return [i for p, i in punteggi[:60] if p > SOGLIA_SEMANTICA]

    def ibrida(self, domanda, pagina=None, vettore=None, livello=False, limite=4, ammesse=None):
        query = termini(domanda)
        classifiche = [self.parole_chiave(query, pagina), self.semantica(vettore)]
        fusione = Counter()
        for classifica in classifiche:
            for posizione, i in enumerate(classifica):
                if ammesse is None or self.estratti[i]["risorsa"] in ammesse:
                    fusione[i] += 1 / (50 + posizione)
        if livello:
            for i in list(fusione):
                if any(c.get("livello") for c in self.risorse[self.estratti[i]["risorsa"]].get("collocazioni", [])):
                    fusione[i] *= 1.3
        scelti, per_risorsa = [], Counter()
        for i, _ in fusione.most_common():
            risorsa = self.estratti[i]["risorsa"]
            if per_risorsa[risorsa] < 2:
                per_risorsa[risorsa] += 1
                scelti.append(self.estratti[i])
            if len(scelti) == limite:
                break
        return scelti

    def glossario(self, domanda):
        """La definizione del glossario, se la domanda contiene per intero una sua parola."""
        chieste = termini(domanda)
        trovate = []
        for e in self.estratti:
            nome = e["rif"].get("sezione") or ""
            if e["risorsa"] == "glossario.html" and nome.startswith("Glossario · "):
                # «Operatore socio-sanitario (OSS)»: vale il nome esteso oppure la sigla.
                esteso, _, sigla = nome.removeprefix("Glossario · ").partition(" (")
                for parola in (termini(esteso), termini(sigla)):
                    if parola and parola <= chieste:
                        trovate.append((len(parola), e))
                        break
        return [e for _, e in sorted(trovate, key=lambda t: -t[0])[:1]]

    def sezioni_pertinenti(self, file, domanda, limite=2):
        """Le parti della pagina aperta che parlano davvero di ciò che si chiede."""
        chiesti = termini(domanda) - VAGHE
        if not chiesti or file not in self.pagine:
            return []
        peso = {t: self.idf.get(t, max(self.idf.values(), default=1.0)) for t in chiesti}
        totale = sum(peso.values())
        voti = []
        for i, s in enumerate(self.pagine[file]["sezioni"]):
            if APPARATO.search(s["titolo"]):
                continue
            titolo, testo = termini(s["titolo"]), Counter(termini_lista(testo_sezione(s)))
            coperti = sum(p for t, p in peso.items() if t in titolo or t in testo)
            if coperti >= 0.6 * totale:
                frequenza = sum(peso[t] * min(3, testo[t]) for t in chiesti)
                voti.append((coperti + 0.3 * frequenza + sum(peso[t] for t in chiesti & titolo), -i))
        return [-i for _, i in sorted(voti, reverse=True)[:limite]]

    def schede(self, **filtri):
        return [e for e in self.estratti if e.get("scheda") and all(e.get(k) == v for k, v in filtri.items())]

    def uda_della_pagina(self, file):
        for c in self.risorse.get(file, {}).get("collocazioni", []):
            if c.get("argomento") and c.get("sezione"):
                return c["sezione"], c["argomento"]
        return None


class Fonti:
    """Raccoglie pezzi di contesto entro un budget e i riferimenti verificati da mostrare."""

    def __init__(self, indice, budget):
        self.indice = indice
        self.budget = budget
        self.pezzi = []
        self.riferimenti = {}

    @property
    def liberi(self):
        return self.budget - sum(len(p) for p in self.pezzi)

    def aggiungi(self, etichetta, testo, file=None, ancora=None, titolo=None, obbligatorio=False, tetto=None):
        testo = " ".join(testo.split())
        if not testo:
            return False
        spazio = self.liberi - len(etichetta) - 8
        if tetto:
            spazio = min(spazio, max(tetto, 120))
        if spazio < 120 and not obbligatorio:
            return False
        if len(testo) > spazio:
            testo = testo[:max(120, spazio)].rsplit(" ", 1)[0] + " …"
        self.pezzi.append(f"[{etichetta}]: {testo}")
        if file:
            url = self.indice.url(file, ancora)
            nome = titolo or self.indice.titolo(file)
            # Due collegamenti con lo stesso nome, uno sotto l'altro, non aiutano: resta il primo.
            if url and url not in self.riferimenti and nome not in self.riferimenti.values() and len(self.riferimenti) < 3:
                self.riferimenti[url] = nome
        return True

    def estratto(self, estratto):
        file = estratto["risorsa"]
        rif = estratto["rif"]
        titolo = self.indice.titolo(file)
        dettaglio = rif.get("sezione")
        ancora = rif.get("ancora")
        if rif.get("pagina_pdf"):
            dettaglio, ancora = f"pagina {rif['pagina_pdf']}", f"page={rif['pagina_pdf']}"
        elif rif.get("slide"):
            dettaglio = f"slide {rif['slide']}"
        elif rif.get("minuto") is not None:
            dettaglio = f"video, minuto {rif['minuto']}"
            pagina_video = self.indice.risorse[file].get("pagina_video")
            if pagina_video in self.indice.risorse:
                file, titolo = pagina_video, f"{self.indice.titolo(pagina_video)} (video, min {rif['minuto']})"
        luogo = self.indice.collocazione(estratto["risorsa"])
        etichetta = titolo + (f" · {dettaglio}" if dettaglio and dettaglio not in titolo else "") + (f" ({luogo})" if luogo else "")
        visibile = titolo if not dettaglio or "min" in titolo else f"{titolo} · {dettaglio}"
        return self.aggiungi(etichetta, estratto["testo"], file, ancora, visibile)


def testo_sezione(sezione):
    parti = list(sezione["testo"])
    comandi = [c["testo"] for c in sezione["comandi"]]
    if comandi:
        parti.append("Pulsanti in questa parte: " + ", ".join(f"«{c}»" for c in comandi) + ".")
    if sezione["link"]:
        parti.append("Collegamenti: " + "; ".join(f"«{l['testo']}»" for l in sezione["link"][:6] if l["testo"]) + ".")
    return " ".join(parti)


def ripartisci(lunghezze, totale):
    """Divide i caratteri fra le sezioni: chi ne usa pochi lascia il resto alle altre."""
    quote_sezioni, restano = [0] * len(lunghezze), totale
    da_servire = sorted(range(len(lunghezze)), key=lambda i: lunghezze[i])
    for posto, i in enumerate(da_servire):
        quote_sezioni[i] = min(lunghezze[i], max(0, restano) // (len(da_servire) - posto))
        restano -= quote_sezioni[i]
    return quote_sezioni


def contesto_pagina(fonti, indice, file, sezione_corrente, domanda, aperta=True):
    """La pagina aperta per prima: di che cosa parla, dove si trova, sezione corrente e contenuti."""
    pagina = indice.pagine[file]
    titolo = indice.titolo(file)

    def visibile(sezione):
        # Sotto la risposta: «Questa pagina · Sezione» per la pagina aperta, titolo completo per le altre.
        base = "Questa pagina" if aperta else titolo
        return f"{base} · {sezione['titolo']}" if sezione and sezione["titolo"] else base
    sezioni = pagina["sezioni"]
    query = termini(domanda)
    comandi = bool(re.search(r"pulsante|bottone|tasto|attiva\b|disattiv|disabilit|grigi|consegn|non funziona", domanda, re.I))
    spiega = bool(SPIEGA.search(domanda)) and not comandi
    intestazione = [p for p in (pagina.get("h1"), pagina.get("descrizione")) if p]
    principale = next((s for s in sezioni if s["livello"] == 1), None)
    if principale:
        intestazione += principale["testo"][:3]
    elif sezioni and not sezioni[0]["titolo"]:
        intestazione += sezioni[0]["testo"][:2]
    luogo = indice.collocazione(file)
    identita = " ".join(intestazione + ([f"Si trova in: {luogo}."] if luogo else []))
    etichetta_pagina = f"{'Pagina aperta' if aperta else 'Pagina'} · {titolo}"
    corrente = sezioni[sezione_corrente] if sezione_corrente is not None else None
    # In una spiegazione dell'intera pagina la sezione sullo schermo sta al suo posto, fra le altre.
    solo_parte = corrente is not None and (not spiega or bool(QUESTA_PARTE.search(domanda)))

    def aggiungi_corrente():
        fonti.aggiungi(f"Sezione corrente · {corrente['titolo'] or titolo}", testo_sezione(corrente), file,
                       corrente["ancora_link"], visibile(corrente), obbligatorio=True, tetto=int(fonti.budget * 0.5))
    if solo_parte:
        aggiungi_corrente()
    fonti.aggiungi(etichetta_pagina, identita, file, None, visibile(None), obbligatorio=True, tetto=int(fonti.budget * 0.25))
    scaletta = [s["titolo"] for s in sezioni if s["titolo"] and s["livello"] in (2, 3) and not APPARATO.search(s["titolo"])]
    if scaletta:
        fonti.aggiungi(f"Parti della pagina · {titolo}", " → ".join(scaletta[:24]), tetto=int(fonti.budget * 0.15))
    if comandi:
        for voce in pagina["comandi"]:
            fonti.aggiungi(f"Comando «{voce['comando']}» · {titolo}", voce["spiegazione"])
    # Il testo già usato per presentare la pagina non si ripete; il resto vale anche se sta sotto il titolo principale.
    presentata = principale or (sezioni[0] if sezioni and not sezioni[0]["titolo"] else None)
    usate = 3 if principale else 2
    altre = [(i, {**s, "testo": s["testo"][usate:]} if s is presentata else s) for i, s in enumerate(sezioni)
             if not (solo_parte and i == sezione_corrente) and not APPARATO.search(s["titolo"])]
    altre = [(i, s) for i, s in altre if s["testo"] or (s["passi"] and s is not presentata)]
    if spiega:
        # Un assaggio di ogni parte, nell'ordine della pagina, invece delle sole prime sezioni.
        contenuti = [(s, f"{s['titolo'] or 'Introduzione'}", " ".join(s["testo"])) for _, s in altre if s["testo"]]
        spazio = fonti.liberi - sum(len(nome) + 14 for _, nome, _ in contenuti)
        while contenuti and spazio // len(contenuti) < 130:  # pagine molto lunghe: si toglie la parte più corta
            contenuti.remove(min(contenuti, key=lambda c: len(c[2])))
            spazio = fonti.liberi - sum(len(nome) + 14 for _, nome, _ in contenuti)
        for (s, nome, testo), quota in zip(contenuti, ripartisci([len(c[2]) for c in contenuti], spazio)):
            fonti.aggiungi(nome, testo, tetto=quota)
        return
    # Prima le sezioni con passi o consegne, poi quelle più vicine alla domanda.
    def peso(coppia):
        indice_sezione, s = coppia
        istruzioni = bool(s["passi"]) + bool(re.search(r"come|istruzion|passi|cosa fare|consegn|svolgere", s["titolo"], re.I))
        vicinanza = len(query & termini(s["titolo"] + " " + testo_sezione(s)))
        return (-(2 * istruzioni + vicinanza), indice_sezione)
    for _, s in sorted(sorted(altre, key=peso)[:6], key=lambda coppia: coppia[0]):  # scelte per peso, date in ordine
        fonti.aggiungi(f"{titolo} · {s['titolo'] or 'Introduzione'}", testo_sezione(s), file, s["ancora_link"],
                       visibile(s), tetto=int(fonti.budget * 0.35))
    if not comandi:
        for voce in pagina["comandi"]:
            fonti.aggiungi(f"Comando «{voce['comando']}» · {titolo}", voce["spiegazione"])


def materiali_richiesti(indice, scheda, domanda):
    """Dalla scheda di una UDA, i materiali del tipo o livello chiesto (al massimo due)."""
    if scheda.get("scheda") not in {"uda", "argomento"}:
        return []
    filtri = []
    if re.search(r"dispens|teoria|da studiare|pdf|word", domanda, re.I):
        filtri.append(lambda c, n: c.get("tipo") in {"download", "dispensa", "teoria"} or not n.endswith(".html"))
    if re.search(r"laborator", domanda, re.I):
        filtri.append(lambda c, n: c.get("tipo") == "laboratorio")
    if LIVELLO.search(domanda):
        filtri.append(lambda c, n: c.get("livello") in {"semplificato", "intermedio"})
    scelti = []
    for nome in scheda.get("materiali", []):
        luoghi = [c for c in indice.risorse.get(nome, {}).get("collocazioni", [])
                  if c.get("sezione") == scheda.get("sezione_catalogo") and c.get("argomento") == scheda.get("argomento")]
        if luoghi and all(any(f(c, nome) for c in luoghi) for f in filtri):
            scelti.append(nome)
    return scelti[:2] if filtri else []


def seleziona(domanda, pagina, cronologia, indice, budget, sezione=None, vettore=None):
    """Sceglie le fonti. Restituisce (fonti, intestazione) o (None, motivo)."""
    fonti = Fonti(indice, budget)
    file = pagina_pubblica(pagina)
    file = file if file in indice.pagine else None
    nome_pagina = pagina_pubblica(pagina)
    sezione_corrente = indice.sezione_di(file, sezione)
    intestazione = []
    if file:
        luogo = indice.collocazione(file)
        intestazione.append(f"Pagina aperta: «{indice.titolo(file)}»" + (f" ({luogo})" if luogo else ""))
        if sezione_corrente is not None and indice.pagine[file]["sezioni"][sezione_corrente]["titolo"]:
            intestazione.append(f"Sezione corrente: «{indice.pagine[file]['sezioni'][sezione_corrente]['titolo']}»")
    elif nome_pagina:
        motivo = indice.esclusi.get(nome_pagina)
        if motivo == "verifica" or re.search(r"verific|sommativ", nome_pagina, re.I):
            intestazione.append("Pagina aperta: una verifica, il cui contenuto non è tra le fonti dell’assistente")
            fonti.aggiungi("Pagina di verifica", "Questa pagina è una verifica. L’assistente aiuta solo a muoversi nel sito "
                           "e non usa né commenta le domande o le risposte della verifica.", obbligatorio=True)
            fonti.aggiungi("Menu", next((s["testo"] for s in indice.schede(scheda="menu")), ""), "index.html", None, "Home")
            return fonti, intestazione
        archiviata = indice.archiviati.get(nome_pagina)
        if archiviata:
            intestazione.append("Pagina aperta: una versione archiviata")
            sostituto = archiviata.get("sostituito_da")
            if sostituto in indice.risorse:
                fonti.aggiungi("Versione archiviata", f"Questa pagina è una versione superata, conservata per rileggere "
                               f"lavori già fatti. La versione da usare è «{indice.titolo(sostituto)}».", sostituto,
                               None, obbligatorio=True)
                if CONTESTUALE.search(domanda):
                    contesto_pagina(fonti, indice, sostituto, None, domanda, aperta=False)
                    return fonti, intestazione
        else:
            intestazione.append("Pagina aperta: non leggibile dall’assistente. Non dire di che cosa parla.")

    anno = anno_della_domanda(domanda)
    uda = UDA.search(domanda)
    altro_luogo = bool(anno or uda)
    # Nelle pagine di una classe o di una sezione (quinto.html, laboratorio.html) quella è la sezione sottintesa.
    sezione_pagina = indice.sezione_della_pagina.get(file)
    if SU_ASSISTENTE.search(domanda):
        fonti.aggiungi("L’Assistente del Prof.", TESTO_ASSISTENTE, obbligatorio=True)
        if file:
            for voce in indice.pagine[file]["comandi"]:
                if voce["comando"] == "Assistente del Prof.":
                    fonti.aggiungi("Comando «Assistente del Prof.»", voce["spiegazione"])
        return fonti, intestazione
    if SOLUZIONI.search(domanda):
        fonti.aggiungi("Risposte di verifiche e compiti", TESTO_SOLUZIONI, obbligatorio=True)
    if RIPRESA.search(domanda) and "area_alunni.html" in indice.pagine:
        contesto_pagina(fonti, indice, "area_alunni.html", None, domanda, aperta=file == "area_alunni.html")
        return fonti, intestazione
    if not file and CONTESTUALE.search(domanda) and not altro_luogo and not fonti.pezzi:
        return None, intestazione  # mai un'altra pagina al posto di quella aperta
    if file and CONTESTUALE.search(domanda) and not altro_luogo:
        # Solo la pagina aperta, più la parola del glossario se la domanda la nomina.
        for estratto in indice.glossario(domanda):
            fonti.estratto(estratto)
        contesto_pagina(fonti, indice, file, sezione_corrente, domanda)
        return fonti, intestazione
    # Domande sulla struttura: classi, UDA e materiali di una UDA.
    schede = []
    if QUESTA_UDA.search(domanda) and file:
        posizione = indice.uda_della_pagina(file)
        if posizione:
            schede = indice.schede(sezione_catalogo=posizione[0], argomento=posizione[1])
    elif uda and (anno or file):
        sezione_anno = anno or sezione_pagina or (indice.uda_della_pagina(file) or (None,))[0]
        schede = [s for s in indice.schede(scheda="uda", uda=int(uda.group(1))) if s["sezione_catalogo"] == sezione_anno]
    elif (anno or sezione_pagina) and STRUTTURA.search(domanda):
        sezione_anno = anno or sezione_pagina
        # Con un tema (équipe, disabilità…) le schede delle UDA su quel tema; senza, il percorso dell'anno.
        tema = termini(domanda) - GENERICHE
        candidate = (indice.schede(scheda="uda", sezione_catalogo=sezione_anno)
                     + indice.schede(scheda="argomento", sezione_catalogo=sezione_anno))
        pertinenti = sorted(((3 * len(tema & termini(c["rif"]["sezione"])) + len(tema & termini(c["testo"])), n, c)
                             for n, c in enumerate(candidate)), key=lambda t: (-t[0], t[1]))
        schede = [c for punti, _, c in pertinenti if punti and punti == pertinenti[0][0]][:2]
        if not schede:
            schede = indice.schede(scheda="sezione", sezione_catalogo=sezione_anno) + candidate[:1]
    for scheda in schede:
        fonti.aggiungi(scheda["rif"]["sezione"] + f" · {indice.titolo(scheda['risorsa'])}", scheda["testo"],
                       scheda["risorsa"], scheda["rif"].get("ancora"), scheda["rif"]["sezione"], obbligatorio=True)
        for materiale in materiali_richiesti(indice, scheda, domanda):
            url = indice.url(materiale)
            if url and len(fonti.riferimenti) < 3:
                fonti.riferimenti.setdefault(url, indice.titolo(materiale))
    da_menu = bool(re.search(r"\b(?:menu|naviga\w*|dove trovo|come trovo|come arrivo|home)\b", domanda, re.I))
    if da_menu and not schede:
        for scheda in indice.schede(scheda="menu"):
            fonti.aggiungi("Menu del sito", scheda["testo"], "index.html", None, "Home")
    if not schede and not altro_luogo and not fonti.pezzi and not termini(domanda) - VAGHE:
        # «E poi?», «Puoi farmi un esempio?»: si resta sulla pagina aperta, con la domanda di prima.
        if not file:
            return None, intestazione
        contesto_pagina(fonti, indice, file, sezione_corrente, f"{domanda} {cronologia[-1]}" if cronologia else domanda)
        return fonti, intestazione
    for estratto in indice.glossario(domanda):
        fonti.estratto(estratto)
    if file and not schede and not altro_luogo and not da_menu and not sezione_pagina:
        # Una domanda sul tema si risponde prima di tutto con ciò che dice la pagina aperta.
        for i in indice.sezioni_pertinenti(file, domanda):
            s = indice.pagine[file]["sezioni"][i]
            fonti.aggiungi(f"Pagina aperta · {indice.titolo(file)} · {s['titolo'] or 'Introduzione'}", testo_sezione(s), file,
                           s["ancora_link"], "Questa pagina" + (f" · {s['titolo']}" if s["titolo"] else ""),
                           tetto=int(budget * 0.35))
    query = domanda if len(termini(domanda)) >= 3 or not cronologia else f"{domanda} {cronologia[-1]}"
    ammesse, limite = None, 4
    if schede:
        # Le domande su classe o UDA restano dentro quella classe o UDA.
        ammesse = {m for s in schede for m in s.get("materiali", [])} or {
            n for n, r in indice.risorse.items()
            if any(c.get("sezione") == schede[0]["sezione_catalogo"] for c in r.get("collocazioni", []))}
        limite = 2
    for estratto in indice.ibrida(query, file, vettore, livello=bool(LIVELLO.search(domanda)), limite=limite, ammesse=ammesse):
        if not any(estratto["testo"][:200] in pezzo for pezzo in fonti.pezzi):
            fonti.estratto(estratto)
    if not fonti.pezzi:
        return None, intestazione
    return fonti, intestazione


URL_TESTO = re.compile(r"https?://\S+|(?<![\w«])/?(?:[\w%-]+/)*[\w%-]+\.(?:html|pdf|docx|pptx)(?:#[\w=:-]+)?", re.I)


def ripulisci_collegamenti(testo, consentiti):
    """Toglie dal testo gli indirizzi non verificati: i collegamenti validi stanno sotto la risposta."""
    permessi = {unquote(u).lstrip("/") for u in consentiti}

    def sostituisci(trovato):
        valore = unquote(trovato.group(0)).lstrip("/")
        return trovato.group(0) if valore in permessi else ""
    pulito = URL_TESTO.sub(sostituisci, testo)
    return re.sub(r"[ \t]{2,}", " ", re.sub(r"\(\s*\)|\[\s*\]", "", pulito)).strip()


class Incorporatore:
    """Vettore BGE-M3 della domanda; se il servizio non risponde si usa solo la ricerca per parole."""

    def __init__(self, config):
        self.config = config
        self.sospeso_fino = 0.0
        self.cache = {}
        self.blocco = threading.Lock()

    def __call__(self, testo):
        if not self.config or time.monotonic() < self.sospeso_fino:
            return None
        chiave = testo.strip().casefold()
        with self.blocco:
            if chiave in self.cache:
                return self.cache[chiave]
        corpo = {"model": self.config["modello"], "input": [testo[:1000]], "keep_alive": "10m"}
        try:
            richiesta = Request(self.config["ollama"] + "/api/embed", json.dumps(corpo).encode(),
                                {"Content-Type": "application/json"})
            with _http.open(richiesta, timeout=self.config.get("timeout", 4)) as risposta:
                vettore = json.load(risposta)["embeddings"][0]
        except (OSError, ValueError, KeyError, IndexError):
            self.sospeso_fino = time.monotonic() + 60
            print("BGE-M3 non disponibile: per un minuto solo ricerca per parole chiave.", flush=True)
            return None
        norma = math.sqrt(sum(x * x for x in vettore)) or 1.0
        vettore = [x / norma for x in vettore]
        with self.blocco:
            if len(self.cache) > 512:
                self.cache.clear()
            self.cache[chiave] = vettore
        return vettore


def ripulisci_forma(testo):
    """Il riquadro mostra testo, elenchi e **grassetto**: i titoli Markdown diventano righe in grassetto."""
    righe = []
    for riga in testo.split("\n"):
        titolo = re.match(r"^\s*#{1,6}\s+(.*?)\s*#*\s*$", riga)
        if titolo:
            riga = f"**{titolo.group(1).replace('**', '')}**"
        elif re.fullmatch(r"\s*(?:-{3,}|\*{3,}|_{3,})\s*", riga):
            continue
        # Il corsivo con un asterisco non si vede: resta il testo.
        righe.append(re.sub(r"(?<![\*\w])\*(?![\s\*])([^\*\n]+?)(?<!\s)\*(?![\*\w])", r"\1", riga))
    return "\n".join(righe).strip()


def con_pagina_aperta(indice, pagina, vive):
    """L'indice con la pagina aperta: se non la conosce la legge dal sito, senza mai sostituirla."""
    nome = pagina_pubblica(pagina)
    if not nome or nome in indice.pagine or nome in indice.archiviati or vive is None:
        return indice
    motivo = indice.esclusi.get(nome)
    if motivo and not motivo.startswith("non collegato"):
        return indice
    esito = vive(nome)
    if esito.pagina:
        return indice.con_pagina(nome, esito.pagina, esito.risorsa)
    return indice.con_esclusa(nome, esito.motivo)


def genera_risposta(domanda, pagina, cronologia, indice, config, sezione=None, fonti_estese=True, incorpora=None, vive=None):
    """Risposta del tutor. Senza istruzioni valide solleva ErroreConfigurazione e non genera nulla."""
    tutor_config.messaggi(config, "")  # rifiuta subito se le istruzioni mancano
    if MALESSERE.search(domanda):
        # Nessun modello e nessuna fonte: una risposta fissa che indirizza a persone vere.
        return {"risposta": RISPOSTA_MALESSERE, "fonti": []}
    indice = con_pagina_aperta(indice, pagina, vive)
    vettore = incorpora(domanda) if incorpora and indice.matrice is not None else None
    fonti, intestazione = seleziona(domanda, pagina, cronologia, indice, tutor_config.budget_fonti(config), sezione, vettore)
    if fonti is None and any(voce.startswith("Pagina aperta: non leggibile") for voce in intestazione):
        return {"risposta": RISPOSTA_NON_LETTA, "fonti": []}
    if fonti is None:
        return {"risposta": "Non ho trovato un passaggio adatto nei materiali pubblici. Indica la classe, l'unità "
                            "o il titolo della lezione.", "fonti": []}
    contenuto = "\n".join(intestazione + ["FONTI"] + fonti.pezzi + [
        f"Domande precedenti: {'; '.join(cronologia) if cronologia else 'nessuna'}",
        f"Domanda attuale: {domanda}",
    ])
    testo = tutor_config.chat(config, contenuto)
    riferimenti = list(fonti.riferimenti.items())
    if not fonti_estese:
        # Contratto precedente del sito: solo pagine HTML, senza ancore.
        semplici = {}
        for url, titolo in riferimenti:
            base = url.split("#", 1)[0]
            if base.endswith(".html") and base not in semplici:
                semplici[base] = titolo.split(" · ")[0]
        riferimenti = list(semplici.items())
    testo = ripulisci_forma(ripulisci_collegamenti(testo, [u for u, _ in riferimenti]) or testo)
    return {"risposta": testo, "fonti": [{"titolo": t[:470], "url": u} for u, t in riferimenti[:3]]}


def richiesta_valida(dati, indice=None):
    """Domanda, pagina, cronologia ed eventuale sezione; None se non validi."""
    try:
        domanda = dati["domanda"].strip()
        pagina = dati["pagina"]
        cronologia = dati.get("cronologia", [])
        sezione = dati.get("sezione")
    except (KeyError, AttributeError, TypeError):
        return None
    if (not 0 < len(domanda) <= 400 or not pagina_pubblica(pagina)
            or not isinstance(cronologia, list) or len(cronologia) > 2
            or any(not isinstance(item, str) or len(item) > 400 for item in cronologia)):
        return None
    if sezione is not None and (not isinstance(sezione, str) or not ID_SICURO.fullmatch(sezione)):
        sezione = None
    return domanda, pagina, cronologia, sezione


class ServerTutor(ThreadingHTTPServer):
    request_queue_size = 32


class SitoTutor(SimpleHTTPRequestHandler):
    def __init__(self, richiesta, indirizzo, server):
        super().__init__(richiesta, indirizzo, server, directory=str(server.radice))

    def end_headers(self):
        # L'anteprima non invia richieste di accesso o salvataggio ai servizi del sito pubblico.
        self.send_header("Content-Security-Policy", "connect-src 'self'; form-action 'self'")
        super().end_headers()

    def log_message(self, formato, *argomenti):
        # Le domande e le pagine visitate non entrano nei registri del tutor.
        pass

    def translate_path(self, path):
        return super().translate_path(percorso(path))

    def list_directory(self, path):
        self.send_error(404)
        return None

    def send_head(self):
        elementi = PurePosixPath(percorso(self.path)).parts
        if any(parte.startswith(".") or parte == "riservato" for parte in elementi):
            self.send_error(404)
            return None
        return super().send_head()

    def json(self, stato, payload):
        dati = json.dumps(payload, ensure_ascii=False).encode()
        self.send_response(stato)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(dati)))
        self.end_headers()
        self.wfile.write(dati)

    def do_POST(self):
        if urlsplit(self.path).path not in {"/api/tutor", "/api/tutor.php"}:
            return self.json(404, {})
        origine = self.headers.get("Origin")
        if origine and origine not in self.server.origini:
            return self.json(403, {})
        try:
            n = int(self.headers.get("Content-Length", "0"))
            if not 0 < n <= 8192:
                return self.json(400, {})
            valida = richiesta_valida(json.loads(self.rfile.read(n)))
        except ValueError:
            return self.json(400, {})
        if valida is None:
            return self.json(400, {})
        if not self.server.posti.acquire(blocking=False):
            return self.json(429, {})
        try:
            domanda, pagina, cronologia, sezione = valida
            return self.json(200, genera_risposta(domanda, pagina, cronologia, self.server.indice, self.server.config,
                                                  sezione, incorpora=self.server.incorpora, vive=self.server.vive))
        except ErroreConfigurazione as errore:
            print(f"Errore di configurazione: {errore}", flush=True)
            return self.json(503, {})
        except (OSError, ValueError, KeyError, TypeError):
            return self.json(502, {})
        finally:
            self.server.posti.release()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("sito", type=Path, help="Cartella site/ di un'esportazione Aruba.")
    parser.add_argument("--indice", type=Path, help="Indice preparato (predefinito: costruito dall'esportazione).")
    parser.add_argument("--config", help="Configurazione del modello (predefinita: tutor/modello.json).")
    parser.add_argument("--porta", default=8422, type=int)
    args = parser.parse_args()
    try:
        config = tutor_config.carica(args.config)
    except ErroreConfigurazione as errore:
        raise SystemExit(f"Errore di configurazione: {errore}")
    with ServerTutor(("127.0.0.1", args.porta), SitoTutor) as server:
        server.radice = args.sito.resolve()
        server.config = config
        server.indice = IndiceTutor.da_cartella(args.indice) if args.indice else IndiceTutor.da_release(args.sito)
        server.vive = PagineVive()
        server.incorpora = Incorporatore(config.get("embedding"))
        server.posti = BoundedSemaphore(config["concorrenti"])
        server.origini = {f"http://{host}:{args.porta}" for host in ("127.0.0.1", "localhost")}
        print(f"Assistente del Prof. su http://127.0.0.1:{args.porta}/ · modello {config['modello']} · istruzioni "
              f"{config['istruzioni']['versione']} · {len(server.indice.estratti)} estratti", flush=True)
        server.serve_forever()


if __name__ == "__main__":
    main()
