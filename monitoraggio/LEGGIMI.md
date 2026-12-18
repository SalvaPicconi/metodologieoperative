# Monitoraggio dei pesi

Sistema per migliorare nel tempo **l'attribuzione dei pesi** (1, 2, 3) alle attività valutate (decisione del
titolare, 18/12/2026). Riguarda solo i pesi: la qualità delle correzioni ha già il suo doppio controllo
(prima l'IA locale, poi Claude). Non è una pagina del sito, non va online (`package_aruba.py` esclude questa
cartella) e non entra nell'Area docente. Lo usano Claude e, più avanti, l'IA locale, con le stesse regole.

Idea in una riga: **chi corregge ha visto il lavoro vero degli alunni; dice se il peso era giusto; quando più
giri di correzione dicono la stessa cosa, il peso si corregge (se il docente è d'accordo).**

## I file

| File | Che cosa contiene |
|---|---|
| `regole.json` | i controlli sui pesi, con soglie e storia delle tarature |
| `registro.jsonl` | una riga per osservazione, controllo, proposta, decisione, modifica applicata; si aggiunge, non si riscrive |
| `lezioni.md` | come si danno i punti ai sei criteri guardando il lavoro reale: si legge prima di osservare |
| `estrai.sql` | quanto hanno scritto in media gli alunni per pagina (solo numeri, mai testi o codici) |
| `../scripts/monitora_valutazione.py` | osserva, controlla, propone, applica |
| `../programmi-src/valutazione-pesi.json` | il catalogo dei pesi: si cambia solo con `applica` o a mano su decisione del docente |

## Quando

**A ogni giro di correzioni**, nel passaggio di revisione di Claude (dopo l'IA locale), una volta per ogni
attività corretta nel giro: non per ogni alunno.

## Come

1. **Osservare** (dopo aver letto `lezioni.md`). Guardando gli elaborati appena corretti, dare i punti ai sei
   criteri come sono stati **davvero** (0, 1 o 2, nell'ordine: durata e impegno · complessità cognitiva ·
   tipo di prova · autonomia · competenze e UDA messe insieme · condizioni di svolgimento):

       python3 scripts/monitora_valutazione.py osserva <attività> 2,1,2,1,0,1 "motivo in una riga" --elaborati 16

   `<attività>` è la chiave del catalogo (percorso della pagina; una versione semplificata si registra sulla
   completa). Il motivo dice che cosa si è visto, senza nomi né frasi degli alunni.
2. **Controllare**, con o senza l'estrazione (`estrai.sql` in sola lettura, risultato salvato fuori dal repository):

       python3 scripts/monitora_valutazione.py controlla [<estrazione.json>] --registra

   - **W1**: l'ultima osservazione porta a un peso diverso dal catalogo.
   - **W2**: un criterio è stato visto più alto (o più basso) del catalogo in **3 giri**: nasce una **proposta** con i
     nuovi punti e il nuovo peso.
   - **W3**: indizio dai dati (quanto hanno scritto gli alunni rispetto alle attività dello stesso peso); da
     verificare con l'osservazione.
   - **P1/P3**: attività corretta senza peso; punti non validi nel catalogo.
3. **Portare le proposte al docente**, in parole semplici (attività, criterio, da quanto a quanto, perché), e
   registrare la sua risposta: `decidi PR-… accettata|respinta "motivo" --chi docente`.
4. **Applicare** solo le proposte accettate dal docente: `applica PR-…` cambia i punti nel catalogo e rigenera
   pesi e avvisi delle pagine; poi `programmi.py check`, commit e pubblicazione. Dopo l'applicazione le
   osservazioni precedenti non contano più: si riparte da zero per quell'attività.
5. **Correggere i controlli stessi**: una segnalazione sbagliata si registra `decidi "<REGOLA>|<attività>"
   falso-allarme "motivo"`; dopo 3 falsi allarmi sulla stessa regola lo script propone di tararla. Ogni taratura
   si scrive in `regole.json` → `storia` e fa salire `versione`.
6. **Imparare**: quando una decisione chiarisce come si dà un punto (per esempio «un'attività svolta in gruppo con
   ruoli vale 1 nelle condizioni»), una riga in `lezioni.md`.

`riepilogo` mostra osservazioni in corso, proposte in attesa e proposte accettate da applicare.
`python3 scripts/test_monitora_valutazione.py` prova tutto il ciclo su copie, senza toccare registro e catalogo veri.

## Per l'IA locale

Stessa procedura con `--chi qwen-locale`. Le sue osservazioni contano come le altre per le proposte; le decisioni
restano del docente.
