-- Dialogo sulla correzione (richiesta del titolare, 19/12/2026).
--
-- Dopo la correzione l'alunno può commentare o chiedere una spiegazione su ogni commento e sul commento
-- finale. Risponde subito il correttore automatico (come un professore: spiega e motiva, mai denigra);
-- il docente riceve l'avviso, legge tutto nell'Area docente e può rispondere a sua volta.
--
-- I messaggi stanno nella tabella privata `private.correzioni_dialogo`, raggiungibile solo dalle funzioni:
-- l'alunno con classe e codice (come progress_correzione) o con la sessione di «I miei lavori»;
-- il docente e il correttore con la sessione docente. Si scrive solo su un lavoro con correzione pubblicata
-- e solo su un campo commentato o sul commento finale (`_nota`).

begin;

create table if not exists private.correzioni_dialogo (
    id uuid primary key default gen_random_uuid(),
    progress_id uuid not null references public.progress(id) on delete cascade,
    campo text not null check (char_length(campo) between 1 and 200),
    autore text not null check (autore in ('alunno', 'correttore', 'docente')),
    testo text not null check (char_length(btrim(testo)) between 1 and 1500),
    creato_il timestamptz not null default clock_timestamp(),
    letto_docente_il timestamptz
);
create index if not exists correzioni_dialogo_lavoro on private.correzioni_dialogo (progress_id, creato_il);
alter table private.correzioni_dialogo enable row level security;
revoke all on table private.correzioni_dialogo from public, anon, authenticated;

-- Messaggi di un lavoro, in ordine di tempo (senza dati dell'alunno).
create or replace function private.dialogo_messaggi(p_progress uuid)
returns jsonb language sql stable security definer set search_path to '' as $$
    select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'campo', d.campo, 'autore', d.autore,
                                                 'testo', d.testo, 'creato_il', d.creato_il)
                              order by d.creato_il), '[]'::jsonb)
    from private.correzioni_dialogo d where d.progress_id = p_progress;
$$;

-- Scrittura dell'alunno: correzione pubblicata, campo commentato o `_nota`, limiti contro gli abusi.
create or replace function private.dialogo_scrivi_alunno(p_progress uuid, p_campo text, p_testo text)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare
    v_pubblicata jsonb;
    v_testo text := btrim(coalesce(p_testo, ''));
begin
    if p_progress is null then
        raise exception 'lavoro non trovato' using errcode = '42501';
    end if;
    select c.pubblicata into v_pubblicata from private.verifiche_correzioni c where c.progress_id = p_progress;
    if v_pubblicata is null then
        raise exception 'correzione non disponibile' using errcode = '42501';
    end if;
    if p_campo is distinct from '_nota' and not exists (
        select 1 from jsonb_array_elements(coalesce(v_pubblicata->'commenti', '[]'::jsonb)) k
        where k->>'campo' = p_campo) then
        raise exception 'commento non trovato' using errcode = '22023';
    end if;
    if char_length(v_testo) not between 2 and 1000 then
        raise exception 'messaggio troppo corto o troppo lungo' using errcode = '22023';
    end if;
    if (select count(*) from private.correzioni_dialogo d
        where d.progress_id = p_progress and d.autore = 'alunno' and d.creato_il > now() - interval '1 day') >= 20 then
        raise exception 'troppi messaggi oggi' using errcode = '54000', hint = 'limite';
    end if;
    insert into private.correzioni_dialogo (progress_id, campo, autore, testo) values (p_progress, p_campo, 'alunno', v_testo);
    return private.dialogo_messaggi(p_progress);
end;
$$;

create or replace function private.dialogo_lavoro_da_codice(p_student_code text, p_page_path text)
returns uuid language sql stable security definer set search_path to '' as $$
    select p.id from public.progress p
    join private.verifiche_correzioni c on c.progress_id = p.id
    where p.school_year = private.progress_school_year(statement_timestamp())
      and p.student_code = p_student_code and p.page_path = p_page_path and c.pubblicata is not null
    limit 1;
$$;

revoke all on function private.dialogo_messaggi(uuid), private.dialogo_scrivi_alunno(uuid, text, text),
    private.dialogo_lavoro_da_codice(text, text) from public, anon, authenticated;

-- Alunno con classe e codice (stesso accesso di progress_correzione).
create or replace function public.progress_dialogo(p_student_code text, p_page_path text)
returns jsonb language sql stable security definer set search_path to '' as $$
    select private.dialogo_messaggi(private.dialogo_lavoro_da_codice(p_student_code, p_page_path))
    where private.dialogo_lavoro_da_codice(p_student_code, p_page_path) is not null;
$$;

create or replace function public.progress_dialogo_scrivi(p_student_code text, p_page_path text, p_campo text, p_testo text)
returns jsonb language sql security definer set search_path to '' as $$
    select private.dialogo_scrivi_alunno(private.dialogo_lavoro_da_codice(p_student_code, p_page_path), p_campo, p_testo);
$$;

-- Alunno con la sessione di «I miei lavori».
create or replace function public.alunni_dialogo(p_token text, p_id uuid)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare v_profilo uuid := private.alunni_sessione(p_token);
begin
    if not exists (select 1 from private.alunni_righe(v_profilo) r(id) where r.id = p_id) then
        return null;
    end if;
    return private.dialogo_messaggi(p_id);
end;
$$;

