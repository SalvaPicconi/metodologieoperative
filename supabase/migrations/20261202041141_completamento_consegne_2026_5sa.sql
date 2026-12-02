set local lock_timeout = '5s';

create table private.regole_completamento_lavori_classe (
    chiave text not null references private.regole_completamento_lavori(chiave),
    school_year integer not null,
    class_code text not null,
    unita text[] not null check (cardinality(unita) > 0),
    primary key (chiave, school_year, class_code)
);

alter table private.regole_completamento_lavori_classe enable row level security;
revoke all on private.regole_completamento_lavori_classe from public, anon, authenticated;

-- Consegna della 5SA del 9 novembre 2026: le prime quattro tappe di Bisogni.
insert into private.regole_completamento_lavori_classe (chiave, school_year, class_code, unita)
values ('compito-bisogni-aiuto', 2026, '5SA', array[
        'bis_osservazione_a',
        'bis_osservazione_b',
        'bis_osservazione_c',
        'bis_prima_idea',
        'bis_fisiologici',
        'bis_sicurezza',
        'bis_appartenenza',
        'bis_stima',
        'bis_autorealizzazione',
        'bis_conseguenza',
        'bis_atteggiamento',
        'bis_dialogo',
        'bis_osservatore'
]);

-- Welfare, stessa consegna: mappa iniziale e, nella fase 3, sei collegamenti, tre quiz e riflessione.
-- Ogni collegamento comprende sia il servizio sia il pilastro.
insert into private.regole_completamento_lavori_classe (chiave, school_year, class_code, unita)
select 'compito-welfare-4-fasi', 2026, '5SA', array[
        'concept-map-initial;_welfareState|phase1|conceptMapInitial;phase1|conceptMapInitial',
        'quiz-modello1;_welfareState|phase3|quizModello|q1;phase3|quizModello|q1',
        'quiz-modello2;_welfareState|phase3|quizModello|q2;phase3|quizModello|q2',
        'quiz-modello3;_welfareState|phase3|quizModello|q3;phase3|quizModello|q3',
        'modello-riflessione;_welfareState|phase3|modelloRiflessione;phase3|modelloRiflessione'
] || array(
    select format('_welfareState|phase3|connections|%1$s|service+_welfareState|phase3|connections|%1$s|pillar;phase3|connections|%1$s|service+phase3|connections|%1$s|pillar', posizione)
    from generate_series(0, 5) posizione
    order by posizione
);

-- ; separa i formati compatibili della stessa risposta. + richiede tutte le parti dell'esercizio.
create function private.stato_completamento_lavoro(
    p_chiave text, p_dati jsonb, p_pubblicata jsonb, p_bozza boolean,
    p_classe text, p_anno integer
)
returns text language sql stable set search_path to '' as $$
    with regola as (
        select coalesce(
            (select unita from private.regole_completamento_lavori_classe
             where chiave = p_chiave and school_year = p_anno and class_code = upper(btrim(p_classe))),
            (select unita from private.regole_completamento_lavori where chiave = p_chiave)
        ) as unita
    ), conteggio as (
        select count(*) as totale, count(*) filter (where exists (
                   select from unnest(string_to_array(elenco.percorso, ';')) alternativa(percorso)
                    where not exists (
                        select from unnest(string_to_array(alternativa.percorso, '+')) parte(percorso)
                         where not private.unita_lavoro_svolta(private.valore_unita_lavoro(p_dati, parte.percorso))
                    )
               )) as svolte
          from regola
          cross join lateral unnest(regola.unita) as elenco(percorso)
    ), correzione as (
        select coalesce((p_pubblicata->>'nota') like 'Attività da completare.%'
                        and nullif(btrim(p_pubblicata->>'voto'), '') is null, false) as parziale
    )
    select case
        when p_chiave is null then 'senza_valutazione'
        when totale = 0 and p_pubblicata is not null and not parziale then 'pubblicata'
        when totale = 0 and parziale then 'in_corso'
        when totale = 0 then 'da_verificare'
        when svolte < private.minimo_unita_compiti(totale) then 'in_corso'
        when p_pubblicata is not null and not parziale then 'pubblicata'
        when p_bozza and p_pubblicata is null then 'bozza'
        else 'da_correggere' end
      from conteggio cross join correzione;
