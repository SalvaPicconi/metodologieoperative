# Assistente del Prof. (già Tutor del Prof.) — istruzioni, indice e servizio sul Mac

Il Tutor orienta gli alunni nel sito, spiega i materiali pubblici e guida nell'uso della pagina aperta.
Il sito (Aruba) raccoglie le domande in coda; il Mac le ritira con HTTPS firmato, cerca nelle fonti
pubbliche e risponde con Ollama su loopback. Questo file non va online: i `.md` della radice e la cartella
`tutor/` sono esclusi dall'esportazione Aruba.

## Che cosa sta dove

| File | Ruolo |
|---|---|
| `tutor/istruzioni.md` | **Fonte canonica** di identità, comportamento e regole. Versionata (`versione:` in testa). |
| `tutor/modello.json` | Nome del modello, porta Ollama, opzioni, BGE-M3 e GLM-OCR. Separato dalle istruzioni. |
| `tutor/comandi.json` | Comportamenti pubblici dei pulsanti definiti in JavaScript (per «Perché il pulsante non si attiva?»). |
| `scripts/tutor_config.py` | Carica e valida configurazione e istruzioni; cambio e ripristino del modello. |
| `scripts/tutor_indice.py` | Indice pubblico da un'esportazione Aruba; attivazione e ripristino. |
| `scripts/tutor_locale.py` | Ricerca (pagina aperta, catalogo, parole chiave + BGE-M3) e generazione; anteprima locale. |
| `scripts/tutor_pagina.py` | Legge dal sito la pagina aperta quando l'indice non la conosce ancora, con gli stessi divieti dell'indice. |
| `scripts/tutor_worker.py` | Ritira la coda Aruba, risponde, ricarica a caldo configurazione e indice, tiene l'indice allineato al sito. |
| `scripts/tutor_aruba.php` | Coda pubblicata come `/api/tutor.php` (contratto 2). |
| `assets/tutor-del-prof.js` | Widget, visibile in ogni pagina: senza accesso invita a entrare con classe e codice; con l'accesso invia domanda, percorso, due domande precedenti e l'id della sezione visibile. |
| `scripts/test_tutor.py` | Collaudo con dati fittizi: Ollama finto, PHP reale (`php -S`), worker reale. |

### Istruzioni sempre presenti

Ogni richiesta a Ollama è costruita da `tutor_config.messaggi()`: il primo messaggio è **sempre** il
testo di `tutor/istruzioni.md` come `system`, al primo messaggio come dopo una riapertura o un cambio di
modello. Non dipende da Open WebUI, dal Modelfile né dalla memoria della chat (ogni richiesta è autonoma).
Il servizio si rifiuta di generare se istruzioni o configurazione mancano o sono incomplete:
all'avvio esce con codice **78** e il messaggio `Errore di configurazione: …`; se un file si rompe dopo
l'avvio, resta in uso l'ultima versione valida e il registro lo dice.
Per cambiare il comportamento si modifica `tutor/istruzioni.md` (aggiornando `versione:`) con un commit:
le frasi obbligatorie elencate in `REGOLE_OBBLIGATORIE` non si possono togliere.

## Comandi sul Mac

Si lavora nella copia del repository usata dal servizio (di seguito `$REPO`). I dati del tutor (indici)
stanno in `~/.tutor-del-prof/` (`--dati` o `TUTOR_DATI` per cambiarla).

### Cambiare solo il modello

```sh
cd "$REPO"
python3 scripts/tutor_config.py mostra                       # modello, istruzioni (versione e impronta), porte
python3 scripts/tutor_config.py verifica --modello NUOVO     # installato? rispetta il comportamento?
python3 scripts/tutor_config.py cambia-modello NUOVO         # solo se le prove passano; salva il precedente
python3 scripts/tutor_config.py ripristina                   # torna al modello precedente
```

`cambia-modello` controlla che il modello sia installato nell'Ollama del tutor e lo prova con le
**stesse istruzioni di sistema** (identità, consegna non svolta, stato del lavoro non noto, nessun
indirizzo inventato). Se una prova fallisce la configurazione non cambia. Il worker usa il nuovo modello
entro 30 secondi, senza riavvio. La copia precedente resta in `tutor/modello.json.precedente`.
Se il nuovo modello richiede più contesto, si alza `opzioni.num_ctx` nello stesso file: lo spazio per le
fonti si ricalcola da solo.

