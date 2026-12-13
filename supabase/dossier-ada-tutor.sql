create table private.dossier_ada_tutor_quota (
    profilo_id uuid primary key references private.alunni_profili(id) on delete cascade,
    anno integer not null,
    richieste integer not null check (richieste between 1 and 5)
);
alter table private.dossier_ada_tutor_quota enable row level security;
revoke all on private.dossier_ada_tutor_quota from public, anon, authenticated;

-- Solo la funzione Edge può registrare un messaggio del tutor.
create function public.dossier_ada_tutor_autorizza(p_token text)
returns text language plpgsql volatile security definer set search_path to '' as $$
declare
    v_profilo uuid := private.alunni_sessione(p_token);
    v_lavoro jsonb := public.alunni_lavoro_apri(p_token, '/materiali/quinto/dossier-ada.html');
    v_anno integer := private.alunni_anno_corrente();
begin
    if (v_lavoro->'modificabile') is distinct from 'true'::jsonb
       or (v_lavoro->'data'->'_ada_consegnato') is not distinct from 'true'::jsonb then
        return 'non_modificabile';
    end if;

    insert into private.dossier_ada_tutor_quota as q (profilo_id, anno, richieste)
    values (v_profilo, v_anno, 1)
    on conflict (profilo_id) do update
        set anno = excluded.anno,
            richieste = case when q.anno = excluded.anno then q.richieste + 1 else 1 end
        where q.anno < excluded.anno or (q.anno = excluded.anno and q.richieste < 5);
    return case when found then 'ok' else 'limite' end;
end;
$$;
revoke all on function public.dossier_ada_tutor_autorizza(text) from public, anon, authenticated;
grant execute on function public.dossier_ada_tutor_autorizza(text) to service_role;
