-- [CLAUDE 2026-12-18] Valutazione ponderata per competenze (decisioni del docente del 18/12/2026).
--
-- Che cosa aggiunge
-- 1. private.valutazioni_laboratorio: i voti delle attività di laboratorio valutate in classe, legati a
--    anno scolastico, classe e codice dell'alunno, con peso (1–3) e competenze dell'attività presi dal
--    catalogo dei pesi (valutazione-pesi.json). Fino a oggi la pagina «Valutazione artefatti e attività
--    laboratoriali» li teneva solo nel browser.
-- 2. private.valutazioni_registro: per alunno e quadrimestre, la proposta della media ponderata e il voto
--    che il docente conferma o modifica (il voto finale non è la media aritmetica: impianto didattico).
-- 3. Funzioni valutazioni_* riservate alla sessione docente (private.alunni_docente), come le altre
--    funzioni dell'Area docente.
--
-- Che cosa NON fa
-- - Non legge né scrive public.progress e non cambia salvataggi, correzioni o funzioni esistenti.
--   I voti di compiti e verifiche restano in private.verifiche_correzioni e si leggono, come oggi, con
--   docente_riepilogo_valutazioni; la media si calcola nell'Area docente con i pesi del catalogo.
-- - Niente drop né delete: un voto di laboratorio tolto per errore si segna «annullato».
-- - Gli alunni non vedono queste tabelle (nessuna funzione per l'alunno).
begin;

set local lock_timeout = '5s';

create table if not exists private.valutazioni_laboratorio (
    id uuid primary key default gen_random_uuid(),
    school_year integer not null check (school_year between 2020 and 2100),
    classe text not null check (classe ~ '^[1-5][A-Z]{1,4}$'),
    codice text not null check (codice ~ '^[A-Z0-9]{2,60}$'),
    profilo_id uuid references private.alunni_profili (id),
    attivita text not null check (length(attivita) between 1 and 200),
    titolo text not null check (length(btrim(titolo)) between 1 and 200),
    peso smallint not null check (peso between 1 and 3),
    competenze text[] not null default '{}'
        check (competenze <@ array['C1','C2','C3','C4','C5','C6','C7','C8','C9','C10']::text[]),
    data date not null,
    voto numeric(4,2) check (voto between 1 and 10),
    punteggi smallint[] check (punteggi is null or (cardinality(punteggi) = 5 and 1 <= all(punteggi) and 5 >= all(punteggi))),
    commento text not null default '' check (length(commento) <= 4000),
    annullato boolean not null default false,
    creato_il timestamptz not null default now(),
    aggiornato_il timestamptz not null default now(),
    sessione_docente text,
    unique (school_year, classe, codice, attivita, data)
);
create index if not exists valutazioni_laboratorio_classe on private.valutazioni_laboratorio (school_year, classe);
alter table private.valutazioni_laboratorio enable row level security;
revoke all on table private.valutazioni_laboratorio from public, anon, authenticated;

create table if not exists private.valutazioni_registro (
    id uuid primary key default gen_random_uuid(),
    school_year integer not null check (school_year between 2020 and 2100),
    classe text not null check (classe ~ '^[1-5][A-Z]{1,4}$'),
    codice text not null check (codice ~ '^[A-Z0-9]{2,60}$'),
    quadrimestre smallint not null check (quadrimestre in (1, 2)),
    proposta jsonb not null default '{}'::jsonb,
    voto numeric(4,2) check (voto between 1 and 10),
    livelli jsonb not null default '{}'::jsonb check (jsonb_typeof(livelli) = 'object'),
    nota text not null default '' check (length(nota) <= 4000),
    confermato_il timestamptz,
    aggiornato_il timestamptz not null default now(),
    sessione_docente text,
    unique (school_year, classe, codice, quadrimestre)
);
alter table private.valutazioni_registro enable row level security;
revoke all on table private.valutazioni_registro from public, anon, authenticated;

-- Voto in decimi da testo («7», «7,5», «7.5»): null se vuoto, errore se fuori da 1–10.
create or replace function private.valutazioni_voto(p text)
returns numeric language plpgsql immutable set search_path to '' as $$
declare
    v_testo text := replace(btrim(coalesce(p, '')), ',', '.');
    v numeric;
begin
    if v_testo = '' then return null; end if;
    if v_testo !~ '^\d{1,2}(\.\d{1,2})?$' then
        raise exception 'voto non valido' using errcode = '22023', hint = 'voto';
    end if;
    v := v_testo::numeric;
    if v < 1 or v > 10 then
        raise exception 'voto non valido' using errcode = '22023', hint = 'voto';
    end if;
    return v;
end;
$$;
revoke all on function private.valutazioni_voto(text) from public, anon, authenticated;

create or replace function private.valutazioni_lab_json(r private.valutazioni_laboratorio)
returns jsonb language sql stable set search_path to '' as $$
    select jsonb_build_object('id', r.id, 'school_year', r.school_year, 'classe', r.classe, 'codice', r.codice,
        'profilo_id', r.profilo_id, 'attivita', r.attivita, 'titolo', r.titolo, 'peso', r.peso,
        'competenze', to_jsonb(r.competenze), 'data', r.data, 'voto', r.voto, 'punteggi', to_jsonb(r.punteggi),
        'commento', r.commento, 'annullato', r.annullato, 'aggiornato_il', r.aggiornato_il);
$$;
revoke all on function private.valutazioni_lab_json(private.valutazioni_laboratorio) from public, anon, authenticated;

-- Classi dell'anno con gli alunni riconosciuti (codice principale dell'iscrizione), per scegliere i nomi
-- nella valutazione di laboratorio senza scriverli a mano.
create or replace function public.valutazioni_docente_classi(p_token text, p_school_year integer)
returns jsonb language plpgsql volatile security definer set search_path to '' as $$
begin
    perform private.alunni_docente(p_token);
    return coalesce((
        select jsonb_agg(jsonb_build_object('sigla', c.sigla, 'alunni', coalesce((
                    select jsonb_agg(jsonb_build_object('codice', i.codice, 'profilo_id', i.profilo_id) order by i.codice)
                      from private.alunni_iscrizioni i where i.classe_id = c.id), '[]'::jsonb)) order by c.sigla)
          from private.alunni_classi c
         where c.school_year = p_school_year), '[]'::jsonb);
