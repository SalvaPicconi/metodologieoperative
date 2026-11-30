begin;

-- Il promemoria del docente ha un proprio ciclo di vita e rimane distinto dalla valutazione.
create table if not exists private.docente_avvisi (
    progress_id uuid primary key references public.progress(id) on delete cascade,
    testo text not null check (char_length(btrim(testo)) between 1 and 2500)
);
alter table private.docente_avvisi enable row level security;
revoke all on table private.docente_avvisi from public, anon, authenticated;

create or replace function private.avviso_testo(p_manual text, p_correzione jsonb)
returns text language sql immutable set search_path to '' as $$
    select coalesce(p_manual, case
        when p_correzione->>'nota' like E'Attività da completare.\n\nAvviso del docente%'
            then p_correzione->>'nota' end);
$$;
revoke all on function private.avviso_testo(text, jsonb) from public, anon, authenticated;

create or replace function public.docente_avvisi_elenco(p_token text, p_classe text)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare
    v_anno integer := private.alunni_anno_corrente();
begin
    perform private.alunni_docente(p_token);
    return (
        with iscritti as materialized (
            select i.id, i.codice, i.profilo_id
            from private.alunni_iscrizioni i
            join private.alunni_classi cl on cl.id = i.classe_id
            where i.school_year = v_anno and cl.school_year = v_anno
              and cl.sigla = private.alunni_sigla(p_classe)
        ), avvisi as (
            select i.id as iscrizione, p.id as lavoro, e.page_path,
                   private.avviso_testo(a.testo, c.pubblicata) as testo
            from iscritti i
            cross join lateral private.alunni_righe(i.profilo_id) r(id)
            join public.progress p on p.id = r.id and p.school_year = v_anno
            join private.verifiche_elenco e on e.page_path = private.alunni_percorso(p.page_path)
            left join private.docente_avvisi a on a.progress_id = p.id
            left join private.verifiche_correzioni c on c.progress_id = p.id
        )
        select jsonb_build_object(
            'anno', v_anno,
            'alunni', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'codice', codice) order by codice)
                from iscritti), '[]'::jsonb),
            'attivita', coalesce((select jsonb_agg(jsonb_build_object('page_path', e.page_path, 'titolo', e.titolo) order by e.titolo)
                from private.verifiche_elenco e), '[]'::jsonb),
            'avvisi', coalesce((select jsonb_agg(to_jsonb(a) order by a.iscrizione, a.page_path)
                from avvisi a where a.testo is not null), '[]'::jsonb)
        )
    );
end;
$$;

create or replace function public.docente_avviso_salva(
    p_token text, p_classe text, p_iscrizione uuid, p_pagina text, p_lavoro uuid,
    p_testo text, p_precedente text
)
returns uuid language plpgsql security definer set search_path to '' as $$
declare
    v_anno integer := private.alunni_anno_corrente();
    v_classe text := private.alunni_sigla(p_classe);
    v_pagina text := private.alunni_percorso(p_pagina);
    v_testo text := btrim(p_testo);
    v_iscr private.alunni_iscrizioni;
    v_lavoro uuid;
    v_precedente text;