### Come l'assistente sa in che pagina è l'alunno (26/12/2026)

Il 26/12/2026 il titolare ha segnalato che nella teoria sulla ricerca qualitativa (quinta, UDA 13) l'assistente
spiegava un'attività di quarta. L'indice era fermo al 16/12, la pagina era del 24: il codice, non trovandola,
cercava «argomento di questa pagina» in tutto il sito e dava al modello il risultato. Regole nate da lì:

1. **La pagina aperta non si sostituisce mai.** Se è nell'indice si usa quella; se è nuova si legge dal sito;
   se non si può leggere l'assistente lo dice (`RISPOSTA_NON_LETTA`), senza chiamare il modello.
2. **Domande sulla pagina = solo la pagina** (più la parola del glossario, se nominata). Anche «E poi?» e «Mi fai un
   esempio?» restano lì; una domanda sul tema parte dalle sue sezioni e poi cerca altrove.
3. **«Spiegami la pagina»** dà al modello un assaggio di ogni parte, in ordine; «Cosa devo fare qui?» i passi.
   Il riquadro «Obiettivi di apprendimento» e la bibliografia non contano come sezione corrente né come fonti.
4. Nel riquadro ogni messaggio ricorda la sua pagina: cambiandola compare «Ora sei in…» e le domande fatte altrove
   non accompagnano più quelle nuove.

`PaginaGiusta` in `test_tutor.py` prova queste regole su **tutte** le pagine indicizzate.

### L'indice si aggiorna da solo

Ogni 15 minuti (`TUTOR_SINCRONIA`, in secondi; 0 lo spegne) il worker lancia `tutor_indice.py sincronizza`: se la cima del
ramo Aruba è cambiata ed è già servita dal sito, rifà e attiva l'indice, ricalcolando solo i testi cambiati. L'ultimo
esito sta in `~/.tutor-del-prof/sincronia.json` e nel registro del worker. Se qualcosa va storto resta l'indice precedente
e la lettura dal sito copre le pagine nuove. A mano, quando serve:

```sh
python3 scripts/tutor_indice.py aggiorna --repo "$REPO"      # cima remota del ramo Aruba → esporta → prepara → attiva
```

Equivale a:

```sh
python3 scripts/package_aruba.py --output /tmp/release-NUOVA          # cartella nuova
python3 scripts/tutor_indice.py prepara --release /tmp/release-NUOVA  # non tocca il servizio
python3 scripts/tutor_indice.py attiva                                # solo se il sito servito coincide
python3 scripts/tutor_indice.py stato
```

`prepara` controlla che `site/` coincida con gli hash di `release.json`, estrae i testi (OCR con GLM-OCR
sulle pagine PDF senza testo), calcola i vettori BGE-M3 e scrive `indice.json`, `vettori.f32`,
`copertura.json` e il sigillo `PRONTO` in `~/.tutor-del-prof/indici/<commit>-<data>/`.
`attiva` confronta gli hash dei file serviti da www.metodologieoperativessas.it (home, catalogo, widget,
area alunni e un campione di pagine) con quelli della release: se il sito non è ancora quella revisione,
l'indice **non** si attiva. Il worker lo carica entro 30 secondi; restano l'indice precedente e i tre più
recenti. Opzioni: `--senza-vettori` (solo parole chiave), `--senza-ocr`.

### Tornare indietro

```sh
python3 scripts/tutor_indice.py ripristina                   # indice precedente
python3 scripts/tutor_config.py ripristina                   # modello precedente
```

Per il codice: si riporta la copia `$REPO` del Mac alla revisione precedente (`git checkout <commit>`)
e si riavvia il LaunchAgent; il sito si ripristina come da `ARUBA.md` («Ripristino»). Il worker nuovo
funziona anche con il PHP precedente (contratto 1: cita solo pagine HTML senza ancore) e il PHP nuovo
accetta il worker precedente.

### LaunchAgent `it.picconi.ai.tutor.aruba`

