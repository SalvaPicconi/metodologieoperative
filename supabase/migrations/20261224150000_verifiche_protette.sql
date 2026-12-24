-- Verifiche protette (24/12/2026).
--
-- Il testo della prova sta nella pagina cifrato (scripts/verifica_protetta.py); la chiave per leggerlo sta
-- solo qui e la consegna public.verifica_apri a chi ha diritto:
--   - la password decisa dal docente, controllata qui (nel sito non c'è più);
--   - una sessione dell'Area docente;
--   - l'alunno la cui prova su quella pagina è già corretta, per rivedere la correzione.
-- Senza password la verifica è CHIUSA. Il docente apre, chiude e cambia password dall'Area docente.
-- Le chiavi non stanno in questo file: si inseriscono al momento della pubblicazione.
-- Dopo 60 errori in 15 minuti si ferma solo la connessione da cui arrivano (la classe può condividere la rete).

create table if not exists private.verifiche_protette (
    page_path text primary key,
    titolo text not null,
    chiave text not null check (chiave ~ '^[0-9a-f]{64}$'),
    password_hash text,
    aggiornata_il timestamptz not null default now()
);
create table if not exists private.verifiche_tentativi (
    id bigint generated always as identity primary key,
    origine text not null,
    avvenuto_il timestamptz not null default now()
);
create index if not exists verifiche_tentativi_origine on private.verifiche_tentativi (origine, avvenuto_il);
alter table private.verifiche_protette enable row level security;
alter table private.verifiche_tentativi enable row level security;
revoke all on private.verifiche_protette, private.verifiche_tentativi from public, anon, authenticated;

create or replace function private.verifica_password_norma(p_password text)
returns text language sql immutable set search_path to '' as $$
    select lower(btrim(coalesce(p_password, '')));
$$;

create or replace function public.verifica_apri(p_page_path text, p_password text default null,
    p_docente text default null, p_alunno text default null, p_codice text default null)
returns table(esito text, chiave text)
language plpgsql volatile security definer set search_path to '' as $$
declare
    v_prova private.verifiche_protette%rowtype;
    v_headers jsonb;
    v_origine text;
    v_profilo uuid;
begin
    select * into v_prova from private.verifiche_protette v where v.page_path = p_page_path;
    if v_prova.page_path is null then
        return query select 'non_trovata'::text, null::text; return;
    end if;
    if p_docente is not null and private.progress_docente_sessione_ok(p_docente) then
        return query select 'ok'::text, v_prova.chiave; return;
    end if;
    -- «I miei lavori»: solo se una prova di questo alunno su questa pagina è già corretta.
    if p_alunno is not null then
        begin
            v_profilo := private.alunni_sessione(p_alunno);
        exception when others then v_profilo := null;
        end;
        if v_profilo is not null and exists (
            select 1 from public.progress p join private.verifiche_correzioni c on c.progress_id = p.id
             where p.id in (select private.alunni_righe(v_profilo))
               and private.alunni_percorso(p.page_path) = p_page_path and jsonb_typeof(c.pubblicata) = 'object') then
            return query select 'ok'::text, v_prova.chiave; return;
        end if;
    end if;
    -- Classe e codice: la stessa condizione di progress_correzione.
    if p_codice is not null and exists (
        select 1 from public.progress p join private.verifiche_correzioni c on c.progress_id = p.id
         where p.school_year = private.progress_school_year(statement_timestamp())
           and p.student_code = p_codice and p.page_path = p_page_path and jsonb_typeof(c.pubblicata) = 'object') then
        return query select 'ok'::text, v_prova.chiave; return;
    end if;
    if v_prova.password_hash is null then
        return query select 'chiusa'::text, null::text; return;
    end if;
    if private.verifica_password_norma(p_password) = '' then
        return query select 'password'::text, null::text; return;
    end if;
    begin
        v_headers := nullif(current_setting('request.headers', true), '')::jsonb;
    exception when others then v_headers := null;
    end;
    v_origine := left(encode(extensions.digest(coalesce(v_headers ->> 'cf-connecting-ip',
                     btrim(split_part(v_headers ->> 'x-forwarded-for', ',', 1)), 'sconosciuta'), 'sha256'), 'hex'), 16);
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('verifica-apri:' || v_origine, 0));
    if (select count(*) from private.verifiche_tentativi t
         where t.origine = v_origine and t.avvenuto_il > now() - interval '15 minutes') >= 60 then
        return query select 'troppi_tentativi'::text, null::text; return;
    end if;
    if extensions.crypt(private.verifica_password_norma(p_password), v_prova.password_hash) = v_prova.password_hash then
        return query select 'ok'::text, v_prova.chiave; return;
    end if;
    delete from private.verifiche_tentativi t where t.avvenuto_il < now() - interval '1 day';
    insert into private.verifiche_tentativi (origine) values (v_origine);
    return query select 'errata'::text, null::text;
end;
$$;

create or replace function public.docente_verifiche_protette(p_token text)
returns table(page_path text, titolo text, aperta boolean, aggiornata_il timestamptz)
language plpgsql volatile security definer set search_path to '' as $$
begin
    if not private.progress_docente_sessione_ok(p_token) then
        raise exception 'sessione docente scaduta' using errcode = '42501';
    end if;
    return query select v.page_path, v.titolo, v.password_hash is not null, v.aggiornata_il
                   from private.verifiche_protette v order by v.titolo;
end;
$$;

-- p_password null = chiudi la verifica.
create or replace function public.docente_verifica_password(p_token text, p_page_path text, p_password text)
returns boolean language plpgsql volatile security definer set search_path to '' as $$
begin
    if not private.progress_docente_sessione_ok(p_token) then
        raise exception 'sessione docente scaduta' using errcode = '42501';
    end if;
    if p_password is not null and length(private.verifica_password_norma(p_password)) < 6 then
        raise exception 'la password deve avere almeno 6 caratteri' using errcode = '22023';
    end if;
    update private.verifiche_protette v
       set password_hash = case when p_password is null then null
               else extensions.crypt(private.verifica_password_norma(p_password), extensions.gen_salt('bf', 8)) end,
           aggiornata_il = now()
     where v.page_path = p_page_path;
    return found;
end;
$$;

revoke all on function private.verifica_password_norma(text), public.verifica_apri(text, text, text, text, text),
    public.docente_verifiche_protette(text), public.docente_verifica_password(text, text, text) from public;
grant execute on function public.verifica_apri(text, text, text, text, text),
    public.docente_verifiche_protette(text), public.docente_verifica_password(text, text, text)
    to anon, authenticated, service_role;
