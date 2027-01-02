-- «Consegna» in «I miei lavori» (decisione del docente, 02/01/2027): il voto si dà solo ai lavori consegnati.
-- La consegna sta in una tabella a parte: risposte, versioni e correzioni salvate non cambiano.
-- Le pagine con una consegna propria (animazione, dossier di Ada) restano com'erano e valgono come consegnate.
begin;

create table if not exists private.consegne_lavori (
    progress_id uuid primary key references public.progress(id) on delete cascade,
    consegnato_il timestamptz not null default now()
);
alter table private.consegne_lavori enable row level security;
revoke all on private.consegne_lavori from public, anon, authenticated;

create or replace function private.lavoro_consegnato(p_id uuid, p_dati jsonb)
returns boolean language sql stable set search_path to '' as $$
    select coalesce(p_dati->'_anim_consegnato' = 'true'::jsonb, false)
        or coalesce(p_dati->'_ada_consegnato' = 'true'::jsonb, false)
        or exists (select 1 from private.consegne_lavori c where c.progress_id = p_id);
$$;
revoke all on function private.lavoro_consegnato(uuid, jsonb) from public, anon, authenticated;

-- Completato (soglia dell'85%) e ancora senza voto: si può consegnare.
create or replace function private.lavoro_attende_voto(p_tipo text, p_stato text, p_pubblicata jsonb)
returns boolean language sql immutable set search_path to '' as $$
    select coalesce(p_tipo = 'compito' and p_stato in ('da_correggere', 'bozza', 'pubblicata')
        and nullif(btrim(p_pubblicata->>'voto'), '') is null, false);
$$;
revoke all on function private.lavoro_attende_voto(text, text, jsonb) from public, anon, authenticated;

create or replace function public.alunni_lavori(p_token text)
returns table (id uuid, page_path text, school_year integer, updated_at timestamptz, classe text,
               meta jsonb, compilati integer, totali integer, modificabile boolean)
language plpgsql volatile security definer set search_path to '' as $$
declare
    v_profilo uuid := private.alunni_sessione(p_token);
    v_anno integer := private.alunni_anno_corrente();
begin
    return query
        select p.id, private.alunni_percorso(p.page_path), p.school_year, p.updated_at, p.class_code,
               case when p.school_year = v_anno and private.avviso_testo(a.testo,c.pubblicata) is not null
                    then coalesce(m.dati,'{}'::jsonb) || jsonb_build_object('avvisoDocente',true)
                    else coalesce(m.dati,'{}'::jsonb) end
                 || jsonb_build_object('statoLavoro', s.stato,
                        'consegnato', s.attende and s.consegnato,
                        'daConsegnare', s.attende and not s.consegnato and s.modificabile),
               k.compilati, k.totali, s.modificabile
          from public.progress p
          left join private.docente_avvisi a on a.progress_id = p.id
          left join private.verifiche_correzioni c on c.progress_id = p.id
          left join private.verifiche_elenco e on e.page_path = private.alunni_percorso(p.page_path)
          cross join lateral (select case when jsonb_typeof(p.data->'_meta') = 'object'
                                           then (p.data->'_meta') - 'avvisoDocente' end dati) m
          cross join lateral private.progress_conta(p.data) k
          cross join lateral (select private.stato_completamento_lavoro(
                    e.chiave, p.data, c.pubblicata, c.progress_id is not null, p.class_code, p.school_year) as stato) t
          cross join lateral (select t.stato, private.lavoro_attende_voto(e.tipo, t.stato, c.pubblicata) as attende,
                    private.lavoro_consegnato(p.id, p.data) as consegnato,
                    (p.school_year = v_anno and exists(select 1 from private.alunni_pagine g
                        where g.page_path = private.alunni_percorso(p.page_path) and g.abilitata)) as modificabile) s
         where p.id in (select private.alunni_righe(v_profilo))
         order by p.updated_at desc nulls last, p.id limit 500;
end;
$$;

create or replace function public.alunni_lavoro_consegna(p_token text, p_id uuid)
returns jsonb language plpgsql volatile security definer set search_path to '' as $$
declare
    v_profilo uuid := private.alunni_sessione(p_token);
    v_riga public.progress;
    v_attende boolean;
    v_il timestamptz;
begin
    select p.* into v_riga from public.progress p
     where p.id = p_id and p.id in (select private.alunni_righe(v_profilo))
       and p.school_year = private.alunni_anno_corrente()
       and exists (select 1 from private.alunni_pagine g
                    where g.page_path = private.alunni_percorso(p.page_path) and g.abilitata)
       for update;
    if v_riga.id is null then
        raise exception 'lavoro non trovato' using errcode = '22023', hint = 'non_trovato';
    end if;
    select private.lavoro_attende_voto(e.tipo, private.stato_completamento_lavoro(
               e.chiave, v_riga.data, c.pubblicata, c.progress_id is not null, v_riga.class_code, v_riga.school_year), c.pubblicata)
      into v_attende
      from private.verifiche_elenco e left join private.verifiche_correzioni c on c.progress_id = v_riga.id
     where e.page_path = private.alunni_percorso(v_riga.page_path);
    if v_attende is not true then
        raise exception 'il lavoro non è ancora completo oppure ha già un voto' using errcode = '22023', hint = 'incompleto';
    end if;
    insert into private.consegne_lavori as c (progress_id) values (v_riga.id) on conflict (progress_id) do nothing;
    select c.consegnato_il into v_il from private.consegne_lavori c where c.progress_id = v_riga.id;
    return jsonb_build_object('consegnato_il', v_il);
end;
$$;
revoke all on function public.alunni_lavoro_consegna(text, uuid) from public;
grant execute on function public.alunni_lavoro_consegna(text, uuid) to anon, authenticated;

-- Il correttore legge qui se il lavoro è stato consegnato.
create or replace function public.verifiche_docente_apri(p_token text, p_id uuid)
returns jsonb language plpgsql volatile security definer set search_path to '' as $$
declare
    v_doc text := private.alunni_docente(p_token);
begin
    return (select jsonb_build_object(
                'id', p.id, 'chiave', e.chiave, 'class_code', p.class_code, 'student_code', p.student_code,
                'school_year', p.school_year, 'updated_at', p.updated_at, 'data', p.data,
                'bozza', c.bozza, 'pubblicata', c.pubblicata, 'revisione', coalesce(c.revisione, 0),
                'consegnato_il', n.consegnato_il)
              from public.progress p
              join private.verifiche_elenco e on e.page_path = private.alunni_percorso(p.page_path)
              left join private.verifiche_correzioni c on c.progress_id = p.id
              left join private.consegne_lavori n on n.progress_id = p.id
             where p.id = p_id);
end;
$$;

commit;