Argomenti del worker dopo questo rilascio:

```
python3 $REPO/scripts/tutor_worker.py --chiave <chiave privata> \
  --indice ~/.tutor-del-prof/indici/attivo --config $REPO/tutor/modello.json
```

`--ollama` non serve più (la porta sta in `modello.json`); se resta, deve coincidere con la configurazione.
`--sito <esportazione>` resta disponibile: costruisce l'indice in memoria, senza vettori.
Ollama resta su loopback: `tutor_config` rifiuta indirizzi diversi da `127.0.0.1`/`localhost`.

## Che cosa entra nell'indice

Semi: menu e alias di `scripts/nav.py` (senza il livello Docente), catalogo `materiali.json`, percorsi di
`programmi-percorsi.json`. Poi i link statici delle sole pagine incluse. Una risorsa compare una volta,
con tutte le sue collocazioni (anno, sezione trasversale, UDA, tipo, livello).

- **HTML**: `pubblico_per_tutor()`; esclusi verifiche, pagine riservate, versioni archiviate, materiali
  con «docente» nel titolo a catalogo. Il testo dei campi (`textarea`, valori) non si legge mai: restano
  etichette, consegne, passi, criteri, testo dei pulsanti e link.
- **Allegati** (PDF, Word, slide, trascrizioni `.vtt/.srt`): primo filtro `allegato_pubblico_per_tutor()`
  in `package_aruba.py` (niente verifiche, soluzioni, correzioni, chiavi, archivi, fonti docente,
  `NON_PUBBLICATI`); poi entrano solo se stanno nel catalogo pubblico o sono collegati da una pagina
  inclusa. La sola presenza nell'esportazione non basta.
- **Pagine anno**: gli argomenti nascono in JavaScript; ancore `#arg-…` e contenuti vengono dal catalogo.
- `copertura.json` elenca risorse incluse, escluse (con motivo) e fallite.
- **Glossario**: le parole dell'array `VOCI` di `glossario.html` entrano una per una («Glossario · Presa in
  carico»), con definizione, anno ed esempio.

### Domande con fonti o risposte fisse (`tutor_locale.py`)

- «Chi sei», «cosa puoi fare»: la scheda `TESTO_ASSISTENTE`, senza materiali.
- Richieste di risposte o svolgimento di verifiche e compiti: la scheda `TESTO_SOLUZIONI` in testa alle fonti.
- Malessere in prima persona («mi sento giù», «non ce la faccio più», bullismo, farsi del male):
  `RISPOSTA_MALESSERE`, scritta e fissa, senza modello. Rimanda a un adulto di fiducia, al 112 e al 19696.
- Nelle pagine di una classe o sezione (`quinto.html`, `laboratorio.html`) una domanda su «UDA 9», sull'ordine
  o su un tema resta in quella classe; con un tema (équipe, disabilità) vince la UDA che lo ha nel titolo.

## Contratto widget → PHP → worker

- Widget → PHP: `domanda`, `pagina` (solo percorso), `cronologia` (max 2), `sezione` facoltativa
  (`^[A-Za-z][A-Za-z0-9_:-]{0,63}$`, id dell'elemento strutturale visibile). Niente DOM, campi, cookie o codici.
- Il worker accetta la sezione solo se è un id reale della pagina nell'indice.
- Worker → PHP: fonti `/percorso.html`, `/percorso.html#ancora`, `/doc.pdf#page=N`, `.docx`, `.pptx`;
  il PHP accetta solo file esistenti nel sito, fuori da `api/`, cartelle nascoste, pagine riservate e
  `NON_PUBBLICATI`. `prendi` e `verifica` rispondono `contratto: 2`.

## Tempi

`timeout` in `modello.json` (85 s) deve restare sotto `assegnata_fino` di `tutor_aruba.php` (95 s), altrimenti il sito
riassegna la domanda mentre il modello risponde ancora. A freddo il modello si carica in circa 12 secondi; una domanda
da sola richiede circa 9 secondi, cinque insieme 25–35.

## Collaudo

```sh
python3 scripts/test_tutor.py       # ~60 s: istruzioni, pagina aperta, catalogo, OCR, PHP, worker, 10 domande
```
