-- Solo codici ufficiali (decisione del docente del 23/12/2026).
-- In tutto il sito l'alunno entra e salva solo con la classe e il codice ufficiali: quelli delle iscrizioni
-- dell'anno in corso nelle classi del docente (private.alunni_iscrizioni, dopo l'unificazione delle grafie).
-- Una grafia diversa, anche se già unita come variante, non apre più l'area e non salva nelle attività:
-- l'alunno riceve un errore e deve usare il codice ufficiale. Il codice di prova del docente resta valido.
-- Un alunno nuovo lo aggiunge il docente dall'Area docente (alunni_docente_aggiungi).
-- Interruttore: private.alunni_config.solo_codici_ufficiali (false = comportamento di prima).

alter table private.alunni_config add column if not exists solo_codici_ufficiali boolean not null default false;
alter table private.alunni_config add column if not exists classi_ufficiali text[] not null default '{}';

-- Vero se classe e codice sono quelli ufficiali dell'anno in corso (o se il controllo è spento).
create or replace function private.alunni_codice_ufficiale(p_classe text, p_codice text)
returns boolean language plpgsql stable security definer set search_path to '' as $$
declare
    v_cfg private.alunni_config;
    v_classe text := private.alunni_sigla(p_classe);
    v_codice text := private.alunni_codice(p_codice);
begin
    select * into v_cfg from private.alunni_config c where c.singleton;
    if v_cfg is null or not v_cfg.solo_codici_ufficiali then
        return true;
    end if;
    if exists (select 1 from private.alunni_codici_prova k where k.codice = v_codice) then
        return true;
    end if;
    return exists (select 1 from private.alunni_iscrizioni i join private.alunni_classi c on c.id = i.classe_id
                    where i.school_year = private.alunni_anno_corrente()
                      and c.sigla = v_classe and i.codice = v_codice
                      and (cardinality(v_cfg.classi_ufficiali) = 0 or c.sigla = any (v_cfg.classi_ufficiali)));
end;
$$;

-- Controllo per le pagine: classe e codice sono ufficiali?
create or replace function public.alunni_codice_verifica(p_classe text, p_codice text)
returns boolean language sql stable security definer set search_path to '' as $$
    select private.alunni_codice_ufficiale(p_classe, p_codice);
$$;
revoke all on function public.alunni_codice_verifica(text, text) from public;
grant execute on function public.alunni_codice_verifica(text, text) to anon, authenticated;

-- Salvataggio delle attività con classe e codice: rifiuta i codici non ufficiali.
create or replace function public.progress_salva(p_class_code text, p_student_code text, p_page_path text, p_data jsonb)
returns void language plpgsql security definer set search_path to '' as $$
declare
    saved_at timestamptz := statement_timestamp();
begin
    if coalesce(btrim(p_student_code), '') = '' or length(p_student_code) > 60 then
        raise exception 'codice studente non valido' using errcode = '22023';
    end if;
    if coalesce(btrim(p_page_path), '') = '' or length(p_page_path) > 300 then
        raise exception 'pagina non valida' using errcode = '22023';
    end if;
    if p_class_code is not null and length(p_class_code) > 40 then
        raise exception 'classe non valida' using errcode = '22023';
    end if;
    if p_data is null or jsonb_typeof(p_data) <> 'object' then
        raise exception 'dati non validi' using errcode = '22023';
    end if;
    if not private.alunni_codice_ufficiale(p_class_code, p_student_code) then
        raise exception 'classe o codice non riconosciuti' using errcode = '42501', hint = 'codice_non_ufficiale';
    end if;
    insert into public.progress (class_code, student_code, page_path, data, updated_at, school_year)
    values (p_class_code, p_student_code, p_page_path, p_data, saved_at, private.progress_school_year(saved_at))
    on conflict (school_year, student_code, page_path)
    do update set class_code = excluded.class_code,
                  data = excluded.data,
                  updated_at = excluded.updated_at;
end;
$$;

