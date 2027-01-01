# Sito Metodologie Operative — note di progetto

Sito statico pubblicato su **Aruba**: https://www.metodologieoperativessas.it/ (Hosting Basic Linux).
GitHub Pages è disattivato dal 23 ottobre 2026 e non va riattivato. Le fonti restano scritte per il
vecchio prefisso `/metodologieoperative/`: l'esportazione per Aruba adatta indirizzi e PWA.
In locale si serve dalla root: `preview_start` con la configurazione `static-site`
di `.claude/launch.json` (porta 8420).

Due dataset indipendenti:

- **`materiali.json`** — i materiali didattici per anno, letti da `materiali.js`.
  Si modifica a mano, seguendo `GUIDA-RAPIDA.txt`.
- **`programmi.json`** — la proposta di programmazione, **generata**: vedi sotto.

---

## Prima di lavorare: innesco e mappa del sito

Il punto di partenza di ogni lavoro sul sito, per Claude, ChatGPT/Codex e Qwen, è l'innesco nell'ecosistema del
titolare su Google Drive: `00_ECOSISTEMA_AI/20_DIDATTICA/SITO_METODOLOGIE_OPERATIVE/innesco-sito.md`. Accanto c'è
`mappa-sito.md`: per ogni UDA il progetto, le decisioni in sospeso e il prossimo passo. Alla fine del lavoro si
aggiorna la mappa e si rigenera la scheda dello stato con
`python3 scripts/cruscotto.py --scheda <cartella dell'innesco>/stato-sito.md`.
Che cosa c'è e che cosa manca lo dice sempre la dashboard, non la mappa. Chi non ha accesso a Drive lo dichiara e
segue questo file.

---

## Pubblicazione su Aruba

**Unire una PR in `main` non pubblica niente.** Il sito si aggiorna soltanto con il workflow
«Pubblica su Aruba» (`.github/workflows/aruba-deploy.yml`), che parte dai push sul ramo
`codex/aruba-metodologieoperativessas`. Il nome del ramo non lo riserva a Codex: chi ha il consenso
del titolare pubblica lì, Claude compreso. Su quel ramo stanno anche gli strumenti, assenti da `main`:
`ARUBA.md`, `scripts/package_aruba.py`, `scripts/deploy_aruba.py` e il workflow. Partendo da `main`,
le istruzioni complete si leggono con `git show origin/codex/aruba-metodologieoperativessas:ARUBA.md`.

Procedura per ogni revisione:

1. `git fetch origin`, poi un ramo proprio dalla **cima remota del ramo Aruba**: contiene revisioni e
   protezioni dei salvataggi già in produzione che `main` può non avere. Niente reset distruttivi,
   force-push o cancellazione di rami.
2. Solo la revisione approvata. Se il lavoro sta su `main`, si porta sul ramo Aruba soltanto quello,
   conservando tutta l'infrastruttura Aruba; non si sostituisce un ramo con l'altro.
3. Controlli: `python3 scripts/programmi.py check` e
   `python3 scripts/package_aruba.py --output <cartella-nuova>`; si confrontano gli hash di
   `release.json` con quelli della produzione: devono cambiare solo i file della revisione.
4. Pagine che salvano risposte: stessi `page-id`, percorso, nomi dei campi e funzioni di ripristino.
   Con dati simulati si provano accesso lento, salvataggio anticipato, riapertura e salvataggi vecchi.
5. Si pubblica solo la revisione concreta che il titolare ha approvato, nel momento che ha autorizzato,
   senza richiedere un consenso già dato. Si rifà `git fetch`, si controlla che la cima Aruba sia
   quella esaminata e sia antenata della revisione, poi un **push normale, non forzato**, sul ramo
   Aruba. Se il remoto è avanzato si integra e si ricontrolla, senza sovrascrivere.
6. Si verifica il run del workflow **per quello stesso commit** (REST:
   `GET /repos/SalvaPicconi/metodologieoperative/actions/workflows/aruba-deploy.yml/runs?head_sha=<sha>`;
   nel cloud `gh pr` e GraphQL possono essere bloccati, si usa `gh api` REST o gli strumenti GitHub
   della sessione). Poi HTTPS, hash dei file pubblici modificati contro `release.json` e prova nel
   browser. Un collaudo con la password docente si fa con il titolare, non si dichiara per deduzione.
7. La password FTP sta solo nel secret `ARUBA_FTP_PASSWORD` di GitHub Actions: non si chiede, non si
   legge, non si copia. Non si cambiano trigger, permessi o protezioni per far passare un rilascio.
8. Una riga in `REGISTRO.md` con commit e run del workflow.

**Consenso (decisione del titolare, 23/11/2026):** quello che il titolare chiede si fa e si pubblica su Aruba
al termine, senza chiedergli di nuovo il consenso né conferme intermedie. Fanno eccezione le verifiche, che vanno
online solo quando lo dice lui. Sul database si evitano i comandi che fanno chiedere conferma al connettore
(drop, delete): si usano `create or replace` e aggiornamenti mirati.

