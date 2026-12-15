insert into private.alunni_pagine (page_path,titolo,abilitata) values ('/materiali/quarto/animazione-esercizi.html','Esercizi di animazione · Completa',true) on conflict (page_path) do nothing;
insert into private.verifiche_elenco (page_path,chiave,titolo,tipo) values ('/materiali/quarto/animazione-esercizi.html','compito-animazione-esercizi','Esercizi di animazione · Completa','compito') on conflict (page_path) do nothing;
insert into private.regole_completamento_lavori (chiave,unita) values ('compito-animazione-esercizi',array['_anim_consegnato+an_dimensione+an_tecnica+an_funzione+an_indicatore+an_adattamento+an_esito']) on conflict (chiave) do nothing;

insert into private.alunni_pagine (page_path,titolo,abilitata) values ('/materiali/quarto/animazione-esercizi-intermedia.html','Esercizi di animazione · Intermedia',true) on conflict (page_path) do nothing;
insert into private.verifiche_elenco (page_path,chiave,titolo,tipo) values ('/materiali/quarto/animazione-esercizi-intermedia.html','compito-animazione-esercizi-intermedia','Esercizi di animazione · Intermedia','compito') on conflict (page_path) do nothing;
insert into private.regole_completamento_lavori (chiave,unita) values ('compito-animazione-esercizi-intermedia',array['_anim_consegnato+ani_dimensione+ani_tecnica+ani_funzione+ani_indicatore+ani_adattamento+ani_esito']) on conflict (chiave) do nothing;

insert into private.alunni_pagine (page_path,titolo,abilitata) values ('/materiali/quarto/animazione-esercizi-semplificata.html','Esercizi di animazione · Semplificata',true) on conflict (page_path) do nothing;
insert into private.verifiche_elenco (page_path,chiave,titolo,tipo) values ('/materiali/quarto/animazione-esercizi-semplificata.html','compito-animazione-esercizi-semplificata','Esercizi di animazione · Semplificata','compito') on conflict (page_path) do nothing;
insert into private.regole_completamento_lavori (chiave,unita) values ('compito-animazione-esercizi-semplificata',array['_anim_consegnato+ans_dimensione+ans_tecnica+ans_funzione+ans_indicatore+ans_adattamento+ans_esito']) on conflict (chiave) do nothing;

insert into private.alunni_pagine (page_path,titolo,abilitata) values ('/materiali/quarto/animazione-classe.html','Il gioco in classe',true) on conflict (page_path) do nothing;
insert into private.verifiche_elenco (page_path,chiave,titolo,tipo) values ('/materiali/quarto/animazione-classe.html','compito-animazione-classe','Il gioco in classe','compito') on conflict (page_path) do nothing;
insert into private.regole_completamento_lavori (chiave,unita) values ('compito-animazione-classe',array['_anim_consegnato+ag_stato+ag_titolo+ag_regole+ag_motivo']) on conflict (chiave) do nothing;

insert into private.alunni_pagine (page_path,titolo,abilitata) values ('/materiali/quarto/animazione-laboratorio.html','Il mio progetto di animazione',true) on conflict (page_path) do nothing;
insert into private.verifiche_elenco (page_path,chiave,titolo,tipo) values ('/materiali/quarto/animazione-laboratorio.html','compito-animazione-laboratorio','Il mio progetto di animazione','compito') on conflict (page_path) do nothing;
insert into private.regole_completamento_lavori (chiave,unita) values ('compito-animazione-laboratorio',array['_anim_consegnato+ap_caso+ap_titolo+ap_bisogno+ap_obiettivo+ap_fasi+ap_adattamento+ap_verifica']) on conflict (chiave) do nothing;