-- Ingresso in «I miei lavori»: con il controllo acceso vale solo il codice ufficiale (non le varianti).
create or replace function public.alunni_accesso(p_classe text, p_codice text)
returns table (esito text, token text, scade_il timestamptz, classe text, codice text)
language plpgsql security definer set search_path to '' as $$
declare
    v_cfg private.alunni_config;
    v_headers jsonb;
    v_origine text;
    v_anno integer := private.alunni_anno_corrente();
    v_classe text := private.alunni_sigla(p_classe);
    v_codice text := private.alunni_codice(p_codice);
    v_iscr private.alunni_iscrizioni;
    v_token text;
    v_scade timestamptz;
begin
    select * into v_cfg from private.alunni_config c where c.singleton;
    if v_cfg is null or not v_cfg.ingresso_attivo then
        return query select 'non_disponibile'::text, null::text, null::timestamptz, null::text, null::text;
        return;
    end if;
    begin
        v_headers := nullif(current_setting('request.headers', true), '')::jsonb;
    exception when others then v_headers := null;
    end;
    v_origine := left(encode(extensions.digest(coalesce(v_headers ->> 'cf-connecting-ip',
                     btrim(split_part(v_headers ->> 'x-forwarded-for', ',', 1)), 'sconosciuta'), 'sha256'), 'hex'), 16);
    delete from private.alunni_tentativi t where t.avvenuto_il < now() - interval '1 day';
    if (select count(*) from private.alunni_tentativi t
         where not t.riuscito and t.origine = v_origine and t.avvenuto_il > now() - interval '15 minutes') >= 60 then
        return query select 'troppi_tentativi'::text, null::text, null::timestamptz, null::text, null::text;
        return;
    end if;
    if v_cfg.solo_codici_ufficiali then
        if private.alunni_codice_ufficiale(v_classe, v_codice) then
            select i.* into v_iscr
              from private.alunni_iscrizioni i join private.alunni_classi c on c.id = i.classe_id
             where i.school_year = v_anno and c.sigla = v_classe and i.codice = v_codice
             limit 1;
        end if;
    else
        select i.* into v_iscr
          from private.alunni_iscrizioni i join private.alunni_classi c on c.id = i.classe_id
         where i.school_year = v_anno
           and ((c.sigla = v_classe and i.codice = v_codice)
                or exists (select 1 from private.alunni_varianti v where v.iscrizione_id = i.id and v.stato = 'unita'
                            and v.classe = v_classe and v.codice = v_codice))
         limit 1;
        if v_iscr.id is null and exists (select 1 from public.progress p where p.school_year = v_anno
                                            and private.alunni_sigla(p.class_code) = v_classe
                                            and private.alunni_codice(p.student_code) = v_codice) then
            perform private.alunni_unifica(v_anno);
            select i.* into v_iscr
              from private.alunni_iscrizioni i join private.alunni_classi c on c.id = i.classe_id
             where i.school_year = v_anno
               and ((c.sigla = v_classe and i.codice = v_codice)
                    or exists (select 1 from private.alunni_varianti v where v.iscrizione_id = i.id and v.stato = 'unita'
                                and v.classe = v_classe and v.codice = v_codice))
             limit 1;
        end if;
    end if;
    -- Codice di prova del docente: entra in ogni classe dell'anno, anche senza salvataggi.
    if v_iscr.id is null and exists (select 1 from private.alunni_codici_prova k where k.codice = v_codice) then
        perform private.alunni_iscrizione_prova(v_anno, v_classe, v_codice);
        select i.* into v_iscr
          from private.alunni_iscrizioni i join private.alunni_classi c on c.id = i.classe_id
         where i.school_year = v_anno and c.sigla = v_classe and i.codice = v_codice
         limit 1;
    end if;
    if v_iscr.id is null then
        insert into private.alunni_tentativi (riuscito, origine) values (false, v_origine);
        return query select 'non_riconosciuto'::text, null::text, null::timestamptz, null::text, null::text;
        return;
    end if;
    insert into private.alunni_tentativi (riuscito, origine) values (true, v_origine);
    delete from private.alunni_sessioni s where s.scade_il < now() - interval '7 days';
    v_token := encode(extensions.gen_random_bytes(32), 'hex');
    v_scade := now() + v_cfg.durata_sessione;
    insert into private.alunni_sessioni (token_hash, profilo_id, scade_il)
    values (encode(extensions.digest(v_token, 'sha256'), 'hex'), v_iscr.profilo_id, v_scade);
    return query select 'ok'::text, v_token, v_scade,
        (select c.sigla from private.alunni_classi c where c.id = v_iscr.classe_id), v_iscr.codice;