Se qualcosa blocca, si indicano operazione, errore esatto (senza credenziali) e rimedio minimo.

---

## Dashboard del sito (Area docente)

`dashboard-sito.html`, raggiungibile **solo dall'Area docente**, è l'indice del sito con lo stato di ogni UDA: teoria,
autoapprendimento, laboratorio, verifica. Ogni cosa che manca si apre come istruzione da copiare per l'assistente
(testi in `assets/dashboard-istruzioni.js`). Lo stato non si scrive a mano: `scripts/cruscotto.py` lo ricava dai file
e `package_aruba.py` lo rigenera a **ogni pubblicazione** in `api/cruscotto.php`, che risponde soltanto a una sessione
docente valida. Riepilogo dal terminale: `python3 scripts/cruscotto.py`.

- Una teoria è completa se nel catalogo ha tipo `teoria`, almeno una nota (`id="nota-N"`) e la «Bibliografia».
- Gli esercizi contano se la pagina è in `assets/verifiche-correzione.json`; se servono a più UDA risultano «in comune».
- Dove l'autoapprendimento è proprio della UDA, la dashboard segnala se manca la versione intermedia o semplificata
  (campo `livello` di `materiali.json`). È un promemoria: non rende incompleta la UDA.
- I punti che i file non possono rivelare stanno in `scripts/cruscotto-note.json`: si chiudono da soli quando il testo
  viene corretto. Un difetto trovato e non risolto si annota lì. Mai nomi, codici o dati di alunni: il repository è pubblico.

---

## Materiali nuovi da una fonte

Quando il docente consegna una fonte (pagine di un libro, un testo, appunti, un PDF) da trasformare in
attività, si segue **`.claude/skills/nuovo-materiale/SKILL.md`**: un pacchetto per UDA con spiegazione per la
LIM, esercitazioni con salvataggio in tre livelli, laboratorio con strumento Word e verifica (modello deciso dal
titolare il 25 ottobre 2026). La cartella `.claude` non va online: `package_aruba.py` la esclude.

---

## Registro dei lavori

Ogni sessione che cambia qualcosa nel sito lascia **una riga** in `REGISTRO.md`, in cima al mese
corrente: data, chi ha lavorato, che cosa è cambiato per chi usa il sito, commit. Brevissima: una o
due frasi, senza dettagli tecnici, che stanno già in git. La riga si scrive nello stesso commit del
lavoro, o subito dopo se serve l'hash; se in un giorno si fanno più cose distinte, una riga ciascuna.

---

## Gerarchia del sito

Tre livelli, in quest'ordine, sia in home sia nel menu:

0. **I miei lavori** (`area_alunni.html`) — voce fissa subito dopo Home (`IN_EVIDENZA` in `scripts/nav.py`),
   l'ingresso degli alunni ai propri lavori; in home resta anche il riquadro in testa (4 dicembre 2026);
1. **Le classi** — `biennio.html`, `terzo.html`, `quarto.html`, `quinto.html`, direttamente nella barra;
2. **Metodi e laboratori** (tendina) — laboratorio, lezioni partecipate, peer tutoring, compresenza,
   intelligenza artificiale, educazione civica, orientamento, glossario;
3. **Docente** (tendina) — area docente, programmi SSAS, programmazione individuale, programmazione
   condivisa (`programmi-carola.html`). Correzione verifiche e compiti e valutazione artefatti si aprono
   **solo dall'Area docente**, fuori da menu e home (decisione del titolare, 24 dicembre 2026). La pagina
   `anno-di-prova.html` resta nel sito ma fuori da menu e home (24 ottobre 2026).

Ogni pagina anno elenca **tutti** i materiali delle sue UDA, anche quelli che vivono in una sezione
trasversale (Laboratorio, Intelligenza artificiale, Compresenza): in `materiali.json` la stessa voce si
ripete nella sezione dell'anno con l'argomento `uda-<anno>-<n>`, senza copiare né spostare il file.
Nel biennio i titoli degli argomenti cominciano con «1ª ·» o «2ª ·».

La home mostra **solo le voci da aprire**, negli stessi tre livelli e nello stesso ordine del menu,
con al più una riga breve sotto ciascuna: niente descrizioni lunghe, niente riquadri speciali. Una pagina nuova si aggiunge prima in `LIVELLI`.

Testata, menu e briciole **non si modificano a mano**: si cambia `LIVELLI` (e `ALIAS` per le
sottopagine, come `lab_infanzia.html`) in `scripts/nav.py` e si lancia `python3 scripts/nav.py`,
che riscrive in tutte le pagine la testata, il `<nav>`, le briciole «Home › livello › pagina» con la
voce precedente e la successiva, e il richiamo ad `assets/nav.js` (menu nei telefoni).