create or replace function public.alunni_dialogo_scrivi(p_token text, p_id uuid, p_campo text, p_testo text)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare v_profilo uuid := private.alunni_sessione(p_token);
begin
    if not exists (select 1 from private.alunni_righe(v_profilo) r(id) where r.id = p_id) then
        raise exception 'lavoro non trovato' using errcode = '42501';
    end if;
    return private.dialogo_scrivi_alunno(p_id, p_campo, p_testo);
end;
$$;

-- Docente (e correttore, con la stessa sessione): elenco dei dialoghi dell'anno.
-- «da_leggere»: messaggi dell'alunno non ancora letti dal docente; «senza_risposta»: l'ultimo messaggio
-- del campo è dell'alunno.
create or replace function public.docente_dialoghi(p_token text, p_solo_aperti boolean default true)
returns jsonb language plpgsql security definer set search_path to '' as $$
begin
    perform private.alunni_docente(p_token);
    return (
        with fili as (
            select d.progress_id, d.campo,
                   count(*) filter (where d.autore = 'alunno' and d.letto_docente_il is null) as da_leggere,
                   (array_agg(d.autore order by d.creato_il desc))[1] as ultimo_autore,
                   max(d.creato_il) as ultimo_il
            from private.correzioni_dialogo d
            group by d.progress_id, d.campo
        )
        select coalesce(jsonb_agg(jsonb_build_object(
                   'progress_id', f.progress_id, 'campo', f.campo, 'da_leggere', f.da_leggere,
                   'senza_risposta', f.ultimo_autore = 'alunno', 'ultimo_il', f.ultimo_il,
                   'classe', p.class_code, 'codice', p.student_code, 'page_path', p.page_path,
                   'titolo', coalesce(c.pubblicata->>'titolo', e.titolo), 'chiave', c.pubblicata->>'verifica',
                   'messaggi', (select coalesce(jsonb_agg(jsonb_build_object('autore', d.autore, 'testo', d.testo,
                                    'creato_il', d.creato_il) order by d.creato_il), '[]'::jsonb)
                                from private.correzioni_dialogo d
                                where d.progress_id = f.progress_id and d.campo = f.campo))
                 order by f.ultimo_il desc), '[]'::jsonb)
        from fili f
        join public.progress p on p.id = f.progress_id
        left join private.verifiche_correzioni c on c.progress_id = p.id
        left join private.verifiche_elenco e on e.page_path = private.alunni_percorso(p.page_path)
        where p.school_year = private.progress_school_year(statement_timestamp())
          and (not coalesce(p_solo_aperti, true) or f.da_leggere > 0 or f.ultimo_autore = 'alunno')
    );
end;
$$;

create or replace function public.docente_dialogo(p_token text, p_id uuid)
returns jsonb language plpgsql security definer set search_path to '' as $$
begin
    perform private.alunni_docente(p_token);
    return private.dialogo_messaggi(p_id);
end;
$$;

-- Risposta del docente (autore «docente», segna come letti i messaggi di quel campo) o del correttore
-- (autore «correttore», non segna nulla: il docente deve comunque leggere).
create or replace function public.docente_dialogo_rispondi(p_token text, p_id uuid, p_campo text, p_testo text,
                                                           p_autore text default 'docente')
returns jsonb language plpgsql security definer set search_path to '' as $$
declare v_testo text := btrim(coalesce(p_testo, ''));
begin
    perform private.alunni_docente(p_token);
    if p_autore not in ('docente', 'correttore') then
        raise exception 'autore non valido' using errcode = '22023';
    end if;
    if char_length(v_testo) not between 1 and 1500 then
        raise exception 'messaggio troppo corto o troppo lungo' using errcode = '22023';
    end if;
    if not exists (select 1 from private.correzioni_dialogo d where d.progress_id = p_id and d.campo = p_campo) then
        raise exception 'dialogo non trovato' using errcode = '22023';
    end if;
    insert into private.correzioni_dialogo (progress_id, campo, autore, testo) values (p_id, p_campo, p_autore, v_testo);
    if p_autore = 'docente' then
        update private.correzioni_dialogo set letto_docente_il = now()
        where progress_id = p_id and campo = p_campo and autore = 'alunno' and letto_docente_il is null;
    end if;
    return private.dialogo_messaggi(p_id);
end;
$$;

create or replace function public.docente_dialogo_letto(p_token text, p_id uuid, p_campo text default null)
returns integer language plpgsql security definer set search_path to '' as $$
declare v_n integer;
begin
    perform private.alunni_docente(p_token);
    update private.correzioni_dialogo set letto_docente_il = now()
    where progress_id = p_id and (p_campo is null or campo = p_campo) and autore = 'alunno' and letto_docente_il is null;
    get diagnostics v_n = row_count;
    return v_n;
end;
$$;

revoke all on function public.progress_dialogo(text, text), public.progress_dialogo_scrivi(text, text, text, text),
    public.alunni_dialogo(text, uuid), public.alunni_dialogo_scrivi(text, uuid, text, text),
    public.docente_dialoghi(text, boolean), public.docente_dialogo(text, uuid),
    public.docente_dialogo_rispondi(text, uuid, text, text, text), public.docente_dialogo_letto(text, uuid, text)
    from public;
grant execute on function public.progress_dialogo(text, text), public.progress_dialogo_scrivi(text, text, text, text),
    public.alunni_dialogo(text, uuid), public.alunni_dialogo_scrivi(text, uuid, text, text),
    public.docente_dialoghi(text, boolean), public.docente_dialogo(text, uuid),
    public.docente_dialogo_rispondi(text, uuid, text, text, text), public.docente_dialogo_letto(text, uuid, text)
    to anon, authenticated, service_role;

commit;
