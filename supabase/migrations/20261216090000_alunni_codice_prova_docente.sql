-- Codici di prova del docente in «I miei lavori» (decisione del titolare, 16/12/2026).
-- Il docente deve poter entrare in ogni classe dell'anno con il proprio codice di prova e vedere i
-- lavori come li vedono gli alunni, anche dove non ha ancora salvato nulla (es. 5SA · picconis).
--
-- Che cosa cambia
-- - private.alunni_codici_prova: elenco dei codici di prova (oggi solo PICCONIS).
-- - alunni_accesso: se classe e codice non sono riconosciuti e il codice è di prova, crea l'iscrizione
--   in quella classe, purché la classe esista già quest'anno. Gli alunni entrano come prima.
-- - alunni_unifica: i salvataggi dei codici di prova non diventano profili automatici e non possono
--   assorbire come «varianti» le grafie degli alunni.
--
-- Limite noto: nel laboratorio di animazione (quarta) il caso scelto con il codice di prova occupa quel
-- caso nella classe, come per un alunno.

create table if not exists private.alunni_codici_prova (
    codice text primary key check (codice ~ '^[A-Z0-9]{2,60}$'),
    nota text,
    creato_il timestamptz not null default now()
);
revoke all on private.alunni_codici_prova from public, anon, authenticated;

insert into private.alunni_codici_prova (codice, nota)
values ('PICCONIS', 'codice di prova del docente')
on conflict (codice) do nothing;

create or replace function private.alunni_iscrizione_prova(p_anno integer, p_classe text, p_codice text)
returns uuid language plpgsql volatile security definer set search_path to '' as $$
declare
    v_classe uuid;
    v_profilo uuid;
    v_iscr uuid;
begin
    if not exists (select 1 from private.alunni_codici_prova k where k.codice = p_codice) then
        return null;
    end if;
    -- Solo classi già presenti quest'anno: un codice di prova non crea classi nuove.
    select c.id into v_classe from private.alunni_classi c where c.school_year = p_anno and c.sigla = p_classe;
    if v_classe is null then
        return null;
    end if;
    select i.id into v_iscr from private.alunni_iscrizioni i where i.classe_id = v_classe and i.codice = p_codice;
    if v_iscr is not null then
        return v_iscr;
    end if;
    insert into private.alunni_profili default values returning id into v_profilo;
    insert into private.alunni_iscrizioni (profilo_id, classe_id, school_year, codice)
    values (v_profilo, v_classe, p_anno, p_codice)
    on conflict (classe_id, codice) do nothing
    returning id into v_iscr;
    if v_iscr is null then
        select i.id into v_iscr from private.alunni_iscrizioni i where i.classe_id = v_classe and i.codice = p_codice;
    end if;
    return v_iscr;
end;
$$;
revoke all on function private.alunni_iscrizione_prova(integer, text, text) from public, anon, authenticated;

create or replace function public.alunni_accesso(p_classe text, p_codice text)
 returns table(esito text, token text, scade_il timestamp with time zone, classe text, codice text)
 language plpgsql
 security definer
 set search_path to ''
as $function$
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
$function$;

create or replace function private.alunni_unifica(p_anno integer)
 returns integer
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
    r record;
    v_classe uuid;
    v_profilo uuid;
    v_iscr uuid;
    v_n integer := 0;
    v_cand uuid[];
begin
    create temporary table if not exists _gruppi (classe text, codice text, righe integer, ultima timestamptz, pagine text[]) on commit drop;
    truncate _gruppi;
    insert into _gruppi
    select private.alunni_sigla(p.class_code), private.alunni_codice(p.student_code), count(*), max(p.updated_at),
           array_agg(distinct private.alunni_percorso(p.page_path))
      from public.progress p
     where p.school_year = p_anno and p.profilo_id is null
       and private.alunni_sigla(p.class_code) ~ '^[1-5][A-Z]{1,4}$'
       and private.alunni_codice(p.student_code) ~ '^[A-Z0-9]{2,60}$'
       and lower(p.student_code) not in ('ospite', 'ping', 'test')
       -- I codici di prova del docente non diventano profili automatici né assorbono grafie degli alunni.
       and private.alunni_codice(p.student_code) not in (select k.codice from private.alunni_codici_prova k)
     group by 1, 2;

    for r in select * from _gruppi g order by g.righe desc, g.ultima desc, g.classe, g.codice loop
        if exists (select 1 from private.alunni_iscrizioni i join private.alunni_classi c on c.id = i.classe_id
                    where i.school_year = p_anno and c.sigla = r.classe and i.codice = r.codice)
           or exists (select 1 from private.alunni_varianti v join private.alunni_iscrizioni i on i.id = v.iscrizione_id
                       where i.school_year = p_anno and v.classe = r.classe and v.codice = r.codice) then
            continue;
        end if;
        select array_agg(i.id) into v_cand
          from private.alunni_iscrizioni i join private.alunni_classi c on c.id = i.classe_id
          join _gruppi g on g.classe = c.sigla and g.codice = i.codice
         where i.school_year = p_anno and c.sigla = r.classe
           and private.alunni_simili(r.codice, i.codice)
           and g.righe >= r.righe
           and not (g.pagine && r.pagine);
        if coalesce(array_length(v_cand, 1), 0) = 1
           and not exists (select 1 from _gruppi g2 where g2.classe = r.classe and g2.codice <> r.codice
                            and private.alunni_simili(r.codice, g2.codice) and (g2.pagine && r.pagine)) then
            insert into private.alunni_varianti (iscrizione_id, classe, codice, origine, motivo)
            values (v_cand[1], r.classe, r.codice, 'automatica', 'una lettera diversa, attività diverse');
            v_n := v_n + 1;
            continue;
        end if;
        select array_agg(i.id) into v_cand
          from private.alunni_iscrizioni i join private.alunni_classi c on c.id = i.classe_id
          join _gruppi g on g.classe = c.sigla and g.codice = i.codice
         where i.school_year = p_anno and i.codice = r.codice and c.sigla <> r.classe
           and left(c.sigla, 1) = left(r.classe, 1)
           and g.righe >= r.righe and not (g.pagine && r.pagine);
        if coalesce(array_length(v_cand, 1), 0) = 1 then
            insert into private.alunni_varianti (iscrizione_id, classe, codice, origine, motivo)
            values (v_cand[1], r.classe, r.codice, 'automatica', 'stesso codice con un''altra classe, attività diverse');
            v_n := v_n + 1;
            continue;
        end if;
        insert into private.alunni_classi (school_year, sigla) values (p_anno, r.classe)
        on conflict (school_year, sigla) do nothing;
        select c.id into v_classe from private.alunni_classi c where c.school_year = p_anno and c.sigla = r.classe;
        select i.profilo_id into v_profilo
          from private.alunni_iscrizioni i join private.alunni_classi c on c.id = i.classe_id
         where i.school_year = p_anno - 1 and i.codice = r.codice
           and substr(c.sigla, 2) = substr(r.classe, 2)
           and left(c.sigla, 1)::int in (left(r.classe, 1)::int - 1, left(r.classe, 1)::int)
           and not exists (select 1 from private.alunni_iscrizioni j where j.profilo_id = i.profilo_id and j.school_year = p_anno)
         limit 1;
        if v_profilo is null then
            insert into private.alunni_profili default values returning id into v_profilo;
        end if;
        insert into private.alunni_iscrizioni (profilo_id, classe_id, school_year, codice)
        values (v_profilo, v_classe, p_anno, r.codice) returning id into v_iscr;
        v_n := v_n + 1;
    end loop;
    return v_n;
end;
$function$;
