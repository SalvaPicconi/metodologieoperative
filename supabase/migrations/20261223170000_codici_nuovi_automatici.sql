-- Alunni nuovi senza intervento del docente (decisione del docente del 23/12/2026).
-- Con «solo codici ufficiali» acceso, un alunno che non ha mai salvato nulla entra lo stesso se scrive un codice
-- formalmente corretto (solo lettere, cognome e iniziale) in una delle classi del docente, purché il codice non
-- sembri un errore di battitura di un alunno già in elenco: una lettera diversa, in più o in meno, due lettere
-- scambiate, oppure lo stesso codice più corto o più lungo (per esempio ROSSI invece di ROSSIM). In quei casi riceve l'errore e il
-- docente, se si tratta davvero di un alunno diverso, lo aggiunge da Accessi alunni.
-- Il nuovo alunno viene iscritto subito, così vede la card dei compiti della sua classe.

create or replace function private.alunni_codice_nuovo_ammesso(p_classe text, p_codice text)
returns boolean language plpgsql stable security definer set search_path to '' as $$
declare
    v_cfg private.alunni_config;
    v_classe text := private.alunni_sigla(p_classe);
    v_codice text := private.alunni_codice(p_codice);
    v_anno integer := private.alunni_anno_corrente();
begin
    select * into v_cfg from private.alunni_config c where c.singleton;
    if v_cfg is null or not (v_classe = any (v_cfg.classi_ufficiali)) or v_codice !~ '^[A-Z]{3,40}$' then
        return false;
    end if;
    return not exists (
        select 1 from private.alunni_iscrizioni i join private.alunni_classi c on c.id = i.classe_id
         where i.school_year = v_anno and c.sigla = v_classe
           and (i.codice = v_codice or private.alunni_simili(i.codice, v_codice)
                or starts_with(i.codice, v_codice) or starts_with(v_codice, i.codice)
                or exists (select 1 from private.alunni_varianti v where v.iscrizione_id = i.id
                            and (v.codice = v_codice or private.alunni_simili(v.codice, v_codice)))));
end;
$$;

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
                      and (cardinality(v_cfg.classi_ufficiali) = 0 or c.sigla = any (v_cfg.classi_ufficiali)))
        or private.alunni_codice_nuovo_ammesso(v_classe, v_codice);
end;
$$;

-- Iscrive un alunno nuovo con codice ammesso (nessun effetto se è già in elenco o se il controllo è spento).
create or replace function private.alunni_iscrivi_se_nuovo(p_classe text, p_codice text)
returns void language plpgsql volatile security definer set search_path to '' as $$
declare
    v_classe text := private.alunni_sigla(p_classe);
    v_codice text := private.alunni_codice(p_codice);
    v_anno integer := private.alunni_anno_corrente();
    v_classe_id uuid;
    v_profilo uuid;
begin
    if not coalesce((select solo_codici_ufficiali from private.alunni_config where singleton), false)
       or not private.alunni_codice_nuovo_ammesso(v_classe, v_codice) then
        return;
    end if;
    insert into private.alunni_classi (school_year, sigla) values (v_anno, v_classe) on conflict do nothing;
    select id into v_classe_id from private.alunni_classi where school_year = v_anno and sigla = v_classe;
    insert into private.alunni_profili default values returning id into v_profilo;
    insert into private.alunni_iscrizioni (profilo_id, classe_id, school_year, codice)
    values (v_profilo, v_classe_id, v_anno, v_codice)
    on conflict do nothing;
    if found then
        perform private.alunni_registra('alunno_nuovo', v_profilo, null,
            jsonb_build_object('classe', v_classe, 'codice', v_codice), null);
    end if;
end;
$$;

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
    perform private.alunni_iscrivi_se_nuovo(p_class_code, p_student_code);
    insert into public.progress (class_code, student_code, page_path, data, updated_at, school_year)
    values (p_class_code, p_student_code, p_page_path, p_data, saved_at, private.progress_school_year(saved_at))
    on conflict (school_year, student_code, page_path)
    do update set class_code = excluded.class_code,
                  data = excluded.data,
                  updated_at = excluded.updated_at;
end;
$$;

-- Ingresso in «I miei lavori»: un alunno nuovo con codice ammesso viene iscritto ed entra.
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
            perform private.alunni_iscrivi_se_nuovo(v_classe, v_codice);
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

