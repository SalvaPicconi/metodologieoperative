begin;

-- La versione esposta resta consultabile durante le modifiche alla bozza.
alter table private.laboratorio_ssas_gruppi
    add column contributo_montagna jsonb;

create table private.laboratorio_ssas_rami (
    classe_id uuid not null references private.alunni_classi (id),
    profilo_id uuid not null references private.alunni_profili (id),
    tappa integer check (tappa between 1 and 6),
    testo text check (length(testo) <= 220),
    simbolo text check (simbolo in ('foglia','stella','ponte','scintilla','passo')),
    versione integer not null check (versione > 0),
    primary key (classe_id, profilo_id),
    check ((tappa is null and testo is null and simbolo is null)
        or (tappa is not null and (nullif(testo, '') is not null or simbolo is not null)))
);
alter table private.laboratorio_ssas_rami enable row level security;
revoke all on private.laboratorio_ssas_rami from public, anon, authenticated;

create function public.laboratorio_ssas_tappa_pronta(p_token text, p_tappa integer, p_versione integer)
returns jsonb language plpgsql volatile security definer set search_path to '' as $$
declare
    v_contesto record := private.laboratorio_ssas_contesto(p_token, p_tappa);
begin
    update private.laboratorio_ssas_gruppi g
       set contributo_montagna = jsonb_build_object(
           'tappa', g.tappa, 'sintesi', g.dati->>'sintesi',
           'competenze', g.dati->'competenze', 'conoscenze', g.dati->'conoscenze')
     where g.classe_id = v_contesto.classe_id and g.tappa = p_tappa
       and g.referente_id = v_contesto.profilo_id and g.versione = p_versione
       and length(btrim(g.dati->>'sintesi')) > 0
       and jsonb_array_length(g.dati->'competenze') > 0;
    if found then
        return jsonb_build_object('stato', 'condiviso');
    end if;
    return jsonb_build_object('stato', 'da_verificare');
end;
$$;

create function public.laboratorio_ssas_montagna(p_token text)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare
    v_contesto record := private.laboratorio_ssas_contesto(p_token, 1);
begin
    return jsonb_build_object(
        'gruppi', coalesce((
            select jsonb_agg(g.contributo_montagna order by g.tappa)
            from private.laboratorio_ssas_gruppi g
            where g.classe_id = v_contesto.classe_id and g.contributo_montagna is not null
        ), '[]'::jsonb),
        'rami', coalesce((
            select jsonb_agg(jsonb_build_object('tappa', r.tappa, 'testo', r.testo, 'simbolo', r.simbolo)
                             order by r.tappa, r.profilo_id)
            from private.laboratorio_ssas_rami r
            where r.classe_id = v_contesto.classe_id and r.tappa is not null
        ), '[]'::jsonb),
        'mio', (
            select jsonb_build_object('tappa', r.tappa, 'testo', r.testo,
                                      'simbolo', r.simbolo, 'versione', r.versione)
            from private.laboratorio_ssas_rami r
            where r.classe_id = v_contesto.classe_id and r.profilo_id = v_contesto.profilo_id
        )
    );
end;
$$;

-- Una condivisione per alunno e anno. Il ritiro cancella il contenuto e conserva
-- solo la versione per impedire che una scheda vecchia lo rimetta sulla montagna.
create function public.laboratorio_ssas_ramo(
    p_token text, p_tappa integer, p_testo text, p_simbolo text, p_versione integer
)
returns jsonb language plpgsql volatile security definer set search_path to '' as $$
declare
    v_contesto record := private.laboratorio_ssas_contesto(p_token, coalesce(p_tappa, 1));
    v_testo text := nullif(btrim(coalesce(p_testo, '')), '');
    v_simbolo text := nullif(p_simbolo, '');
    v_versione integer;
    v_ramo private.laboratorio_ssas_rami;
begin
    if p_versione is null or p_versione < 0 or length(v_testo) > 220
       or (v_simbolo is not null and v_simbolo not in ('foglia','stella','ponte','scintilla','passo'))
       or (p_tappa is null and (v_testo is not null or v_simbolo is not null))
       or (p_tappa is not null and v_testo is null and v_simbolo is null) then
        raise exception 'ramo non valido' using errcode = '22023';
    end if;

    if p_versione = 0 then
        insert into private.laboratorio_ssas_rami as r (classe_id, profilo_id, tappa, testo, simbolo, versione)
        values (v_contesto.classe_id, v_contesto.profilo_id, p_tappa, v_testo, v_simbolo, 1)
        on conflict (classe_id, profilo_id) do nothing returning r.versione into v_versione;
    else
        update private.laboratorio_ssas_rami r
           set tappa = p_tappa, testo = v_testo, simbolo = v_simbolo, versione = r.versione + 1
         where r.classe_id = v_contesto.classe_id and r.profilo_id = v_contesto.profilo_id
           and r.versione = p_versione
         returning r.versione into v_versione;
    end if;
    if v_versione is not null then
        return jsonb_build_object('stato', 'salvato', 'versione', v_versione);
    end if;

    select r.* into v_ramo from private.laboratorio_ssas_rami r
      where r.classe_id = v_contesto.classe_id and r.profilo_id = v_contesto.profilo_id;
    if found and v_ramo.tappa is not distinct from p_tappa
             and v_ramo.testo is not distinct from v_testo
             and v_ramo.simbolo is not distinct from v_simbolo then
        return jsonb_build_object('stato', 'salvato', 'versione', v_ramo.versione);
    end if;
    return jsonb_build_object('stato', 'modificato');
end;
$$;

revoke all on function public.laboratorio_ssas_tappa_pronta(text, integer, integer),
    public.laboratorio_ssas_montagna(text),
    public.laboratorio_ssas_ramo(text, integer, text, text, integer) from public, anon, authenticated;
grant execute on function public.laboratorio_ssas_tappa_pronta(text, integer, integer),
    public.laboratorio_ssas_montagna(text),
    public.laboratorio_ssas_ramo(text, integer, text, text, integer) to anon, authenticated;

notify pgrst, 'reload schema';
commit;
