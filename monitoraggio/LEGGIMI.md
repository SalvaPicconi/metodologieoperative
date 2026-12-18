# Monitoraggio della valutazione

Sistema di controllo e miglioramento continuo della valutazione ponderata (decisione del titolare, 18/12/2026).
Non è una pagina del sito: vive nel progetto, non va online (`package_aruba.py` esclude questa cartella) e
non entra nell'Area docente. Lo usa chi corregge: oggi Claude, domani l'IA locale, con le stesse regole.

Idea in una riga: **ogni correzione si controlla; ogni criticità si scrive; ciò che si ripete cambia il sistema.**

## I file

| File | Che cosa contiene | Chi lo cambia |
|---|---|---|
| `regole.json` | i controlli, con gravità, soglie, rimedio e storia | solo con una decisione registrata |
| `registro.jsonl` | una riga per controllo, proposta o decisione, in ordine di tempo; non si riscrive, si aggiunge | lo script |
| `lezioni.md` | le regole di correzione imparate dalle criticità: si leggono **prima** di correggere | chi controlla, dopo una decisione |
| `estrai.sql` | l'estrazione dei dati dal database: solo numeri, mai testi o codici degli alunni | chi aggiunge una regola sui dati |
| `../scripts/monitora_valutazione.py` | esegue i controlli, registra, propone | — |

Nel registro e nelle lezioni non vanno mai nomi, codici degli alunni o testi delle risposte: una correzione si
indica con le prime 8 cifre del suo identificativo.

## Quando

- **Dopo ogni giro di correzioni** (di Claude, dell'IA locale o del docente): controllo delle correzioni nuove.
- **Dopo ogni modifica al catalogo dei pesi**: `python3 scripts/monitora_valutazione.py catalogo`
  (pesi coerenti con i criteri, competenza coerente con gli obiettivi delle UDA della pagina).
- **Fase di avvio**: ogni pagina si controlla a ogni correzione. Dopo 3 controlli di fila senza criticità la
  pagina passa a **regime** e basta un controllo a campione (una correzione su cinque). Una criticità nuova la
  riporta in avvio. Il `riepilogo` dice la fase di ogni pagina.

## Come (procedura per chi controlla)

1. **Prima di correggere** leggere `lezioni.md`.
2. **Estrarre**: `estrai.sql` con `:anno` (es. 2026) e `:dal` (data dell'ultimo controllo, dal `riepilogo`),
   lanciato in sola lettura (connettore Supabase `execute_sql`; per l'IA locale, la stessa query con una
   sessione docente). Salvare il risultato in un file **fuori dal repository** (scratchpad).
3. **Controllare e registrare**:
   `python3 scripts/monitora_valutazione.py controlla <file> --registra --chi <claude|qwen-locale|docente> --nota "…"`
4. **Correggere subito ciò che è un errore di correzione** (regole C*, V*, P4 su correzioni proprie): commenti
   mancanti, voto senza motivazione, competenza sbagliata, correzione finale incompleta. Poi registrare
   `decidi "<REGOLA>|<oggetto>" risolta "che cosa si è fatto"`.
5. **Non toccare da soli ciò che è una scelta del docente**: pesi, criteri, soglie dei livelli, rubriche,
   competenze del catalogo. Lo script ne fa una **proposta** quando la stessa criticità torna in 3 controlli;
   la proposta si porta al docente in parole semplici e si registra la sua decisione
   (`decidi PR-… accettata|respinta "motivo" --chi docente`).
6. **Falsi allarmi**: se una segnalazione non è un errore (per esempio campi di servizio contati come risposte),
   registrarla `falso-allarme` con il motivo. Dopo 3 falsi allarmi sulla stessa regola lo script propone di
   **tararla** (soglia, campi contati, o spegnerla): così si corregge anche il controllo, non solo le correzioni.
7. **Imparare**: ogni decisione che cambia il modo di correggere diventa una riga in `lezioni.md`, con la data e
   la regola da cui nasce. Ogni cambio di regola o soglia si scrive in `regole.json` → `storia` e fa salire
   `versione`.
8. **Riferire** al docente in breve: criticità aperte, che cosa è stato sistemato, proposte che attendono la
   sua decisione.

`python3 scripts/monitora_valutazione.py riepilogo` mostra in ogni momento criticità aperte, proposte in attesa e
fase delle pagine. `python3 scripts/test_monitora_valutazione.py` prova lo script con dati finti.

## Le regole, in breve

- **P — pesi e obiettivi**: P1 attività corretta senza peso; P2 competenza del peso fuori dalle UDA della pagina;
  P3 peso diverso da quello che danno i criteri, o versione semplificata che pesa diversamente; P4 competenza
  della correzione diversa dal catalogo.
- **C — qualità della correzione**: C1 risposte lunghe senza commento; C2 commenti senza risposta corrispondente;
  C3 commenti identici per molti alunni; C4 commenti troppo brevi; C5 correzioni dell'IA locale non riviste.
- **V — voto**: V1 voto non valido; V2 voto lontano dalla griglia senza motivazione; V3 voto lontano dalla
  proposta automatica senza motivazione; V4 correzione finale senza voto o competenza.
- **L1** voto di laboratorio lontano dalla rubrica · **R1** voto confermato nel registro lontano dalla media
  senza nota.

Una regola nuova si aggiunge in `regole.json` (con `storia`), nel codice dello script e, se serve un dato nuovo,
in `estrai.sql`; poi una prova in `scripts/test_monitora_valutazione.py`.

## Per l'IA locale

Stessa procedura, con `--chi qwen-locale`. Le sue correzioni restano «non riviste» finché il docente o Claude
non le rivede (regola C5): ciò che il revisore cambia si registra come decisione e, se si ripete, diventa una
lezione. Le lezioni sono il modo in cui il correttore locale migliora senza toccare il suo codice.