end;
$$;

-- Salva (crea o aggiorna) il voto di laboratorio di un alunno per un'attività in una data.
create or replace function public.valutazioni_laboratorio_salva(p_token text, p_voce jsonb)
returns jsonb language plpgsql volatile security definer set search_path to '' as $$
declare
    v_doc text := private.alunni_docente(p_token);
    v_anno integer := (p_voce->>'school_year')::integer;
    v_classe text := private.alunni_sigla(p_voce->>'classe');
    v_codice text := private.alunni_codice(p_voce->>'codice');
    v_attivita text := btrim(coalesce(p_voce->>'attivita', ''));
    v_data date := coalesce((p_voce->>'data')::date, current_date);
    v_competenze text[] := coalesce(array(select jsonb_array_elements_text(coalesce(p_voce->'competenze', '[]'::jsonb))), '{}');
    v_punteggi smallint[] := case when jsonb_typeof(p_voce->'punteggi') = 'array'
                                   and jsonb_array_length(p_voce->'punteggi') > 0
                                   and not exists (select 1 from jsonb_array_elements(p_voce->'punteggi') x where jsonb_typeof(x) <> 'number')
                              then array(select (x)::smallint from jsonb_array_elements_text(p_voce->'punteggi') x) end;
    v_profilo uuid;
    r private.valutazioni_laboratorio;
begin
    select i.profilo_id into v_profilo
      from private.alunni_iscrizioni i join private.alunni_classi c on c.id = i.classe_id
     where c.school_year = v_anno and c.sigla = v_classe and i.codice = v_codice;
    insert into private.valutazioni_laboratorio as t (school_year, classe, codice, profilo_id, attivita, titolo, peso,
                competenze, data, voto, punteggi, commento, sessione_docente)
    values (v_anno, v_classe, v_codice, v_profilo, v_attivita, btrim(coalesce(p_voce->>'titolo', '')),
            (p_voce->>'peso')::smallint, v_competenze, v_data, private.valutazioni_voto(p_voce->>'voto'),
            v_punteggi, coalesce(p_voce->>'commento', ''), v_doc)
    on conflict (school_year, classe, codice, attivita, data) do update
       set titolo = excluded.titolo, peso = excluded.peso, competenze = excluded.competenze,
           voto = excluded.voto, punteggi = excluded.punteggi, commento = excluded.commento,
           profilo_id = coalesce(excluded.profilo_id, t.profilo_id), annullato = false,
           aggiornato_il = now(), sessione_docente = v_doc
    returning * into r;
    return private.valutazioni_lab_json(r);
end;
$$;

-- Voti di laboratorio dell'anno (di una classe, se indicata), esclusi quelli annullati.
create or replace function public.valutazioni_laboratorio_elenco(p_token text, p_school_year integer, p_classe text default null)
returns jsonb language plpgsql volatile security definer set search_path to '' as $$
begin
    perform private.alunni_docente(p_token);
    return coalesce((
        select jsonb_agg(private.valutazioni_lab_json(l) order by l.data desc, l.titolo, l.codice)
          from private.valutazioni_laboratorio l
         where l.school_year = p_school_year and not l.annullato
           and (p_classe is null or l.classe = private.alunni_sigla(p_classe))), '[]'::jsonb);