La veste grafica è **quella del video promozionale** (decisione del titolare, 5 dicembre 2026): testata, menu e
piede scuri — raggiera blu notte `#17385a` e prugna `#2a1034`, barra `#031624` con la linea rosa —, il rosa del logo
SSAS `#ec166c` per barre, dischi e pillole, `#d6105f` per testi e pulsanti a pillola (leggibile), `#ff86b4` per le
parole chiave sul fondo scuro; fondo `#f5f6fa` e superfici bianche per i contenuti. Un solo carattere, **Inter**
(ExtraBold per i titoli), servito da `assets/inter-fonts/`. È fissata nei token di `:root` e nelle sezioni «Veste
editoriale» e «Veste del video» in fondo a `style.css`; DM Serif e DM Sans restano solo nelle pagine di attività
che li dichiarano da sé.

Le parole della materia si definiscono in un posto solo, `glossario.html` (array `VOCI`): quando
una pagina usa un termine nuovo o ne cambia la spiegazione, si aggiorna anche il glossario, con
l'anno in cui il termine si incontra per la prima volta.

Ogni pagina anno segue lo stesso ordine: **materiali per argomento → verifiche → programma
dell'anno → fine anno → annotazioni** (queste ultime chiuse di default).

### Materiali: il campo `argomento`

In `materiali.json` ogni materiale di una sezione anno porta `argomento`, l'id di un nucleo
elencato sotto la chiave `argomenti` della stessa sezione, che ne fissa ordine, titolo e descrizione:

```json
"argomenti": { "terzo": [ { "id": "uda-3-3", "titolo": "Le figure professionali e l'équipe multiprofessionale",
                            "descrizione": "...", "alias": ["equipe"] } ] }
```

Nelle pagine anno **ogni argomento è una UDA del programma** (decisione del titolare, 25 ottobre 2026):
id `uda-<anno>-<n>`, titolo e descrizione copiati da `programmi-src/` (titolo, `sintesi`), stesso ordine
dei programmi; nel biennio prima le UDA di prima, poi quelle di seconda. In pagina ogni UDA è **un unico
contenitore**: il titolo della UDA in alto, senza numero, e sotto, nello stesso riquadro, i contenuti e le
attività (classe `mat-gruppo--titolato`). Il numero non si ripete nel titolo: sta già nella riga
«Nel programma» di ogni scheda.
Un materiale usato da più UDA sta nella prima che lo usa (`materiali-curricolo.json` dice quali).
Se una UDA cambia titolo o numero, si aggiorna anche qui. Fanno eccezione i blocchi che coprono l'anno
intero (`ripasso`) e i materiali di un altro anno da riprendere (`ripresa`), che stanno in fondo.
`alias` conserva i vecchi id come ancore (`#arg-welfare`), perché le pagine dei materiali vi rimandano.

Dentro un argomento le schede vanno teoria → dispensa → attività → compito di realtà.
Le verifiche (`"tipo": "verifica"`) non hanno argomento: stanno nel loro blocco, per quadrimestre.
**Ciò che è vuoto non compare**: né argomenti senza materiali, né categorie o quadrimestri vuoti.
Un materiale senza argomento finisce in «Altri materiali»: è il segnale che manca l'aggancio.
Niente segnaposto: un file di esempio non va in `materiali.json`.

La sezione **Laboratorio** è divisa per classe e per UDA (decisione del titolare, 24 dicembre 2026): `laboratorio.html`
mostra i tasti delle classi (prima e seconda sotto «Biennio»), `?classe=3` le card delle UDA, `?uda=uda-3-5` le attività.
In `materiali.json` ogni voce porta come `argomento` l'id della UDA; `percorso-quinta` è l'unico percorso senza UDA.

Lo stesso schema vale per la sezione **Peer tutoring** (argomenti propri in
`materiali.json`). Una sottopagina del sito, come `lab_dipendenze.html`, si elenca con
`"tipo": "laboratorio"`: si apre nella stessa scheda, con il bottone «Entra». Le sottopagine dei
laboratori hanno il link «← Laboratorio» in testa. Diari e annotazioni stanno sempre in fondo, chiusi.

### Versioni differenziate e archivio

- `"livello": "semplificato"` marca la versione per il sostegno (etichetta verde), `"intermedio"`
  quella a difficoltà media. Si tengono sempre: compaiono subito dopo la versione completa.
- Un doppione **non si cancella**: la voce si sposta sotto la chiave `archivio` di `materiali.json`
  con `motivo` e `sostituitoDa`, e il file resta dov'è (conserva i salvataggi degli studenti).
  I file non HTML superati vanno nella cartella `archivio/`, spiegati in `archivio/LEGGIMI.md`.
- Criterio per scegliere fra due versioni piene sullo stesso argomento: resta la più strutturata
  (fasi, attività, verifiche intermedie); la teoria di riferimento resta se non è già dentro il percorso.

### Presentazione LIM delle teorie

Il tasto «Presentazione LIM» lo aggiunge `scripts/package_aruba.py` a tutte le pagine HTML con `"tipo": "teoria"` in
`materiali.json`: nelle fonti non c'è, si prova sull'esportazione. Script e stile sono `assets/presentazione-lim.js` e
`assets/presentazione-lim.css` (se cambiano, si alza il `?v=` in `package_aruba.py`). Lo script nasconde e mostra i blocchi
già in pagina, senza riscriverli: un componente nuovo della teoria si controlla anche in questa vista.