begin
    perform private.alunni_docente(p_token);
    if v_testo is null or char_length(v_testo) not between 1 and 2500 then
        raise exception 'Scrivi un avviso da 1 a 2500 caratteri.' using errcode = '22023';
    end if;
    if not exists(select 1 from private.verifiche_elenco e where e.page_path = v_pagina) then
        raise exception 'Scegli un’attività presente nell’elenco.' using errcode = '22023';
    end if;
    select i.* into v_iscr from private.alunni_iscrizioni i
      join private.alunni_classi cl on cl.id = i.classe_id
     where i.id = p_iscrizione and i.school_year = v_anno and cl.school_year = v_anno and cl.sigla = v_classe;
    if not found then
        raise exception 'L’alunno non risulta nella classe selezionata.' using errcode = '22023';
    end if;

    select p.id into v_lavoro from public.progress p
     where p.school_year = v_anno and private.alunni_percorso(p.page_path) = v_pagina
       and (p_lavoro is null or p.id = p_lavoro)
       and p.id in (select private.alunni_righe(v_iscr.profilo_id))
     order by p.updated_at desc nulls last, p.id limit 1 for update;
    if v_lavoro is null then
        if p_lavoro is not null or p_precedente is not null then
            raise exception 'Il lavoro non risulta attribuito all’alunno selezionato.' using errcode = '22023';
        end if;
        if exists (
            select 1 from public.progress p where p.school_year = v_anno
              and private.alunni_percorso(p.page_path) = v_pagina
              and private.alunni_codice(p.student_code) = private.alunni_codice(v_iscr.codice)
        ) then
            raise exception 'Esiste un salvataggio con questo codice da abbinare all’alunno.' using errcode = '22023';
        end if;
        insert into public.progress (class_code, student_code, page_path, data, updated_at, school_year, profilo_id)
        values (lower(v_classe), lower(v_iscr.codice), v_pagina, '{"_meta":{"origine":"avviso_docente"}}'::jsonb,
                statement_timestamp(), v_anno, v_iscr.profilo_id)
        on conflict (school_year, student_code, page_path) do nothing returning id into v_lavoro;
        if v_lavoro is null then
            raise exception 'È comparso un nuovo salvataggio. Aggiorna l’elenco e riprova.' using errcode = '40001';
        end if;
    end if;
    select private.avviso_testo(a.testo, c.pubblicata) into v_precedente
      from public.progress p
      left join private.docente_avvisi a on a.progress_id = p.id
      left join private.verifiche_correzioni c on c.progress_id = p.id
     where p.id = v_lavoro;
    if v_precedente is distinct from p_precedente then
        raise exception 'L’avviso è cambiato. Aggiorna l’elenco e riprova.' using errcode = '40001';
    end if;
    insert into private.docente_avvisi (progress_id, testo) values (v_lavoro, v_testo)
    on conflict (progress_id) do update set testo = excluded.testo;
    return v_lavoro;
end;
$$;

create or replace function public.alunni_correzione(p_token text, p_id uuid)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare
    v_profilo uuid := private.alunni_sessione(p_token);
begin
    return (
        select case when a.testo is null then c.pubblicata
                    else coalesce(c.pubblicata, jsonb_build_object('tipo','compito','titolo',e.titolo))
                         || jsonb_build_object('avviso_docente', a.testo) end
        from public.progress p
        left join private.docente_avvisi a on a.progress_id = p.id
        left join private.verifiche_correzioni c on c.progress_id = p.id
        left join private.verifiche_elenco e on e.page_path = private.alunni_percorso(p.page_path)
        where p.id = p_id and p.id in (select private.alunni_righe(v_profilo))
    );
end;
$$;

create or replace function public.alunni_lavori(p_token text)
returns table (id uuid, page_path text, school_year integer, updated_at timestamptz, classe text,
               meta jsonb, compilati integer, totali integer, modificabile boolean)
language plpgsql security definer set search_path to '' as $$
declare
    v_profilo uuid := private.alunni_sessione(p_token);
    v_anno integer := private.alunni_anno_corrente();
begin
    return query
        select p.id, private.alunni_percorso(p.page_path), p.school_year, p.updated_at, p.class_code,
               case when p.school_year = v_anno and private.avviso_testo(a.testo,c.pubblicata) is not null
                    then coalesce(m.dati,'{}'::jsonb) || jsonb_build_object('avvisoDocente',true)
                    else m.dati end,
               k.compilati, k.totali,
               (p.school_year = v_anno and exists(select 1 from private.alunni_pagine g
                    where g.page_path = private.alunni_percorso(p.page_path) and g.abilitata))
          from public.progress p
          left join private.docente_avvisi a on a.progress_id = p.id
          left join private.verifiche_correzioni c on c.progress_id = p.id
          cross join lateral (select case when jsonb_typeof(p.data->'_meta') = 'object'
                                           then (p.data->'_meta') - 'avvisoDocente' end dati) m
          cross join lateral private.progress_conta(p.data) k
         where p.id in (select private.alunni_righe(v_profilo))
         order by p.updated_at desc nulls last, p.id limit 500;
end;
$$;

revoke all on function public.docente_avvisi_elenco(text,text),
    public.docente_avviso_salva(text,text,uuid,text,uuid,text,text) from public, anon, authenticated;
grant execute on function public.docente_avvisi_elenco(text,text),
    public.docente_avviso_salva(text,text,uuid,text,uuid,text,text) to anon, authenticated;

commit;