end;
$$;

-- Toglie un voto inserito per errore: resta nella tabella come annullato, non si cancella.
create or replace function public.valutazioni_laboratorio_annulla(p_token text, p_id uuid)
returns boolean language plpgsql volatile security definer set search_path to '' as $$
declare
    v_doc text := private.alunni_docente(p_token);
begin
    update private.valutazioni_laboratorio
       set annullato = true, aggiornato_il = now(), sessione_docente = v_doc
     where id = p_id and not annullato;
    return found;
end;
$$;

-- Registro: proposte e conferme del docente per l'anno e la classe.
create or replace function public.valutazioni_registro_elenco(p_token text, p_school_year integer, p_classe text)
returns jsonb language plpgsql volatile security definer set search_path to '' as $$
begin
    perform private.alunni_docente(p_token);
    return coalesce((
        select jsonb_agg(jsonb_build_object('id', g.id, 'school_year', g.school_year, 'classe', g.classe,
                   'codice', g.codice, 'quadrimestre', g.quadrimestre, 'proposta', g.proposta, 'voto', g.voto,
                   'livelli', g.livelli, 'nota', g.nota, 'confermato_il', g.confermato_il,
                   'aggiornato_il', g.aggiornato_il) order by g.codice, g.quadrimestre)
          from private.valutazioni_registro g
         where g.school_year = p_school_year and g.classe = private.alunni_sigla(p_classe)), '[]'::jsonb);
end;
$$;

-- Conferma (o modifica) del voto proposto per alunno e quadrimestre. La proposta salvata è la fotografia
-- della media al momento della conferma: se poi arrivano altri voti, l'Area docente lo segnala.
create or replace function public.valutazioni_registro_conferma(p_token text, p_voce jsonb)
returns jsonb language plpgsql volatile security definer set search_path to '' as $$
declare
    v_doc text := private.alunni_docente(p_token);
    v_livelli jsonb := coalesce(p_voce->'livelli', '{}'::jsonb);
    r private.valutazioni_registro;
begin
    if jsonb_typeof(v_livelli) <> 'object' or exists (
        select 1 from jsonb_each_text(v_livelli) x
         where x.key !~ '^C([1-9]|10)$' or x.value not in ('non raggiunto', 'base', 'intermedio', 'avanzato')) then
        raise exception 'livelli non validi' using errcode = '22023', hint = 'livelli';
    end if;
    insert into private.valutazioni_registro as t (school_year, classe, codice, quadrimestre, proposta, voto, livelli,
                nota, confermato_il, sessione_docente)
    values ((p_voce->>'school_year')::integer, private.alunni_sigla(p_voce->>'classe'),
            private.alunni_codice(p_voce->>'codice'), (p_voce->>'quadrimestre')::smallint,
            coalesce(p_voce->'proposta', '{}'::jsonb), private.valutazioni_voto(p_voce->>'voto'), v_livelli,
            coalesce(p_voce->>'nota', ''), now(), v_doc)
    on conflict (school_year, classe, codice, quadrimestre) do update
       set proposta = excluded.proposta, voto = excluded.voto, livelli = excluded.livelli, nota = excluded.nota,
           confermato_il = now(), aggiornato_il = now(), sessione_docente = v_doc
    returning * into r;
    return jsonb_build_object('id', r.id, 'school_year', r.school_year, 'classe', r.classe, 'codice', r.codice,
        'quadrimestre', r.quadrimestre, 'proposta', r.proposta, 'voto', r.voto, 'livelli', r.livelli,
        'nota', r.nota, 'confermato_il', r.confermato_il, 'aggiornato_il', r.aggiornato_il);
end;
$$;

revoke all on function public.valutazioni_docente_classi(text, integer),
    public.valutazioni_laboratorio_salva(text, jsonb),
    public.valutazioni_laboratorio_elenco(text, integer, text),
    public.valutazioni_laboratorio_annulla(text, uuid),
    public.valutazioni_registro_elenco(text, integer, text),
    public.valutazioni_registro_conferma(text, jsonb)
    from public;
grant execute on function public.valutazioni_docente_classi(text, integer),
    public.valutazioni_laboratorio_salva(text, jsonb),
    public.valutazioni_laboratorio_elenco(text, integer, text),
    public.valutazioni_laboratorio_annulla(text, uuid),
    public.valutazioni_registro_elenco(text, integer, text),
    public.valutazioni_registro_conferma(text, jsonb)
    to anon, authenticated;

commit;
