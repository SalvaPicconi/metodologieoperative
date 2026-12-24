-- Blocco dei tentativi sulla password docente (24/12/2026).
--
-- Prima: con la password sbagliata la funzione registrava il tentativo e poi sollevava un errore, che
-- annullava anche la registrazione. I tentativi falliti risultavano sempre zero e il blocco non scattava.
--
-- Adesso: con la password sbagliata la funzione non restituisce righe (nessun errore, quindi il tentativo
-- resta scritto) e assets/docente-accesso.js mostra «Password non corretta».
-- Dopo 10 errori in 15 minuti si blocca solo la connessione da cui arrivano, come in alunni_accesso:
-- un blocco unico permetterebbe a chiunque di chiudere fuori il docente sbagliando apposta.
-- Le sessioni docente già aperte continuano a funzionare.

alter table private.progress_docente_tentativi add column if not exists origine text;
create index if not exists progress_docente_tentativi_origine
    on private.progress_docente_tentativi (origine, avvenuto_il) where not riuscito;

create or replace function public.progress_docente_accesso(p_password text)
returns table(token text, scade_il timestamptz)
language plpgsql security definer set search_path to '' as $$
declare
    v_headers jsonb;
    v_origine text;
    v_falliti int;
    v_token text;
    v_scade timestamptz := now() + interval '6 hours';
begin
    begin
        v_headers := nullif(current_setting('request.headers', true), '')::jsonb;
    exception when others then v_headers := null;
    end;
    v_origine := left(encode(extensions.digest(coalesce(v_headers ->> 'cf-connecting-ip',
                     btrim(split_part(v_headers ->> 'x-forwarded-for', ',', 1)), 'sconosciuta'), 'sha256'), 'hex'), 16);
    -- Una richiesta alla volta per connessione: gli invii simultanei non aggirano il conteggio.
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('docente-accesso:' || v_origine, 0));
    select count(*) into v_falliti
      from private.progress_docente_tentativi t
     where not t.riuscito and t.origine = v_origine and t.avvenuto_il > now() - interval '15 minutes';
    if v_falliti >= 10 then
        raise exception 'troppi tentativi: riprova tra 15 minuti' using errcode = '42501';
    end if;
    if not private.progress_docente_password_ok(p_password) then
        insert into private.progress_docente_tentativi (riuscito, origine) values (false, v_origine);
        return;
    end if;
    insert into private.progress_docente_tentativi (riuscito, origine) values (true, v_origine);
    delete from private.progress_docente_tentativi where avvenuto_il < now() - interval '30 days';
    delete from private.progress_docente_sessioni s where s.scade_il < now();
    v_token := encode(extensions.gen_random_bytes(32), 'hex');
    insert into private.progress_docente_sessioni (token_hash, scade_il)
    values (encode(extensions.digest(v_token, 'sha256'), 'hex'), v_scade);
    return query select v_token, v_scade;
end;
$$;
