-- Abilita la scheda con le funzioni già usate da «I miei lavori».
insert into private.alunni_pagine (page_path, titolo, abilitata)
values ('/materiali/quinto/anzianita-societa-welfare-studente.html',
        'Anzianità, società e welfare · Scheda studente', true)
on conflict (page_path) do nothing;

insert into private.verifiche_elenco (page_path, chiave, titolo, tipo)
values ('/materiali/quinto/anzianita-societa-welfare-studente.html',
        'compito-anzianita-societa-welfare', 'Anzianità, società e welfare · Scheda studente', 'compito')
on conflict (page_path) do nothing;
