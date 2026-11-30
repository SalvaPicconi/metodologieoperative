-- Segnala gli avvisi del docente nell'elenco dei lavori già accessibili all'alunno.
begin;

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
               case
                   when p.school_year = v_anno
                     and c.pubblicata->>'nota' like E'Attività da completare.\n\nAvviso del docente%'
                       then coalesce(m.dati, '{}'::jsonb) || jsonb_build_object('avvisoDocente', true)
                   else m.dati
               end,
               k.compilati, k.totali,
               (p.school_year = v_anno
                and exists (select 1 from private.alunni_pagine g
                             where g.page_path = private.alunni_percorso(p.page_path) and g.abilitata))
          from public.progress p
          left join private.verifiche_correzioni c on c.progress_id = p.id
          cross join lateral (
              select case when jsonb_typeof(p.data->'_meta') = 'object'
                          then (p.data->'_meta') - 'avvisoDocente' end as dati
          ) m
          cross join lateral private.progress_conta(p.data) k
         where p.id in (select private.alunni_righe(v_profilo))
         order by p.updated_at desc nulls last, p.id
         limit 500;
end;
$$;

commit;