### Feedback anonimi sulle pagine

«Questa pagina ti è stata utile?» (richiesta del titolare, 2/1/2027) lo aggiunge `scripts/package_aruba.py` in fondo a tutte
le pagine per alunni e visitatori, compiti e verifiche compresi; restano fuori le pagine del docente (`con_feedback`).
Nelle fonti non c'è. `assets/feedback-pagina.js` sta in uno Shadow DOM, così i suoi campi non entrano nei salvataggi della
pagina; se cambia, si alza il `?v=` in `package_aruba.py`. Si salvano solo pagina, giudizio, commento e giorno: **mai**
classe, codice, sessione, ora o indirizzo di rete, e nessuna e-mail. I pareri si leggono solo dall'Area docente
(`assets/docente-feedback.js`). Schema e ragioni: `supabase/migrations/20270102120000_feedback_pagine.sql`.

### Salvataggio delle risposte degli studenti

Le risposte stanno nella tabella `progress` di Supabase, che **non si legge né si scrive direttamente**
dal sito: gli studenti passano da `progress_carica` e `progress_salva` (in `assets/progress.js`),
che toccano solo la riga di quel codice su quella pagina; il docente legge tutto solo con una
sessione ottenuta dalla password (`assets/docente-accesso.js`, funzioni `progress_docente_*` e
`stroop_docente_*`). Una pagina nuova con campi da salvare include `assets/progress.js` e
`assets/progress-global.js` con lo stesso `?v=`; una pagina che mostra le risposte della classe
include `assets/docente-accesso.js` e chiama `MODocente.chiama(...)`. Nel codice delle pagine non va
mai una password né la sua impronta. Schema e ragioni in `supabase/progress-protezione.sql`.
Gli abbinamenti dei codici alunni dell'Area docente («Verifica codici») stanno nella tabella privata
`docente_abbinamenti`, raggiungibile solo con le funzioni `docente_abbinament*` e la sessione docente:
valgono da ogni dispositivo (`supabase/docente-abbinamenti.sql`).
Il docente entra in «I miei lavori» di **qualsiasi classe dell'anno** con il codice di prova `picconis` e vede i
lavori come gli alunni (decisione del titolare, 16/12/2026): i codici di prova stanno in `private.alunni_codici_prova`,
non diventano profili automatici e non assorbono le grafie degli alunni
(`supabase/migrations/20261216090000_alunni_codice_prova_docente.sql`). Nel laboratorio di animazione il caso
scelto con il codice di prova occupa quel caso nella classe.

### Correzione nella pagina dell'attività

Verifiche e compiti elencati in `assets/verifiche-correzione.json` si correggono **nella pagina stessa
dell'attività** (decisione del titolare, 23 novembre 2026), con `assets/correzione-in-pagina.js`, incluso in
quelle pagine prima di `progress.js`. «Correggi» / «Apri la correzione» dell'Area docente e l'elenco di
`verifiche_correzione.html` aprono `<pagina>?docente=1&doc_class=…&doc_student=…&correzione=<id>`: le
risposte sono quelle esatte dell'elaborato (`verifiche_docente_apri`, anche degli anni passati, passate a
`progress.js` con `window.MOCorrezioneDati`), bloccate e mai salvate; sotto ognuna il commento del docente,
in testa punti, voto e commento finale. Tutto si salva da solo e **ogni correzione salvata è subito visibile
all'alunno**: non c'è «Mostra all'alunno» (decisione del titolare, 23/11/2026; `supabase/correzioni-sempre-visibili.sql`). L'alunno, da «I miei lavori» → «Vedi la correzione», apre la propria
pagina e trova i commenti sotto le risposte. Se una risposta non è un campo con `name`/`id` della pagina
(dati annidati, widget), la chiave `campi` della voce nel JSON dice dove sta (regola → selettore, con `$1`).
Regola del titolare (23/11/2026): **una risposta già corretta non si modifica più, quelle senza correzione
restano scrivibili**, e le risposte non date non si correggono. Nella vista alunno lo script chiude i campi
con commento e risposta; chi entra con classe e codice legge la correzione con `progress_correzione`
(`supabase/correzione-in-pagina.sql`). Come si correggono i compiti: `.claude/skills/correzione-compiti/SKILL.md`.
La vecchia vista a elenco resta con `verifiche_correzione.html?…&vista=elenco`.
**Dialogo sulla correzione** (richiesta del titolare, 19/12/2026): sotto ogni commento e sotto il commento finale
l'alunno trova «Commenta o chiedi una spiegazione». I messaggi stanno in `private.correzioni_dialogo`
(`supabase/migrations/20261219090000_correzioni_dialogo.sql`; funzioni `progress_dialogo*` con classe e codice,
`alunni_dialogo*` con «I miei lavori», `docente_dialog*` con la sessione docente). Sul Mac del titolare
`~/Servizi/ia-locale/correzioni/dialoghi.py` (avvio ogni 5 minuti, `it.picconi.ia-locale.dialoghi`) fa rispondere
subito il correttore automatico, con lo stile del professore e senza mai cambiare il voto, e avvisa il docente con una
notifica; il docente legge e risponde da «Domande degli alunni» nell'Area docente o nella pagina di correzione.

