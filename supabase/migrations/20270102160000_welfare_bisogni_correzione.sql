-- «Il welfare: dai bisogni alle risposte» (welfare-activity.html) entra nella correzione nella pagina.
-- Salva con il suo page-id, non con il percorso: servono entrambe le righe. Nessun lavoro degli alunni cambia.
insert into private.verifiche_elenco (page_path, chiave, titolo, tipo) values
    ('/attivita-welfare-activity-01', 'compito-welfare-bisogni-risposte', 'Il welfare: dai bisogni alle risposte', 'compito'),
    ('/welfare-activity.html', 'compito-welfare-bisogni-risposte', 'Il welfare: dai bisogni alle risposte', 'compito')
on conflict (page_path) do nothing;
