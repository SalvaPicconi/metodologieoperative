# Lezioni dal monitoraggio

Regole di correzione imparate dalle criticità. Chi corregge (Claude, l'IA locale) le legge **prima** di
correggere, insieme alla skill `correzione-compiti`. Ogni lezione porta data, regola di origine e stato.
Una lezione superata non si cancella: si segna «superata» con il motivo.

Formato: `- AAAA-MM-GG · REGOLA · lezione. (stato)`

## In vigore

- 2026-12-18 · P4 · La competenza della correzione è quella del catalogo dei pesi (`valutazione-pesi.json`,
  campo `competenze` dell'attività), non una scelta di chi corregge: il percorso a tappe del primo anno conta
  per C5 e il ripasso del terzo anno per C5, anche se una tappa tocca altre competenze. Se l'attività
  lavora davvero su un'altra competenza, lo si segnala al docente; non lo si decide da soli. (in vigore, in attesa che il docente confermi i due casi)
- 2026-12-18 · V2 · Un voto che si discosta di un punto o più dalla griglia porta sempre la motivazione del voto. (in vigore)
- 2026-12-18 · V4 · Una correzione FINALE ha sempre voto e competenza. (in vigore)

## Da verificare (criticità del primo controllo, 18/12/2026)

- C1/C2 su «Ripasso del terzo anno» e sul percorso a tappe del primo anno: molte risposte lunghe senza commento
  e commenti senza risposta corrispondente. Prima ipotesi: la mappa dei campi delle pagine (dati del caso
  salvati come testo, risposte annidate) e non correzioni incomplete. Va controllata sulla pagina prima di
  decidere se è un errore di correzione o un falso allarme da tarare.
- C3 sul percorso a tappe del primo anno, «Riconfigurare la disabilità» e «Percorsi di autoapprendimento»:
  molti commenti identici. Possono essere giusti nelle domande chiuse (spiegazione della chiave): da
  distinguere dai commenti generici sulle risposte aperte.
