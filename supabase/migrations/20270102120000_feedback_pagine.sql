-- Feedback anonimi sulle pagine (richiesta del titolare, 02/01/2027).
-- Chi visita il sito dice che cosa va bene e che cosa no; legge solo il docente, dall'Area docente.
--
-- Anonimato: si conservano pagina, giudizio, commento e giorno (senza l'ora). Mai classe, codice, sessione
-- o indirizzo di rete. Contro gli invii a raffica si contano gli invii per connessione in una tabella
-- separata, senza legame con i feedback: l'impronta usa un sale casuale che cambia ogni giorno, e i conteggi
-- dei giorni passati si eliminano al primo invio del giorno dopo.
-- Solo aggiunte: nessuna tabella o funzione esistente viene toccata.
begin;

create table private.feedback_pagine (
    id uuid primary key default gen_random_uuid(),
    pagina text not null check (char_length(pagina) <= 200),
    giudizio text not null check (giudizio in ('si', 'in_parte', 'no')),
    motivi text[] not null default '{}',
    bene text check (char_length(bene) <= 600),
    male text check (char_length(male) <= 600),
    giorno date not null,
    visto boolean not null default false
);
create index feedback_pagine_pagina on private.feedback_pagine (pagina);

create table private.feedback_sale (
    giorno date primary key,
    sale text not null
);
create table private.feedback_conteggi (
    giorno date not null,
    ora smallint not null,
    impronta text not null,
    invii integer not null default 1,
    primary key (giorno, ora, impronta)
);
alter table private.feedback_pagine enable row level security;
alter table private.feedback_sale enable row level security;
alter table private.feedback_conteggi enable row level security;
revoke all on private.feedback_pagine, private.feedback_sale, private.feedback_conteggi from public, anon, authenticated;

-- Invio dal sito. Limiti larghi: a scuola una classe intera esce dalla stessa connessione.
create function public.feedback_invia(
    p_pagina text, p_giudizio text, p_motivi jsonb default '[]'::jsonb, p_bene text default null, p_male text default null)
returns void language plpgsql volatile security definer set search_path to '' as $$
declare
    v_adesso timestamp := now() at time zone 'Europe/Rome';
    v_oggi date := v_adesso::date;
    v_pagina text := regexp_replace(btrim(coalesce(p_pagina, '')), '^/metodologieoperative/', '/');
    v_motivi text[];
    v_headers jsonb;
    v_ip text;
    v_sale text;
    v_invii integer;
begin
    if char_length(v_pagina) > 200 or v_pagina !~ '^/[[:alnum:]_ ./-]+[.]html$' or v_pagina like '%..%' then
        raise exception 'pagina non valida' using errcode = '22023';
    end if;
    if p_giudizio is null or p_giudizio not in ('si', 'in_parte', 'no') then
        raise exception 'giudizio non valido' using errcode = '22023';
    end if;
    if char_length(p_bene) > 600 or char_length(p_male) > 600 then
        raise exception 'testo troppo lungo' using errcode = '22023';
    end if;
    if jsonb_typeof(coalesce(p_motivi, '[]'::jsonb)) <> 'array' then
        raise exception 'motivi non validi' using errcode = '22023';
    end if;
    -- Solo i motivi previsti, senza ripetizioni: il resto si ignora.
    select coalesce(array_agg(distinct m), '{}') into v_motivi
      from jsonb_array_elements_text(coalesce(p_motivi, '[]'::jsonb)) m
     where m in ('non_chiaro', 'troppo_lungo', 'non_funziona', 'errore');

    begin
        v_headers := nullif(current_setting('request.headers', true), '')::jsonb;
    exception when others then v_headers := null;
    end;
    v_ip := coalesce(v_headers ->> 'cf-connecting-ip',
                     btrim(split_part(v_headers ->> 'x-forwarded-for', ',', 1)), 'sconosciuta');
    delete from private.feedback_conteggi where giorno < v_oggi;
    delete from private.feedback_sale where giorno < v_oggi;
    insert into private.feedback_sale (giorno, sale)
    values (v_oggi, encode(extensions.gen_random_bytes(32), 'hex')) on conflict do nothing;
    select s.sale into v_sale from private.feedback_sale s where s.giorno = v_oggi;
    insert into private.feedback_conteggi as c (giorno, ora, impronta)
    values (v_oggi, extract(hour from v_adesso)::smallint,
            encode(extensions.digest(v_sale || v_ip, 'sha256'), 'hex'))
    on conflict (giorno, ora, impronta) do update set invii = c.invii + 1
    returning invii into v_invii;
    if v_invii > 150 or (select count(*) from private.feedback_pagine f where f.giorno = v_oggi) >= 3000 then
        raise exception 'troppi invii: riprova più tardi' using errcode = '54000';
    end if;

    insert into private.feedback_pagine (pagina, giudizio, motivi, bene, male, giorno)
    values (v_pagina, p_giudizio, v_motivi, nullif(btrim(p_bene), ''), nullif(btrim(p_male), ''), v_oggi);
end;
$$;

-- Riepilogo per pagina, solo con la sessione docente: prima le pagine con più giudizi negativi.
create function public.feedback_docente_elenco(p_token text)
returns jsonb language plpgsql volatile security definer set search_path to '' as $$
begin
    perform private.alunni_docente(p_token);
    return coalesce((
        select jsonb_agg(to_jsonb(r) order by r.critici desc, r.nuovi desc, r.totale desc, r.pagina)
        from (
            select f.pagina, count(*) as totale,
                   count(*) filter (where f.giudizio = 'si') as si,
                   count(*) filter (where f.giudizio = 'in_parte') as in_parte,
                   count(*) filter (where f.giudizio = 'no') as no,
                   count(*) filter (where f.giudizio = 'no') * 2
                       + count(*) filter (where f.giudizio = 'in_parte') as critici,
                   count(*) filter (where not f.visto) as nuovi,
                   jsonb_agg(jsonb_build_object('id', f.id, 'giudizio', f.giudizio, 'motivi', f.motivi,
                       'bene', f.bene, 'male', f.male, 'giorno', f.giorno, 'visto', f.visto)
                       order by f.visto, f.giorno desc, f.id) as voci
            from private.feedback_pagine f group by f.pagina
        ) r), '[]'::jsonb);
end;
$$;

create function public.feedback_docente_visto(p_token text, p_pagina text)
returns void language plpgsql volatile security definer set search_path to '' as $$
begin
    perform private.alunni_docente(p_token);
    update private.feedback_pagine set visto = true where pagina = p_pagina and not visto;
end;
$$;

-- Per togliere un commento che contiene nomi, dati personali o offese.
create function public.feedback_docente_elimina(p_token text, p_id uuid)
returns void language plpgsql volatile security definer set search_path to '' as $$
begin
    perform private.alunni_docente(p_token);
    delete from private.feedback_pagine where id = p_id;
end;
$$;

revoke all on function public.feedback_invia(text, text, jsonb, text, text) from public;
revoke all on function public.feedback_docente_elenco(text) from public;
revoke all on function public.feedback_docente_visto(text, text) from public;
revoke all on function public.feedback_docente_elimina(text, uuid) from public;
grant execute on function public.feedback_invia(text, text, jsonb, text, text) to anon, authenticated;
grant execute on function public.feedback_docente_elenco(text) to anon, authenticated;
grant execute on function public.feedback_docente_visto(text, text) to anon, authenticated;
grant execute on function public.feedback_docente_elimina(text, uuid) to anon, authenticated;

commit;