Ogni pagina nuova con risposte nasce agganciata (regola del 23/11/2026, passo 4b della skill
`nuovo-materiale`): voce nel JSON, script nella pagina, riga in `private.verifiche_elenco`
(`supabase/verifiche-elenco-aggiungi.sql`). `scripts/controlla_correzioni.py`, dentro `programmi.py check`,
blocca le pagine con risposte non agganciate. Dal 23/11/2026 sono agganciate tutte (33 pagine) e `da_agganciare`
è vuoto: resta solo come appoggio temporaneo, da svuotare.

### Verifiche protette da password

Le tre sommative e la verifica sull'IA tengono il testo **cifrato nella pagina**; la chiave e la password stanno
solo nel database (`supabase/migrations/20261224150000_verifiche_protette.sql`) e `assets/verifica-protetta.js`
apre la prova. Il docente apre, chiude e cambia password dall'Area docente («Apri e chiudi le verifiche»).
Il testo si modifica con `scripts/verifica_protetta.py`, lavorando fuori dal repository, che è pubblico: né testo
in chiaro, né chiave, né password vanno mai in un file del progetto. Una verifica nuova nasce così.

### Valutazione ponderata e monitoraggio

Pesi (1–3) e competenze delle attività valutate stanno in `programmi-src/valutazione-pesi.json` (griglia a sei
criteri approvata dal titolare il 18/12/2026); `scripts/valutazione.py`, dentro `programmi.py build|check`, genera
`valutazione-pesi.json` e l'avviso «Questa attività viene valutata» nelle pagine. I voti di laboratorio e le conferme
del Registro valutazioni stanno nelle tabelle private `valutazioni_laboratorio` e `valutazioni_registro`
(`supabase/migrations/20261218150000_valutazione_ponderata.sql`). I pesi migliorano con il **monitoraggio dei
pesi** (`monitoraggio/LEGGIMI.md`): a ogni giro di correzioni chi rivede osserva i sei criteri sul lavoro reale;
le differenze ripetute diventano proposte di nuovo peso, che si applicano solo se il titolare le accetta.
La cartella `monitoraggio/` non va online.

---

## Programmi

La pagina `programmi.html` presenta i **contenuti da trattare anno per anno**: moduli in
sequenza, ciascuno con le sue attività, la prova esperta di laboratorio e i materiali.

L'impianto curricolare resta disponibile ma **non è in primo piano**, perché appesantisce
la lettura di chi cerca semplicemente che cosa fare:

- il livello QNQ dell'anno è un badge accanto al titolo dell'anno, che linka alla scheda;
- l'interruttore **Mostra competenze** (spento di default) aggiunge il **cappello monografico**
  in testa a ogni UDA, i codici di competenza su ogni attività, il riepilogo «Competenze di
  indirizzo intercettate» in fondo a ogni modulo e i contatori di copertura;
- la vista **Per competenza** (C1 → C10, con gli anni in progressione QNQ) è il secondo
  bottone del toggle; lì la UDA compare sotto ogni competenza che intercetta, quindi il cappello
  per esteso non si ripete: al suo posto un'etichetta dice se quella competenza è il cappello
  della UDA o se la UDA la sfiora soltanto;
- schede dei livelli QNQ e impianto didattico stanno in fondo, sotto *Approfondimenti*, collassati.

Quando modifichi la pagina, tieni questa gerarchia: **prima i contenuti, il curricolo a richiesta.**

### Che cosa si modifica e che cosa no

| File | Si modifica? |
|---|---|
| `programmi-src/moduli-*.json` | **sì** — è il contenuto didattico |
| `programmi-src/modulo-tutela-minori.json` | **sì** — modulo alternativo del terzo anno |
| `programmi-src/impianto-didattico.json` | sì — metodologia, strumenti, verifiche, valutazione |
| `programmi-src/livelli-qnq.json` | **no**, salvo verifica normativa: i blocchi `descrittori` sono testo verbatim del D.I. 8 gennaio 2018 |
| `programmi-src/qnq-tabella-a.txt` | **no** — è il riscontro di fedeltà contro cui il build confronta i descrittori |
| `programmi-src/curricolo-ssas.json` | **no** — curricolo normativo, D.M. 92/2018 Allegato C |
| `programmi-src/competenze-trasversali.json` | **no** — competenze chiave europee, area generale ed educazione civica, verbatim |
| `programmi.json` | **no** — è generato, ogni modifica a mano viene sovrascritta |
| `materiali-curricolo.json` | **no** — generato dal build: per ogni file, le UDA che lo usano con il loro cappello |

### Comandi

```bash
python3 scripts/programmi.py build          # ricostruisce programmi.json dopo i controlli
python3 scripts/programmi.py check          # controlla senza scrivere
python3 scripts/programmi.py list           # moduli per anno e competenze ancora scoperte
python3 scripts/programmi.py nuovo-modulo --anno "Terzo anno"
```