end;
$$;

-- Il docente aggiunge un alunno nuovo (classe e codice ufficiali per l'anno in corso).
create or replace function public.alunni_docente_aggiungi(p_token text, p_sigla text, p_codice text)
returns jsonb language plpgsql volatile security definer set search_path to '' as $$
declare
    v_doc text := private.alunni_docente(p_token);
    v_anno integer := private.alunni_anno_corrente();
    v_sigla text := private.alunni_sigla(p_sigla);
    v_codice text := private.alunni_codice(p_codice);
    v_classe uuid;
    v_profilo uuid;
begin
    if v_sigla !~ '^[1-5][A-Z]{1,4}$' or v_codice !~ '^[A-Z0-9]{2,60}$' then
        raise exception 'classe o codice non validi' using errcode = '22023';
    end if;
    insert into private.alunni_classi (school_year, sigla) values (v_anno, v_sigla) on conflict do nothing;
    select id into v_classe from private.alunni_classi where school_year = v_anno and sigla = v_sigla;
    if exists (select 1 from private.alunni_iscrizioni where classe_id = v_classe and codice = v_codice) then
        return jsonb_build_object('esito', 'esiste');
    end if;
    insert into private.alunni_profili default values returning id into v_profilo;
    insert into private.alunni_iscrizioni (profilo_id, classe_id, school_year, codice)
    values (v_profilo, v_classe, v_anno, v_codice);
    perform private.alunni_registra('alunno_aggiunto', v_profilo, null,
        jsonb_build_object('classe', v_sigla, 'codice', v_codice), v_doc);
    return jsonb_build_object('esito', 'aggiunto');
end;
$$;
revoke all on function public.alunni_docente_aggiungi(text, text, text) from public;
grant execute on function public.alunni_docente_aggiungi(text, text, text) to anon, authenticated;

-- Stato e interruttore del controllo, per l'Area docente.
create or replace function public.alunni_docente_codici_ufficiali(p_token text, p_attivo boolean default null)
returns jsonb language plpgsql volatile security definer set search_path to '' as $$
declare
    v_doc text := private.alunni_docente(p_token);
    v_cfg private.alunni_config;
begin
    if p_attivo is not null then
        update private.alunni_config set solo_codici_ufficiali = p_attivo, aggiornato_il = now() where singleton;
        perform private.alunni_registra(case when p_attivo then 'codici_ufficiali_attivi' else 'codici_ufficiali_spenti' end,
            null, null, '{}'::jsonb, v_doc);
    end if;
    select * into v_cfg from private.alunni_config where singleton;
    return jsonb_build_object('attivo', v_cfg.solo_codici_ufficiali, 'classi', to_jsonb(v_cfg.classi_ufficiali));
end;
$$;
revoke all on function public.alunni_docente_codici_ufficiali(text, boolean) from public;
grant execute on function public.alunni_docente_codici_ufficiali(text, boolean) to anon, authenticated;

-- Avvio: classi del docente nell'a.s. 2026/27. Il controllo si accende insieme alla pubblicazione delle pagine
-- che mostrano l'errore (alunni_docente_codici_ufficiali o update di solo_codici_ufficiali), non prima.
update private.alunni_config
   set classi_ufficiali = array['2SB', '3SA', '3SB', '4SB', '5SA'], aggiornato_il = now()
 where singleton;