$$;

revoke all on function private.stato_completamento_lavoro(text,jsonb,jsonb,boolean,text,integer)
    from public, anon, authenticated;

create or replace function private.stato_completamento_lavoro(
    p_chiave text, p_dati jsonb, p_pubblicata jsonb, p_bozza boolean
)
returns text language sql stable set search_path to '' as $$
    select private.stato_completamento_lavoro(p_chiave, p_dati, p_pubblicata, p_bozza, null, null);
$$;

CREATE OR REPLACE FUNCTION public.alunni_lavori(p_token text)
 RETURNS TABLE(id uuid, page_path text, school_year integer, updated_at timestamp with time zone, classe text, meta jsonb, compilati integer, totali integer, modificabile boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
    v_profilo uuid := private.alunni_sessione(p_token);
    v_anno integer := private.alunni_anno_corrente();
begin
    return query
        select p.id, private.alunni_percorso(p.page_path), p.school_year, p.updated_at, p.class_code,
               case when p.school_year = v_anno and private.avviso_testo(a.testo,c.pubblicata) is not null
                    then coalesce(m.dati,'{}'::jsonb) || jsonb_build_object('avvisoDocente',true)
                    else coalesce(m.dati,'{}'::jsonb) end
                 || jsonb_build_object('statoLavoro', private.stato_completamento_lavoro(
                    e.chiave, p.data, c.pubblicata, c.progress_id is not null, p.class_code, p.school_year)),
               k.compilati, k.totali,
               (p.school_year = v_anno and exists(select 1 from private.alunni_pagine g
                    where g.page_path = private.alunni_percorso(p.page_path) and g.abilitata))
          from public.progress p
          left join private.docente_avvisi a on a.progress_id = p.id
          left join private.verifiche_correzioni c on c.progress_id = p.id
          left join private.verifiche_elenco e on e.page_path = private.alunni_percorso(p.page_path)
          cross join lateral (select case when jsonb_typeof(p.data->'_meta') = 'object'
                                           then (p.data->'_meta') - 'avvisoDocente' end dati) m
          cross join lateral private.progress_conta(p.data) k
         where p.id in (select private.alunni_righe(v_profilo))
         order by p.updated_at desc nulls last, p.id limit 500;
end;
$function$;

CREATE OR REPLACE FUNCTION public.docente_riepilogo_valutazioni(p_token text, p_limite integer DEFAULT 1000)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
    perform private.alunni_docente(p_token);

    return (
        with elaborati as (
            select 'lavori' as fonte, to_jsonb(r) as riga, r.school_year, r.class_code,
                   r.student_code, p.profilo_id, r.updated_at, r.id,
                   c.pubblicata as valutazione,
                   private.stato_completamento_lavoro(
                       e.chiave, p.data, c.pubblicata, c.progress_id is not null, p.class_code, p.school_year) as stato
              from public.progress_docente_elenco_con_anno(p_token, p_limite) r
              join public.progress p on p.id = r.id
              left join private.verifiche_correzioni c on c.progress_id = r.id
              left join private.verifiche_elenco e on e.page_path = private.alunni_percorso(r.page_path)
            union all
            select 'operatore',
                   jsonb_build_object('id', e.id, 'class_code', e.classe, 'student_code', e.codice,
                       'updated_at', e.aggiornato_il, 'edizione', e.edizione,
                       'consegnato_il', e.consegnato_il,
                       'school_year', private.progress_school_year(coalesce(e.consegnato_il, e.aggiornato_il))),
                   private.progress_school_year(coalesce(e.consegnato_il, e.aggiornato_il)),
                   e.classe, e.codice, null::uuid, e.aggiornato_il, e.id,
                   case when e.consegnato_il is not null then c.pubblicata->'valutazione' end,
                   case
                       when e.consegnato_il is null then 'in_corso'
                       when c.pubblicata is not null then 'pubblicata'
                       when unita.totale = 0 then 'da_verificare'
                       when unita.svolte < private.minimo_unita_compiti(unita.totale) then 'in_corso'
                       when c.elaborato_id is not null then 'bozza'
                       else 'da_correggere'
                   end
              from private.verifica_operatore_elaborati e
              left join private.verifica_operatore_restituzioni c on c.elaborato_id = e.id
              left join private.verifica_operatore_edizioni ed on ed.numero = e.edizione
              cross join lateral private.verifica_operatore_unita(ed.sezioni, e.risposte) unita
        ), iscrizioni as materialized (
            select i.id, i.profilo_id, i.school_year, cl.sigla as classe, i.codice
              from private.alunni_iscrizioni i
              join private.alunni_classi cl on cl.id = i.classe_id
             where i.school_year in (select school_year from elaborati)
        ), codici as (
            select i.school_year, g.classe as classe_salvata, g.codice as codice_salvato,
                   max(i.classe) as classe, max(i.codice) as codice
              from iscrizioni i
              cross join lateral private.alunni_grafie(i.id) g
             group by i.school_year, g.classe, g.codice
            having count(*) = 1
        ), riepilogo as (
            select l.fonte, l.updated_at, l.id,
                   l.riga || jsonb_build_object(
                       'classe_confermata', coalesce(i.classe, g.classe),
                       'codice_confermato', coalesce(i.codice, g.codice),
                       'valutazione', jsonb_build_object(
                           'stato', l.stato,
                           'voto', nullif(btrim(l.valutazione->>'voto'), ''),
                           'competenza', nullif(btrim(l.valutazione->'competenza'->>'codice'), ''),
                           'livello', nullif(btrim(l.valutazione->'competenza'->>'livello'), '')
                       )
                   ) as riga
              from elaborati l
              left join iscrizioni i on i.profilo_id = l.profilo_id and i.school_year = l.school_year
              left join codici g on l.profilo_id is null and g.school_year = l.school_year
                and g.classe_salvata = private.alunni_sigla(l.class_code)
                and g.codice_salvato = private.alunni_codice(l.student_code)
        )
        select jsonb_build_object(
            'soglia_completamento', 85,
            'lavori', coalesce(jsonb_agg(riga order by updated_at desc nulls last, id)
                filter (where fonte = 'lavori'), '[]'::jsonb),
            'operatore', coalesce(jsonb_agg(riga order by updated_at desc nulls last, id)
                filter (where fonte = 'operatore'), '[]'::jsonb)
        ) from riepilogo
    );
end;
$function$;

CREATE OR REPLACE FUNCTION public.verifiche_docente_elaborati(p_token text, p_chiave text)
 RETURNS TABLE(id uuid, class_code text, student_code text, school_year integer, updated_at timestamp with time zone, stato text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
    v_doc text := private.alunni_docente(p_token);
begin
    return query
        select p.id, p.class_code, p.student_code, p.school_year, p.updated_at,
               case s.stato when 'pubblicata' then 'visibile' else s.stato end
          from public.progress p
          join private.verifiche_elenco e on e.page_path = private.alunni_percorso(p.page_path)
          left join private.verifiche_correzioni c on c.progress_id = p.id
         cross join lateral (select private.stato_completamento_lavoro(
              e.chiave, p.data, c.pubblicata, c.progress_id is not null, p.class_code, p.school_year) as stato) s
         where e.chiave = p_chiave
         order by p.school_year desc, private.alunni_sigla(p.class_code), private.alunni_codice(p.student_code);
end;
$function$;