`nuovo-modulo` stampa lo scheletro già tarato sul livello QNQ dell'anno, con
`provaEsperta` e `materiali` predisposti: non si può aggiungere un modulo senza la sua prova.

### Modello dati

Ogni modulo vive in `programmi-src/moduli-<anno>.json` sotto la chiave `moduli`:

```json
{
  "n": 3,
  "titolo": "...",
  "sintesi": "...",
  "contenuti": [
    { "attivita": "...",
      "agganci": [ { "competenza": "C1", "abilita": ["..."], "conoscenze": ["..."] } ] },
    { "attivita": "...", "aggancio": "trasversale", "nota": "perché sta fuori dal curricolo" }
  ],
  "provaEsperta": { "titolo": "", "compito": "", "contesto": "", "prodotto": "",
                    "durata": "", "modalita": "", "risorse": [], "imprevisto": "", "evidenze": [] },
  "focus": { "competenza": "C1", "abilita": ["..."], "conoscenze": ["..."], "nota": "..." },
  "materiali": [ { "titolo": "", "file": "materiali/..." } ]
}
```

Il campo `materiali` collega la UDA ai materiali del sito (percorso dalla radice, come in
`materiali.json`); il build controlla che ogni file esista e ne ricava `materiali-curricolo.json`,
che `materiali.js` usa per mostrare sotto ogni scheda delle pagine anno la riga chiusa «Nel programma»
con competenza intermedia, abilità e conoscenze della UDA. Un materiale nuovo si collega qui,
non si scrive il curricolo in `materiali.json`.

Dallo stesso file nasce, in testa a ogni pagina di attività, il riquadro chiuso **«Obiettivi di
apprendimento»** (competenza, abilità e conoscenze delle UDA che usano la pagina; decisione del titolare,
18 dicembre 2026). Non si scrive a mano: `python3 scripts/programmi.py build` lo aggiorna fra i segni
`<!-- obiettivi:inizio … -->` e `<!-- obiettivi:fine -->`, e `check` segnala le pagine non allineate.
Restano fuori verifiche e pagine riservate al docente (`ESCLUSE` in `scripts/obiettivi.py`). Per metterlo in
un punto preciso della pagina si scrive `<!-- obiettivi:qui -->`.

Il campo `competenze` del modulo **non si scrive**: lo calcola il build come unione
delle competenze delle sue attività. Il `focus` invece si scrive, ma solo nelle sue voci
essenziali: vedi *Il cappello monografico* più sotto.

`anno` è quello che si vede in pagina (Primo … Quinto); `periodo` è la chiave di
aggancio al curricolo, che tratta il biennio come periodo unico. Primo e secondo anno
condividono quindi `periodo: "Biennio"` e livello QNQ 2.

### Le quattro regole che il build fa rispettare

1. **Aggancio letterale.** Ogni abilità e ogni conoscenza citata da un'attività deve
   esistere alla lettera nel curricolo per quella competenza *e* quel periodo. Il messaggio
   di errore elenca le voci disponibili: si copiano da lì, non si riscrivono a memoria.
   Se un'attività non ha un aggancio reale, si marca `"aggancio": "trasversale"` con una nota.
   Un aggancio finto vale meno di un aggancio assente.

2. **Prova coerente col livello QNQ.** La griglia di taratura è in `livelli-qnq.json`:
   - QNQ 2 (primo e secondo anno) — `imprevisto` **vuoto**, fra le `risorse` un format fornito;
   - QNQ 3 (terzo) — `imprevisto` compilato, `modalita` con ruoli assegnati;
   - QNQ 3-4 (quarto) — `imprevisto` compilato, fra le `evidenze` autocontrollo o giustificazione delle scelte;
   - QNQ 4 (quinto) — `imprevisto` compilato, `modalita` di coordinamento, fra le `evidenze` l'integrazione del lavoro altrui.

3. **Fedeltà normativa.** I descrittori QNQ devono coincidere carattere per carattere
   con `qnq-tabella-a.txt`.

4. **Cappello monografico.** Ogni UDA ha un `focus`: una competenza fra quelle che le sue attività
   agganciano davvero, al massimo due abilità e due conoscenze, verbatim, più la nota che motiva
   la scelta. Dove il curricolo non assegna conoscenze a Metodologie Operative il ripiego è
   obbligatorio; dove le assegna, è vietato. Vedi *Il cappello monografico* più sotto.

Finché il build non passa, `programmi.json` resta all'ultima versione valida:
il sito online non si rompe mai per un errore di contenuto.

### Il cappello monografico: il campo `focus`

Ogni UDA dichiara **su che cosa lavora davvero**, non tutto ciò che sfiora. È il campo `focus`,
obbligatorio su ogni modulo: **una** competenza, **fino a due** abilità e **fino a due** conoscenze,
tutte verbatim dal curricolo come gli agganci delle attività. In pagina compare in testa alla UDA,
sotto l'interruttore *Mostra competenze*; le altre competenze restano nel riepilogo in fondo.

