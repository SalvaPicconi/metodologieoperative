# Lezione UDA 9

Il modulo privato `lezione.ts` si recupera dalla funzione distribuita con Supabase. Contiene un export default della stringa HTML con gli stili, la presentazione e l’indice, senza script. I segnaposto `{{versione}}` e `{{istruzioni}}` sono sostituiti dopo il controllo della sessione. Conservare il modulo fuori dal repository, ad esempio in `riservato/uda9/`, e inviarlo insieme a index.ts nella stessa directory del pacchetto della funzione con verifica JWT attiva.

La pagina LIM, la scheda e il quadro usano la stessa lezione. Per rivederla conservare gli identificatori di slide, slot, esercizi e campi. Provare accesso negato, vista docente, vista studente, correzione e quadro prima di rilasciare.
