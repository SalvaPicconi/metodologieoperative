-- Compiti per le vacanze natalizie 2026 (decisione del docente del 23/12/2026).
-- Collega a «I miei lavori» le pagine assegnate che ancora chiedevano classe e codice, così dalla card
-- «Compiti per le vacanze» l'alunno entra nella pagina già riconosciuto. Il censimento di AREA_ALUNNI.md
-- le dà come «compatibili: si abilita senza modifiche» (stesso salvataggio in public.progress, stesso percorso).
-- «Il welfare: dai bisogni alle risposte» salva con l'identificativo della pagina (meta page-id), non con il percorso.
-- Nessun salvataggio cambia: si aggiungono solo righe in private.alunni_pagine.
insert into private.alunni_pagine (page_path, titolo, abilitata) values
  ('/materiali/biennio/gruppi_lavoro_sociale_autoapprendimento.html', 'Il gruppo e l''auto mutuo aiuto', true),
  ('/materiali/biennio/welfare-semplificato-inclusivo.html', 'Il welfare · versione semplificata', true),
  ('/materiali/biennio/bisogni-relazione-aiuto.html', 'Bisogni umani e relazione d''aiuto', true),
  ('/materiali/terzo/equipe_multiprofessionale.html', 'L''équipe multiprofessionale e le figure professionali', true),
  ('/materiali/quarto/riconfigurare-la-disabilita/autoapprendimento.html', 'Riconfigurare la disabilità · autoapprendimento', true),
  ('/materiali/quarto/disabilita_dalle_leggi_al_progetto.html', 'Le disabilità: parole, modelli e leggi', true),
  ('/materiali/laboratorio/fascicolo_disabilita_4sa.html', 'Fascicolo tecnico-pratico: le disabilità', true),
  ('/lab_animazione.html', 'Animazione ludico-ricreativa', true),
  ('/materiali/quinto/caso-professionale.html', 'Il caso professionale', true),
  ('/attivita-welfare-activity-01', 'Il welfare: dai bisogni alle risposte', true)
on conflict (page_path) do update set abilitata = true, aggiornato_il = now();