```json
"focus": {
  "competenza": "C8",
  "abilita": ["...", "..."],
  "conoscenze": ["..."],
  "nota": "perché è questa la competenza dominante"
}
```

**Chi decide qual è la competenza dominante: la prova esperta.** È lì che la competenza diventa
osservabile, quindi si guardano il prodotto e le evidenze valutate, non il conteggio degli agganci.
Quando il conteggio e la prova divergono — succede, per esempio, in *Pregiudizio, autorità e
percezione*, cinque agganci su C3 e una prova che è una rilevazione dati — vince la prova e la `nota`
lo dice in chiaro. La `nota` è obbligatoria proprio per questo: fra un anno deve restare leggibile
perché quella competenza e non un'altra.

`competenzaTitolo`, `competenzaIntermedia` e `competenzaNum` **non si scrivono**: il build li pesca
dal curricolo con la coppia competenza + periodo, così non possono divergere.

### Quando il curricolo non arriva: il campo `ripiego`

Cinque coppie competenza/periodo **non hanno conoscenze assegnate a Metodologie Operative**:
C2, C3 e C6 nel biennio, C5 e C9 in quinta. Verificato incrociando `curricolo-ssas.json` con il
curricolo verticale d'istituto: le 73 conoscenze corrispondono una a una, i buchi sono reali.

Dove il cappello cade su una di quelle coppie, `conoscenze` resta vuoto e si compila `ripiego`,
nell'ordine: **competenza chiave europea** (sempre), poi **area generale** con l'asse culturale e
le sue abilità e conoscenze, poi **educazione civica** solo dove la UDA è davvero di cittadinanza.
Le fonti stanno in `programmi-src/competenze-trasversali.json` e anche lì vale la regola letterale.

```json
"focus": {
  "competenza": "C2",
  "abilita": ["..."],
  "conoscenze": [],
  "nota": "...",
  "ripiego": {
    "europea": "Competenza personale, sociale e capacità di imparare a imparare",
    "generale": { "competenza": 2, "asse": "Asse dei linguaggi",
                  "abilita": ["..."], "conoscenze": ["..."] },
    "civica": { "nucleo": "Costituzione", "competenza": "3" }
  }
}
```

Il build fa rispettare la simmetria: **ripiego dove e solo dove la conoscenza manca davvero.**
Se la competenza scelta ha conoscenze di Metodologie Operative, il cappello ne deve citare almeno
una e il ripiego è rifiutato; se non ne ha, le conoscenze devono restare vuote e il ripiego è
obbligatorio. Così il ripiego non diventa una scorciatoia per evitare il curricolo.

Una UDA che sta **tutta** fuori dal curricolo di indirizzo — nel catalogo attuale solo *Avvio
dell'anno e metodo di lavoro* in seconda — lo dichiara con `"trasversale": true`, senza competenza,
con nota e ripiego. Meglio dichiararlo che attribuire una competenza che la UDA non esercita.

### Programmazione a due mani: il campo `origine`

Il curricolo è costruito insieme a un collega. Ogni UDA dichiara da quale programma nasce:

| Valore | Significato |
|---|---|
| `"P"` | UDA che nasce dal programma del docente titolare |
| `"C"` | UDA che nasce dal programma del collega |
| `"P+C"` | UDA del docente in cui sono stati innestati contenuti del collega |

Il campo è **obbligatorio** su ogni UDA: il build si ferma se manca o se il valore non è
uno dei tre. In pagina diventa un badge accanto al numero della UDA, spiegato dalla legenda
in testa.

Quando arriva un programma nuovo da integrare, **prima si fa il confronto**: si inventariano
i punti elenco della fonte, si decide per ciascuno se è un doppione da scartare, un frammento
da innestare in una UDA esistente, o materia per una UDA nuova. Solo dopo si scrive.
La mappa di quel confronto resta in `programmi-src/_integrazione/piano.json`.

### UDA che vivono anche in una sezione: il campo `sezione`

Alcune UDA non stanno solo nei Programmi. Il campo facoltativo `sezione` dichiara dove compaiono anche:

| Valore | Pagina che le elenca |
|---|---|
| `"compresenza"` | `compresenza.html` — UDA svolte con Scienze umane |
| `"laboratorio"` | `laboratorio.html` — laboratori in senso stretto |
| `"orientamento"` | `orientamento.html` — le UDA di orientamento alle professioni, una per anno |
| `"educazione-civica"` | `educazione-civica.html` — i percorsi civici disponibili, raggruppati per anno |

La UDA resta scritta in un posto solo, `programmi-src/`: le pagine la leggono da `programmi.json`
con `assets/uda-sezione.js` e rimandano ai Programmi con `programmi.html?uda=<chiave>`. Nei Programmi
la sezione è un'etichetta colorata accanto al titolo e un filtro (`?sezione=…`), così lì restano
visibili **tutte** le UDA. Il build rifiuta un valore diverso da quelli elencati; per aggiungerne uno si tocca
`SEZIONI` in `scripts/programmi.py` e `PAGINE_SEZIONE` in `programmi.js`.

