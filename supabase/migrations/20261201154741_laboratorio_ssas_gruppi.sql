begin;

-- Sei schede per classe e anno. La classe appartiene già all'anno dell'iscrizione.
create table private.laboratorio_ssas_gruppi (
    classe_id uuid not null references private.alunni_classi (id),
    tappa integer not null check (tappa between 1 and 6),
    referente_id uuid not null references private.alunni_profili (id),
    dati jsonb not null,
    versione integer not null default 1 check (versione > 0),
    aggiornato_il timestamptz not null default statement_timestamp(),
    primary key (classe_id, tappa)
);

alter table private.laboratorio_ssas_gruppi enable row level security;
revoke all on table private.laboratorio_ssas_gruppi from public, anon, authenticated;

-- L'accesso usa la sessione registrata di «I miei lavori». Classe e anno
-- si ricavano dall'iscrizione attuale, mai dal modulo inviato dal browser.
create function private.laboratorio_ssas_contesto(
    p_token text, p_tappa integer, out profilo_id uuid, out classe_id uuid
)
returns record language plpgsql volatile set search_path to '' as $$
declare
    v_profilo uuid;
begin
    if p_tappa is null or p_tappa not between 1 and 6 then
        raise exception 'tappa non valida' using errcode = '22023';
    end if;
    v_profilo := private.alunni_sessione(p_token);
    profilo_id := v_profilo;
    select i.classe_id into classe_id
      from private.alunni_iscrizioni i
      join private.alunni_classi c on c.id = i.classe_id
     where i.id = private.alunni_iscrizione_corrente(v_profilo) and c.sigla like '5%';
    if classe_id is null then
        raise exception 'classe non autorizzata' using errcode = '42501', hint = 'classe';
    end if;
end;
$$;

revoke all on function private.laboratorio_ssas_contesto(text, integer) from public, anon, authenticated;

create function public.laboratorio_ssas_apri(p_token text, p_tappa integer)
returns jsonb language plpgsql volatile security definer set search_path to '' as $$
declare
    v_contesto record := private.laboratorio_ssas_contesto(p_token, p_tappa);
    v_riga private.laboratorio_ssas_gruppi;
begin
    select g.* into v_riga from private.laboratorio_ssas_gruppi g
     where g.classe_id = v_contesto.classe_id and g.tappa = p_tappa;
    if not found then
        return jsonb_build_object('stato', 'nuovo', 'versione', 0);
    end if;
    if v_riga.referente_id <> v_contesto.profilo_id then
        return jsonb_build_object('stato', 'occupato');
    end if;
    return jsonb_build_object('stato', 'salvato', 'versione', v_riga.versione, 'dati', v_riga.dati);
end;
$$;

create function public.laboratorio_ssas_salva(
    p_token text, p_tappa integer, p_dati jsonb, p_versione integer
)
returns jsonb language plpgsql volatile security definer set search_path to '' as $$
declare
    v_contesto record := private.laboratorio_ssas_contesto(p_token, p_tappa);
    v_riga private.laboratorio_ssas_gruppi;
    v_dati jsonb;
    v_versione integer;
begin
    if p_versione is null or p_versione < 0
       or jsonb_typeof(p_dati) is distinct from 'object' or pg_column_size(p_dati) > 8192
       or jsonb_typeof(p_dati->'nome') is distinct from 'string'
       or jsonb_typeof(p_dati->'compagni') is distinct from 'string'
       or jsonb_typeof(p_dati->'sintesi') is distinct from 'string'
       or jsonb_typeof(p_dati->'conoscenze') is distinct from 'array'
       or jsonb_typeof(p_dati->'competenze') is distinct from 'array'
       or length(btrim(p_dati->>'nome')) not between 1 and 80
       or length(btrim(p_dati->>'compagni')) not between 1 and 240
       or length(p_dati->>'sintesi') > 500 then
        raise exception 'scheda non valida' using errcode = '22023';
    end if;
    if jsonb_array_length(p_dati->'conoscenze') > 4
       or jsonb_array_length(p_dati->'competenze') > 10
       or exists (select from jsonb_array_elements_text(p_dati->'conoscenze') s(valore)
                   where s.valore is null or s.valore !~ '^K[1-4]$')
       or exists (select from jsonb_array_elements_text(p_dati->'competenze') s(valore)
                   where s.valore is null or s.valore !~ '^C([1-9]|10)$') then
        raise exception 'conoscenze o competenze non valide' using errcode = '22023';
    end if;
    v_dati := jsonb_build_object(
        'nome', btrim(p_dati->>'nome'), 'compagni', btrim(p_dati->>'compagni'), 'sintesi', btrim(p_dati->>'sintesi'),
        'conoscenze', (select coalesce(jsonb_agg(distinct s.valore order by s.valore), '[]'::jsonb)
                        from jsonb_array_elements_text(p_dati->'conoscenze') s(valore)),
        'competenze', (select coalesce(jsonb_agg(distinct s.valore order by s.valore), '[]'::jsonb)
                        from jsonb_array_elements_text(p_dati->'competenze') s(valore))
    );

    if p_versione = 0 then
        insert into private.laboratorio_ssas_gruppi as g (classe_id, tappa, referente_id, dati)
        values (v_contesto.classe_id, p_tappa, v_contesto.profilo_id, v_dati)
        on conflict (classe_id, tappa) do nothing returning g.versione into v_versione;
    else
        update private.laboratorio_ssas_gruppi g
           set dati = v_dati, versione = g.versione + 1, aggiornato_il = statement_timestamp()
         where g.classe_id = v_contesto.classe_id and g.tappa = p_tappa
           and g.referente_id = v_contesto.profilo_id and g.versione = p_versione
         returning g.versione into v_versione;
    end if;
    if v_versione is not null then
        return jsonb_build_object('stato', 'salvato', 'versione', v_versione);
    end if;

    -- Dopo una risposta persa, ripetere lo stesso salvataggio restituisce la conferma.
    select g.* into v_riga from private.laboratorio_ssas_gruppi g
     where g.classe_id = v_contesto.classe_id and g.tappa = p_tappa;
    if found and v_riga.referente_id <> v_contesto.profilo_id then
        return jsonb_build_object('stato', 'occupato');
    end if;
    if v_riga.dati = v_dati then
        return jsonb_build_object('stato', 'salvato', 'versione', v_riga.versione);
    end if;
    return jsonb_build_object('stato', 'modificato');
end;
$$;

revoke all on function public.laboratorio_ssas_apri(text, integer),
    public.laboratorio_ssas_salva(text, integer, jsonb, integer) from public, anon, authenticated;
grant execute on function public.laboratorio_ssas_apri(text, integer),
    public.laboratorio_ssas_salva(text, integer, jsonb, integer) to anon, authenticated;

notify pgrst, 'reload schema';
commit;
