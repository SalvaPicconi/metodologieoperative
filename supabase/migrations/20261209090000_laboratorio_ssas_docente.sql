begin;

-- «La strada delle competenze» nell'Area docente: il docente legge, per una classe quinta e un anno
-- scolastico, le sei schede di gruppo (bozza attuale e versione esposta sulla montagna) e i rami
-- personali con il codice di chi li ha scritti, più l'elenco degli iscritti per vedere chi manca.
-- Sola lettura, con la sessione docente verificata dal database. Le funzioni degli alunni non cambiano.
create function public.laboratorio_ssas_docente(p_token text, p_school_year integer, p_sigla text)
returns jsonb language plpgsql volatile security definer set search_path to '' as $$
declare
    v_doc text := private.alunni_docente(p_token);
    v_sigla text := private.alunni_sigla(p_sigla);
    v_classe uuid;
begin
    if p_school_year is null or v_sigla is null then
        raise exception 'classe non valida' using errcode = '22023';
    end if;
    select c.id into v_classe from private.alunni_classi c
     where c.school_year = p_school_year and c.sigla = v_sigla;
    if v_classe is null then
        return jsonb_build_object('gruppi', '[]'::jsonb, 'rami', '[]'::jsonb, 'alunni', '[]'::jsonb);
    end if;
    return jsonb_build_object(
        'gruppi', coalesce((
            select jsonb_agg(jsonb_build_object(
                       'tappa', g.tappa,
                       'referente', i.codice,
                       'dati', g.dati,
                       'versione', g.versione,
                       'aggiornato_il', g.aggiornato_il,
                       'montagna', g.contributo_montagna,
                       -- La versione esposta coincide con la bozza attuale?
                       'allineato', g.contributo_montagna is not null
                           and g.contributo_montagna->>'sintesi' is not distinct from g.dati->>'sintesi'
                           and g.contributo_montagna->'competenze' is not distinct from g.dati->'competenze'
                           and g.contributo_montagna->'conoscenze' is not distinct from g.dati->'conoscenze')
                   order by g.tappa)
              from private.laboratorio_ssas_gruppi g
              left join private.alunni_iscrizioni i
                     on i.profilo_id = g.referente_id and i.school_year = p_school_year
             where g.classe_id = v_classe), '[]'::jsonb),
        'rami', coalesce((
            select jsonb_agg(jsonb_build_object(
                       'codice', i.codice, 'tappa', r.tappa, 'testo', r.testo,
                       'simbolo', r.simbolo, 'versione', r.versione)
                   order by r.tappa nulls last, i.codice)
              from private.laboratorio_ssas_rami r
              left join private.alunni_iscrizioni i
                     on i.profilo_id = r.profilo_id and i.school_year = p_school_year
             where r.classe_id = v_classe), '[]'::jsonb),
        'alunni', coalesce((
            select jsonb_agg(i.codice order by i.codice)
              from private.alunni_iscrizioni i
             where i.classe_id = v_classe), '[]'::jsonb)
    );
end;
$$;

revoke all on function public.laboratorio_ssas_docente(text, integer, text) from public, anon, authenticated;
grant execute on function public.laboratorio_ssas_docente(text, integer, text) to anon, authenticated;

notify pgrst, 'reload schema';
commit;