Il catalogo di Educazione civica usa `data-attivita="true"`: il primo materiale HTML apre il percorso
per gli studenti. Procedura, fonti verificate e limiti del raccordo locale in `EDUCAZIONE_CIVICA.md`.

### Programmazione individuale

`programmazione.html` (menu Docente) costruisce il piano di lavoro di una classe: informazioni
generali, scelta e ordine delle UDA dell'anno, metodologia (precompilata da `impianto-didattico.json`),
anteprima e scaricamento in **Word**. Il file si ottiene compilando nel browser il modello di istituto
`assets/modello-programmazione-individuale.docx` (JSZip): il formato è quello del modello e **non si
ridisegna a mano**. Se la scuola cambia modello si sostituisce quel file, mantenendo l'ordine delle
otto tabelle su cui si appoggia `compilaXml` in `assets/programmazione.js`. Le bozze si salvano solo
nel browser del docente (`localStorage`), una per classe e anno scolastico.

Le UDA si scelgono in due posti equivalenti: nel catalogo di `programmazione.html` oppure sfogliando
`programmi.html`, dove ogni UDA ha il bottone «＋ Programmazione» **anche nell'accesso senza password**.
Le due pagine condividono la selezione (`localStorage`, chiave `mo-programmazione-selezione`, un elenco
di chiavi UDA per anno) e usano la stessa `chiaveModulo`: se cambia in una, va cambiata nell'altra.

### Vincoli editoriali

- La sigla **TSSAS non si usa**: si scrive «l'indirizzo sociosanitario». Il profilo in uscita è
  «l'operatore sociale», forma breve di «operatore dei servizi per la sanità e l'assistenza sociale».
  «Operatore socio-sanitario» (OSS) indica solo la qualifica regionale, che è un'altra figura:
  scriverlo per il profilo dei nostri studenti crea confusione (decisione del 25 settembre 2026).
- In pagina compare **solo Metodologie Operative**. Le conoscenze condivise con
  Scienze umane portano il flag `compresenzaScienzeUmane` e l'etichetta «in compresenza».
  Nessun altro insegnamento va nominato.
- **Nessun nome di studente** nei file sorgente: i programmi svolti di partenza ne contengono,
  vanno rimossi in fase di riscrittura.
- Niente riferimenti a dispense nel testo dei moduli: i materiali stanno nel campo `materiali`.

### Trasformare un programma svolto in proposta di programmazione

È il flusso di lavoro tipico. Il docente consegna il programma svolto di un anno
(docx, pdf del registro, elenco incollato):

1. raggruppa le voci in moduli per nucleo tematico, **conservando il contenuto**
   dell'originale: si normalizza la forma, non si inventano attività mai svolte;
2. aggancia ogni attività a competenza, abilità e conoscenze puntuali di quel periodo;
3. scrivi la prova esperta di laboratorio, tarata sul livello QNQ dell'anno;
4. lancia `build`, poi apri la pagina con `preview_start` e controlla;
5. commit.

Le voci organizzative dell'originale — «preparazione e correzione delle verifiche»,
«ripasso degli argomenti precedenti» — non diventano moduli: rientrano come attività
dentro il modulo a cui si riferiscono.

### Frasi tipiche del docente

- «aggiungi al terzo anno un modulo sul lavoro di comunità, con la sua prova di laboratorio»
- «nel modulo tutela minori cambia l'imprevisto: invece del consenso ritirato, il minore rifiuta di parlare»
- «il modulo 6 del quarto anno toglilo»
- «quali competenze del quinto anno sono ancora senza moduli?» → `list`
- «la prova del modulo 4 del primo anno è troppo difficile per il livello 2, riportala in riga»
- «collega al modulo 3 il materiale sul sociogramma» → campo `materiali`
- «il modulo 5 di seconda non lavora sulla rilevazione dati, lavora sul pregiudizio» → campo `focus`
- «su che cosa lavora ogni UDA di quarta?» → `list`, che stampa il cappello accanto alle competenze

### Riferimenti normativi della pagina

- D.Lgs. 61/2017; D.M. 24 maggio 2018 n. 92 (Regolamento, Linee guida, Allegato C).
- D.I. MLPS/MIUR 8 gennaio 2018 — QNQ, Allegato 1, Tabella A (G.U. 25 gennaio 2018).
- Raccomandazione del Consiglio UE 22 maggio 2018 (2018/C 189/01) — competenze chiave europee,
  usate nel ripiego del cappello.
- D.M. 92/2018 Allegato A e Linee guida D.M. 766/2019 Allegato B — area generale, idem.
- L. 92/2019 e D.M. 183/2024 — educazione civica, idem.
- D.Lgs. 62/2017 — valutazione.
- Il modulo sulla tutela del minore porta i propri riferimenti in
  `riferimentiNormativi`, con la data dell'ultima verifica in `verificaNormativa`.
  La data di avvio del Tribunale per le persone, per i minorenni e per le famiglie
  è soggetta a proroghe: **va ricontrollata su fonte ufficiale** prima di ripubblicare.
