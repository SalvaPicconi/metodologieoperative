-- La soglia usa le unità svolte, non i punti né una percentuale arrotondata.
begin;
set local lock_timeout = '5s';

create table private.regole_completamento_lavori (
    chiave text primary key,
    unita text[] not null check (cardinality(unita) > 0)
);
alter table private.regole_completamento_lavori enable row level security;
revoke all on private.regole_completamento_lavori from public, anon, authenticated;

-- Una chiave con | attraversa strutture annidate. Il ; unisce le alternative di uno stesso quesito.
-- Alcuni esercizi storici
-- conservano il loro oggetto come testo in un campo nascosto.
create function private.valore_unita_lavoro(p_dati jsonb, p_percorso text)
returns jsonb language plpgsql immutable set search_path to '' as $$
declare
    parte text;
    nodo jsonb := p_dati;
begin
    foreach parte in array string_to_array(p_percorso, '|') loop
        if jsonb_typeof(nodo) = 'string' then
            begin
                nodo := (nodo #>> '{}')::jsonb;
            exception when invalid_text_representation then
                return null;
            end;
        end if;
        nodo := nodo #> array[parte];
        if nodo is null then return null; end if;
    end loop;
    return nodo;
end;
$$;

create function private.unita_lavoro_svolta(p_valore jsonb)
returns boolean language sql immutable set search_path to '' as $$
    select coalesce(case jsonb_typeof(p_valore)
        when 'string' then (p_valore #>> '{}') ~ '[^[:space:]]'
        when 'number' then true
        when 'boolean' then p_valore = 'true'::jsonb
        when 'array' then exists (select 1 from jsonb_array_elements(p_valore) el
                                  where private.unita_lavoro_svolta(el))
        else false end, false);
$$;

create function private.minimo_unita_compiti(p_totale bigint)
returns bigint language sql immutable set search_path to '' as $$
    select (p_totale * 85 + 99) / 100;
$$;

create function private.stato_completamento_lavoro(
    p_chiave text, p_dati jsonb, p_pubblicata jsonb, p_bozza boolean
)
returns text language sql stable set search_path to '' as $$
    with conteggio as (
        select count(*) as totale, count(*) filter (where exists (
                   select from unnest(string_to_array(elenco.percorso, ';')) alternativa
                    where private.unita_lavoro_svolta(private.valore_unita_lavoro(p_dati, alternativa))
               )) as svolte
          from private.regole_completamento_lavori r
          cross join lateral unnest(r.unita) as elenco(percorso)
         where r.chiave = p_chiave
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

revoke all on function private.valore_unita_lavoro(jsonb, text), private.unita_lavoro_svolta(jsonb),
    private.minimo_unita_compiti(bigint), private.stato_completamento_lavoro(text, jsonb, jsonb, boolean) from public, anon, authenticated;

-- Una voce per attività o versione. Le risposte storiche sono lette con le stesse chiavi.
insert into private.regole_completamento_lavori (chiave, unita) values
    ('compito-bisogni-aiuto', array[
        'bis_osservazione_a', 'bis_osservazione_b', 'bis_osservazione_c', 'bis_prima_idea', 'bis_fisiologici',
        'bis_sicurezza', 'bis_appartenenza', 'bis_stima', 'bis_autorealizzazione', 'bis_conseguenza',
        'bis_atteggiamento', 'bis_dialogo', 'bis_osservatore', 'bis_servizio_ada', 'bis_risposta_ada',
        'bis_iris_bisogno', 'bis_iris_conseguenza', 'bis_iris_relazione', 'bis_iris_servizio',
        'bis_iris_limite', 'bis_renato_bisogno', 'bis_renato_conseguenza', 'bis_renato_relazione',
        'bis_renato_servizio', 'bis_renato_limite', 'bis_davide_bisogno', 'bis_davide_conseguenza',
        'bis_davide_relazione', 'bis_davide_servizio', 'bis_davide_limite', 'bis_schema_finale',
        'bis_revisione', 'bis_verifica_aiuto'
    ]),
    ('compito-caso-professionale', array[
        'cp_manca_fatti', 'cp_manca_info', 'cp_griglia_salute', 'cp_griglia_autonomia',
        'cp_griglia_relazioni', 'cp_griglia_casa', 'cp_griglia_economia', 'cp_griglia_rete', 'cp_cronologia',
        'cp_ipotesi_a', 'cp_ipotesi_b', 'cp_scelta', 'cp_rifiuto_proposta', 'cp_rifiuto_verbale', 'cp_tipo_1',
        'cp_tipo_2', 'cp_tipo_3', 'cp_tipo_4', 'cp_tipo_5'
    ]),
    ('compito-collage-autobiografico', array[
        'collage_tecnica', 'collage_nucleo', 'collage_situazione', 'collage_possibilita', 'title',
        'collage_variante'
    ]),
    ('compito-disabilita-quarto', array[
        'dis_riscrivi_1', 'dis_riscrivi_2', 'dis_riscrivi_3', 'dis_d1', 'dis_d2', 'dis_d3', 'dis_d4',
        'dis_d5', 'dis_anno_1', 'dis_anno_2', 'dis_anno_3', 'dis_anno_4', 'dis_anno_5', 'dis_anno_6',
        'dis_vf_1', 'dis_vf_2', 'dis_vf_3', 'dis_vf_4', 'dis_vf_5', 'dis_vf_6', 'dis_caso_giulia_1',
        'dis_caso_giulia_proposta', 'dis_caso_giuseppe_1', 'dis_caso_giuseppe_proposta', 'dis_caso_luca_1',
        'dis_caso_luca_proposta', 'dis_caso_marco_1', 'dis_caso_marco_2', 'dis_caso_marco_proposta',
        'dis_caso_roberto_1', 'dis_caso_roberto_proposta', 'dis_caso_sofia_1', 'dis_caso_sofia_2',
        'dis_caso_sofia_proposta'
    ]),
    ('compito-equipe-terzo', array[
        'eq_caso_ruolo', 'eq_caso_porto', 'eq_caso_chiedo', 'eq_caso_decisione', 'eq_caso_verbale', 'eq_d1',
        'eq_d2', 'eq_d3', 'eq_d4', 'eq_d5', 'eq_es1_1', 'eq_es1_2', 'eq_es1_3', 'eq_es1_4', 'eq_es1_5',
        'eq_es1_6', 'eq_es1_7', 'eq_es1_8', 'eq_es2_1', 'eq_es2_2', 'eq_es2_3', 'eq_es2_4', 'eq_es2_5',
        'eq_es2_6', 'eq_es2_7', 'eq_es2_8', 'eq_es3_1', 'eq_es3_2', 'eq_es3_3', 'eq_es3_4'
    ]),
    ('compito-fascicolo-disabilita-4sa', array[
        '1.1-pci-car', '1.1-dist-causa', '1.1-dist-car', '1.1-sm-cat', '1.1-sm-causa', '1.1-sm-car',
        '1.1-sla-cat', '1.1-sla-causa', '1.1-sla-car', '1.1-vis-causa', '1.1-vis-car', '1.1-udi-causa',
        '1.1-udi-car', '1.1-men-cat', '1.1-men-causa', '1.1-men-car', '1.1-down-cat', '1.1-down-causa',
        '1.1-down-car', '1.1-aut-cat', '1.1-aut-causa', '1.1-aut-car', '1.1-epi-cat', '1.1-epi-causa',
        '1.1-epi-car', '1.2-emi', '1.2-para', '1.2-tri', '1.2-tetra', '1.2-spas', '1.2-atet', '1.2-atas',
        '1.2-rigi', '1.2-trem', '1.2-aton', '1.2-mist', '1.3-becker-prot', '1.3-dmd-eta', '1.3-becker-vel',
        '1.3-dmd-deam', '1.3-dmd-men', '1.3-becker-men', '1.3-dmd-aspett', '1.3-becker-aspett', '1.4-cis',
        '1.4-rr', '1.4-pp', '1.4-sp', '1.4-pr', '1.5-cecass', '1.5-ipov-acuita', '1.5-ipov-desc',
        '1.5-mono-acuita', '1.5-mono-desc', '1.5-bili-acuita', '1.5-bili-desc', '1.5-neon-eff',
        '1.5-pninf-quando', '1.5-pninf-eff', '1.5-sninf-quando', '1.5-sninf-eff', '1.5-fanc-quando',
        '1.5-fanc-eff', '1.6-trasmiss-causa', '1.6-neuro-causa', '1.6-neuro-entita', '1.6-mista-causa',
        '1.6-mista-entita', '1.6-lieve-eff', '1.6-media-soglia', '1.6-media-eff', '1.6-grave-soglia',
        '1.6-grave-eff', '1.6-profonda-soglia', '1.6-profonda-eff', '1.6-preverb-eff', '1.6-periverb-quando',
        '1.6-periverb-eff', '1.6-postverb-quando', '1.6-postverb-eff', '1.7-lieve', '1.7-medio-qi',
        '1.7-medio-eta', '1.7-medio-cap', '1.7-grave-qi', '1.7-grave-cap', '1.7-graviss-qi',
        '1.7-graviss-eta', '1.7-graviss-cap', 'gloss-deficit', 'gloss-disab', 'gloss-accmod', 'gloss-icf',
        'gloss-pdv', 'gloss-budget', 'gloss-uvm', 'gloss-sostegno', 'gloss-colloc', 'gloss-epoche',
        '1.9-sost2', '1.9-int3', '1.9-sost4', '1.9-int5', '1.9-sost5', '1.9-sost6', '1.9-cd-chi',
        '1.9-cd-come', '1.9-csr-chi', '1.9-csr-come', '1.9-is-chi', '1.9-is-come', '1.9-sad-chi',
        '1.9-sad-come', '1.9-il-chi', '1.9-il-come', '2.1-a', '2.1-b', '2.2-uvh-sogg', '2.2-uvm-proc',
        '2.2-uvh-strum', '2.2-uvm-strum', '2.2-uvm-chi', '2.2-uvh-out', '2.2-uvm-out', '2.2-uvm-term',
        '2.2-dignita', '2.3-bps-prob', '2.3-med-misura', '2.3-bps-misura', '2.3-med-obj', '2.3-bps-obj',
        '2.3-med-ruolo', '2.3-bps-amb', '2.3-disease-sig', '2.3-disease-corr', '2.3-illness-sig',
        '2.3-illness-corr', '2.3-sickness-sig', '2.3-sickness-corr', '2.4-1-risc', '2.4-1-cambia',
        '2.4-2-risc', '2.4-2-cambia', '2.4-3-risc', '2.4-3-cambia', '2.4-esempio', '2.5-cd-dove',
        '2.5-csr-dove', '2.5-ad-dove', '2.5-cd-obj', '2.5-csr-obj', '2.5-ad-obj', '2.5-csr-chi', '2.5-ad-chi',
        '2.5-cd-gest', '2.5-csr-gest', '2.5-ad-gest', '2.5-cd-acc', '2.5-csr-acc', '2.5-ad-acc',
        '2.5-csr-strum', '2.5-ad-strum', '2.6-cop1', '2.6-cop2', '2.6-cop3', '3.1-1', '3.1-2', '3.1-3',
        '3.2-1', '3.2-2', '3.2-3', '3.3-1', '3.3-2', '3.3-3', '3.4-1', '3.4-2', '3.4-3', '3.5-1', '3.5-2',
        '3.5-3', '4.0-epoche', '4.2-1', '4.2-2', '4.2-3', '4.3-1', '4.3-2', '4.3-3', '4.4-1', '4.4-2',
        '4.4-3', '4.4-4', '4.5-1', '4.5-2', '4.5-3', '4.6-umane-desc', '4.6-umane-chi', '4.6-tech-desc',
        '4.6-tech-chi', '4.6-econ-desc', '4.6-econ-chi', '4.6-priv-desc', '4.6-priv-chi', '4.6-regressione',
        '4.7-ref-chi', '4.7-ref-fun', '4.7-sup-chi', '4.7-sup-fun', '4.7-titolarita', '5.1-prima', '5.1-dopo',
        '5.2', '5.3-porterei', '5.3-temo'
    ]),
    ('compito-lab-infanzia', array[
        'infanzia_obiettivo', 'infanzia_revisione', 'infanzia_verifica'
    ]),
    ('compito-operatore-percorso', array[
        'brainstorming-parole', 'brainstorming-iniziale', 'rete2-giulia', 'rete2-marco', 'rete2-i-ampiezza',
        'rete2-i-forza', 'rete2-i-densita', 'rete2-i-diversita', 'rete2-i-ponti', 'rete2-confronto',
        'rete2-intervento', 'step1-biologico', 'step1-psicologico', 'step1-sociale', 'step2-obiettivo1',
        'step2-obiettivo2', 'step2-obiettivo3', 'step3-reti-formali', 'step3-reti-informali', 'riflessione-1',
        'act_vf1|0|f', 'act_vf1|1|f', 'act_vf1|2|f', 'act_vf1|3|f', 'act_vf1|4|f', 'act_vf1|5|f',
        'act_bps1|0|f', 'act_bps1|1|f', 'act_bps1|2|f', 'act_bps1|3|f', 'act_bps1|4|f', 'act_bps1|5|f',
        'act_bps1|6|f', 'act_bps1|7|f', 'act_bps1|8|f', 'act_comp1|0|f', 'act_comp1|1|f', 'act_comp1|2|f',
        'act_comp1|3|f', 'act_comp1|4|f', 'act_comp1|5|f', 'act_ctx1|0|f', 'act_ctx1|1|f', 'act_ctx1|2|f',
        'act_ctx1|3|f', 'act_ctx1|4|f', 'act_ctx1|5|f', 'act_rete1|0|f', 'act_rete1|1|f', 'act_rete1|2|f',
        'act_rete1|3|f', 'act_rete1|4|f', 'act_rete1|5|f', 'act_rete1|6|f', 'act_rete1|7|f', 'act_rete1|8|f',
        'act_rete1|9|f', 'act_quiz2|0|f', 'act_quiz2|1|f', 'act_quiz2|2|f', 'act_quiz2|3|f', 'act_quiz2|4|f',
        'act_quiz2|5|f', 'act_ute1|0|f', 'act_ute1|1|f', 'act_ute1|2|f', 'act_ute1|3|f', 'act_ute1|4|f',
        'act_ute1|5|f', 'act_ute2|0|f', 'act_ute2|1|f', 'act_ute2|2|f', 'act_ute2|3|f', 'act_ute2|4|f',
        'act_ute2|5|f', 'act_quizf|0|f', 'act_quizf|1|f', 'act_quizf|2|f', 'act_quizf|3|f', 'act_quizf|4|f',
        'act_quizf|5|f', 'act_quizf|6|f', 'act_quizf|7|f', 'act_quizf|8|f', 'act_quizf|9|f'
    ]),
    ('compito-operatore-tra-pari', array[
        'brainstorming-iniziale', 'domanda-stimolo-1', 'q2_1', 'q2_2', 'q2_3', 'q2_4', 'q2_5',
        'analisi-critica-utenza', 'step1-biologico', 'step1-psicologico', 'step1-sociale', 'step2-obiettivo1',
        'step2-obiettivo2', 'step2-obiettivo3', 'step3-reti-informali', 'step3-reti-formali',
        'sfida-timeline', 'riflessione-1', 'riflessione-2', 'riflessione-3', 'riflessione-4', 'riflessione-5',
        'riflessione-6', 'task1-analisi-casi', 'task1-analisi-gruppo', 'task2-obiettivi', 'task2-giuseppe',
        'task2-gruppo', 'task2-famiglie', 'task3-equipe', 'task3-etica', 'task3-valutazione',
        'riflessione-finale-caso', 'qf1', 'qf2', 'qf3', 'qf4', 'qf5', 'qf6', 'qf7', 'qf8', 'qf9', 'qf10'
    ]),
    ('compito-relazione-seconda-prova', array[
        'rp_riscrivi_1', 'rp_riscrivi_2', 'rp_riscrivi_3', 'rp_sezione_bisogno', 'rp_sezione_ipotesi',
        'rp_sezione_indicatori', 'rp_sezione_pari'
    ]),
    ('compito-riconfigurare-disabilita', array[
        'verifica-media', 'verifica-accesso', 'verifica-scopo-dubbio', 'risposta-follia-sogno',
        'verifica-lettura-foucault', 'risposta-aperta-lettura', 'verifica-nota-stigma',
        'risposta-aperta-nota', 'verifica-ascolto-vissuto', 'verifica-documento', 'verifica-due-aiuti',
        'verifica-sostegno-contesto', 'risposta-aperta-decisione', 'verifica-contributo',
        'risposta-aperta-partecipazione', 'verifica-domanda-epoche', 'verifica-concorda-verifica',
        'risposta-aperta-trasferimento', 'verifica-passaggio-cogito|0', 'verifica-passaggio-cogito|1',
        'verifica-passaggio-cogito|2', 'verifica-stereotipo|0', 'verifica-stereotipo|1',
        'verifica-stereotipo|2', 'verifica-riconosci-sguardi|0', 'verifica-riconosci-sguardi|1',
        'verifica-riconosci-sguardi|2', 'verifica-pcs|0', 'verifica-pcs|1', 'verifica-pcs|2',
        'verifica-applica-argomento|0', 'verifica-applica-argomento|1', 'verifica-applica-argomento|2',
        'verifica-applica-mappa|0', 'verifica-applica-mappa|1', 'verifica-applica-mappa|2',
        'verifica-applica-procedura|0', 'verifica-applica-procedura|1', 'verifica-applica-procedura|2',
        'verifica-applica-procedura|3'
    ]),
    ('compito-ripasso-terzo', array[
        'answers|0-0', 'answers|0-1', 'answers|0-2', 'answers|0-3', 'answers|0-4', 'answers|0-5',
        'openAnswers|0|0', 'openAnswers|0|1', 'openAnswers|0|2', 'answers|1-0', 'answers|1-1', 'answers|1-2',
        'answers|1-3', 'answers|1-4', 'answers|1-5', 'openAnswers|1|0', 'openAnswers|1|1', 'openAnswers|1|2',
        'answers|2-0', 'answers|2-1', 'answers|2-2', 'answers|2-3', 'answers|2-4', 'answers|2-5',
        'openAnswers|2|0', 'openAnswers|2|1', 'openAnswers|2|2', 'answers|3-0', 'answers|3-1', 'answers|3-2',
        'answers|3-3', 'answers|3-4', 'openAnswers|3|0', 'openAnswers|3|1', 'openAnswers|3|2', 'answers|4-0',
        'answers|4-1', 'answers|4-2', 'answers|4-3', 'answers|4-4', 'answers|4-5', 'openAnswers|4|0',
        'openAnswers|4|1', 'openAnswers|4|2', 'answers|5-0', 'answers|5-1', 'answers|5-2', 'answers|5-3',
        'answers|5-4', 'answers|5-5', 'openAnswers|5|0', 'openAnswers|5|1', 'openAnswers|5|2', 'answers|6-0',
        'answers|6-1', 'answers|6-2', 'answers|6-3', 'answers|6-4', 'openAnswers|6|0', 'openAnswers|6|1',
        'openAnswers|6|2', 'case|facts', 'case|needs', 'case|needsResources', 'case|missing', 'case|roles',
        'case|network', 'case|objective', 'case|evaluation'
    ]),
    ('compito-servizi-autoapprendimento', array[
        'q1', 'q2', 'q3', 'reflection-1', 'q4', 'q5', 'q6', 'q7', 'q8', 'q9', 'case-study-2', 'project-needs',
        'project-short', 'project-long', 'project-services', 'project-network', 'project-monitoring', 'q10',
        'q11', 'q12', 'q13', 'q14', '_learningPathState|matchingState|1|pairs|0',
        '_learningPathState|matchingState|1|pairs|1', '_learningPathState|matchingState|1|pairs|2',
        '_learningPathState|matchingState|1|pairs|3'
    ]),
    ('compito-servizi-casi-guidati', array[
        'servizi_risposta_01', 'servizi_risposta_02', 'servizi_risposta_03', 'servizi_risposta_04',
        'lucia_strumento', 'lucia_motivo', 'lucia_dati_domande', 'lucia_percorso', 'lucia_revisione',
        'lucia_verifica', 'servizi_risposta_05', 'servizi_risposta_06', 'servizi_risposta_07',
        'servizi_risposta_08', 'servizi_risposta_09', 'servizi_risposta_10', 'servizi_risposta_11',
        'servizi_risposta_12', 'servizi_risposta_13', 'servizi_risposta_14', 'servizi_risposta_15',
        'servizi_risposta_16', 'servizi_risposta_17', 'servizi_risposta_18', 'servizi_risposta_19',
        'servizi_risposta_20'
    ]),
    ('compito-welfare-4-fasi', array[
        'brainstorm-welfare', 'diamond-example', 'concept-map-initial', 'ente-ex1', 'ente-ex2', 'ente-ex3',
        'quiz-legge1', 'scenario1-needs', 'scenario1-services', 'scenario2-needs', 'scenario2-services',
        'quiz-modello1', 'quiz-modello2', 'quiz-modello3', 'modello-riflessione', 'misconception',
        'maslow-difficulty', 'operator-example', 'network-collaboration', 'competenza-sviluppare',
        'helpful-aspect', 'concept-map-final', 'project-situation', 'project-needs', 'project-services',
        'project-actions', 'project-networks'
    ]),
    ('compito-welfare-semplificato-inclusivo', array[
        'wellbeing_1', 'wellbeing_2', 'wellbeing_3', 'helpers', 'story_person', 'story_help', 'learn_1',
        'learn_2', 'learn_3', 'learn_4', 'learn_5', 'final_reflection'
    ]),
    ('sommativa-biennio', array[
        'vb_64', 'vb_65', 'vb_66', 'vb_67', 'vb_68', 'vb_69', 'vb_70', 'vb_71', 'vb_72', 'vb_73', 'vb_74',
        'vb_75', 'vb_76', 'vb_77', 'vb_78', 'vb_79', 'vb_80', 'vb_4;vb_5;vb_6;vb_7', 'vb_8;vb_9;vb_10;vb_11',
        'vb_12;vb_13;vb_14;vb_15', 'vb_16;vb_17;vb_18;vb_19', 'vb_20;vb_21;vb_22;vb_23',
        'vb_24;vb_25;vb_26;vb_27', 'vb_28;vb_29;vb_30;vb_31', 'vb_32;vb_33;vb_34;vb_35',
        'vb_36;vb_37;vb_38;vb_39', 'vb_40;vb_41;vb_42;vb_43', 'vb_44;vb_45;vb_46;vb_47',
        'vb_48;vb_49;vb_50;vb_51', 'vb_52;vb_53;vb_54;vb_55', 'vb_56;vb_57;vb_58;vb_59',
        'vb_60;vb_61;vb_62;vb_63'
    ]),
    ('sommativa-quarto', array[
        'vq_84', 'vq_85', 'vq_86', 'vq_87', 'vq_88', 'vq_89', 'vq_90', 'vq_91', 'vq_92', 'vq_93', 'vq_94',
        'vq_95', 'vq_96', 'vq_97', 'vq_98', 'vq_99', 'vq_100', 'vq_101', 'vq_102', 'vq_103', 'vq_104',
        'vq_105', 'vq_106', 'vq_107', 'vq_108', 'vq_109', 'vq_110', 'vq_111', 'vq_112', 'vq_113', 'vq_114',
        'vq_115', 'vq_116', 'vq_117', 'vq_118', 'vq_119', 'vq_120', 'vq_121', 'vq_122', 'vq_123', 'vq_124',
        'vq_125', 'vq_126', 'vq_127', 'vq_4;vq_5;vq_6;vq_7', 'vq_8;vq_9;vq_10;vq_11',
        'vq_12;vq_13;vq_14;vq_15', 'vq_16;vq_17;vq_18;vq_19', 'vq_20;vq_21;vq_22;vq_23',
        'vq_24;vq_25;vq_26;vq_27', 'vq_28;vq_29;vq_30;vq_31', 'vq_32;vq_33;vq_34;vq_35',
        'vq_36;vq_37;vq_38;vq_39', 'vq_40;vq_41;vq_42;vq_43', 'vq_44;vq_45;vq_46;vq_47',
        'vq_48;vq_49;vq_50;vq_51', 'vq_52;vq_53;vq_54;vq_55', 'vq_56;vq_57;vq_58;vq_59',
        'vq_60;vq_61;vq_62;vq_63', 'vq_64;vq_65;vq_66;vq_67', 'vq_68;vq_69;vq_70;vq_71',
        'vq_72;vq_73;vq_74;vq_75', 'vq_76;vq_77;vq_78;vq_79', 'vq_80;vq_81;vq_82;vq_83'
    ]),
    ('sommativa-terzo', array[
        'vt_44', 'vt_45', 'vt_46', 'vt_47', 'vt_48', 'vt_49', 'vt_50', 'vt_51', 'vt_52', 'vt_53', 'vt_54',
        'vt_55', 'vt_56', 'vt_57', 'vt_58', 'vt_59', 'vt_60', 'vt_61', 'vt_62', 'vt_63', 'vt_64', 'vt_65',
        'vt_66', 'vt_67', 'vt_68', 'vt_69', 'vt_70', 'vt_71', 'vt_72', 'vt_73', 'vt_74',
        'vt_4;vt_5;vt_6;vt_7', 'vt_8;vt_9;vt_10;vt_11', 'vt_12;vt_13;vt_14;vt_15', 'vt_16;vt_17;vt_18;vt_19',
        'vt_20;vt_21;vt_22;vt_23', 'vt_24;vt_25;vt_26;vt_27', 'vt_28;vt_29;vt_30;vt_31',
        'vt_32;vt_33;vt_34;vt_35', 'vt_36;vt_37;vt_38;vt_39', 'vt_40;vt_41;vt_42;vt_43'
    ]),
    ('verifica-ia', array[
        'inputs|t1_explain', 'inputs|t2_explain', 'inputs|t3_example', 'inputs|t4_explain',
        'inputs|q1a_1_explain', 'inputs|prompt_ruolo', 'inputs|prompt_compito', 'inputs|prompt_contesto',
        'inputs|prompt_risultato', 'inputs|prompt_reasoning', 'inputs|prompt_stop', 'inputs|q1b_1_explain',
        'inputs|prompt_ruolo_scuola', 'inputs|prompt_compito_scuola', 'inputs|prompt_contesto_scuola',
        'inputs|prompt_risultato_scuola', 'inputs|prompt_reasoning_scuola', 'inputs|prompt_stop_scuola',
        'inputs|errore1', 'inputs|errore2', 'inputs|errore3', 'inputs|errore4', 'inputs|q2_2a',
        'inputs|q2_2b', 'inputs|q2_2c', 'inputs|q3_2a', 'inputs|q3_2b', 'inputs|q3_3a_motiv',
        'inputs|q3_3b_motiv', 'inputs|q4_1a', 'inputs|q4_1b', 'inputs|rischio1', 'inputs|rischio2',
        'inputs|rischio3', 'inputs|q5a', 'inputs|q5b', 'inputs|q5c', 'radios|t1', 'radios|t2', 'radios|t3',
        'radios|t4', 'radios|q1a_1', 'radios|q1b_1', 'radios|es_a', 'radios|es_b', 'radios|es_c',
        'radios|q3_3a', 'radios|q3_3b'
    ]);

create or replace function public.alunni_lavori(p_token text)
returns table (id uuid, page_path text, school_year integer, updated_at timestamptz, classe text,
               meta jsonb, compilati integer, totali integer, modificabile boolean)
language plpgsql security definer set search_path to '' as $$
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
                    e.chiave, p.data, c.pubblicata, c.progress_id is not null)),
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
$$;

create or replace function public.verifiche_docente_elaborati(p_token text, p_chiave text)
returns table (id uuid, class_code text, student_code text, school_year integer, updated_at timestamptz, stato text)
language plpgsql volatile security definer set search_path to '' as $$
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
              e.chiave, p.data, c.pubblicata, c.progress_id is not null) as stato) s
         where e.chiave = p_chiave
         order by p.school_year desc, private.alunni_sigla(p.class_code), private.alunni_codice(p.student_code);
end;
$$;

-- La verifica con consegna usa la struttura effettiva di ogni edizione.
create function private.verifica_operatore_unita(p_sezioni jsonb, p_risposte jsonb)
returns table(totale integer, svolte integer)
language sql immutable set search_path to '' as $$
    with domande as (
        select distinct e->>'id' as id
          from jsonb_array_elements(p_sezioni) s
          cross join lateral jsonb_array_elements(s->'elementi') e
         where nullif(e->>'id', '') is not null
    )
    select count(*)::integer, count(*) filter (where private.unita_lavoro_svolta(p_risposte->id))::integer
      from domande;
$$;
revoke all on function private.verifica_operatore_unita(jsonb, jsonb) from public, anon, authenticated;

create or replace function public.verifica_operatore_salva(p_chiave text, p_risposte jsonb, p_consegna boolean)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
    elaborato private.verifica_operatore_elaborati;
    domande jsonb;
    aggiornamenti jsonb := p_risposte;
    campi_iniziali text[];
    v_totale integer;
    v_svolte integer;
    v_consegna boolean := p_consegna;
begin
    if p_chiave is null or p_chiave !~ '^[a-f0-9]{64}$' then
        raise exception 'Accesso alla prova richiesto.' using errcode = '42501';
    end if;
    if p_risposte is null or jsonb_typeof(p_risposte) <> 'object' or octet_length(p_risposte::text) > 250000 then
        raise exception 'Le risposte superano la lunghezza consentita.' using errcode = '22023';
    end if;
    select * into elaborato from private.verifica_operatore_elaborati
      where chiave_hash = extensions.digest(p_chiave, 'sha256') for update;
    if not found then
        raise exception 'La verifica è stata aperta su un altro dispositivo: ricarica la pagina per continuare.' using errcode = '42501';
    end if;
    if elaborato.consegnato_il is not null then
        return jsonb_build_object('consegnato_il', elaborato.consegnato_il);
    end if;
    select sezioni into domande from private.verifica_operatore_edizioni where numero = elaborato.edizione;
    if exists (
        select 1 from jsonb_each(p_risposte) as r
        where jsonb_typeof(r.value) <> 'string' or char_length(r.value #>> '{}') > 5000
            or not exists (
                select 1 from jsonb_array_elements(domande) as s
                cross join lateral jsonb_array_elements(s->'elementi') as e
                where e->>'id' = r.key
                    and (e->>'fase' is distinct from '2' or elaborato.seconda_fase)
                    and (r.value = '""'::jsonb or not (e ? 'opzioni') or (e->'opzioni') @> jsonb_build_array(r.value))
            )
    ) then
        raise exception 'Una risposta non corrisponde alla verifica.' using errcode = '22023';
    end if;
    if elaborato.edizione between 2 and 3 and p_consegna and not elaborato.seconda_fase then
        raise exception 'Apri il nuovo dato prima di consegnare.' using errcode = '22023';
    end if;
    if elaborato.seconda_fase then
        select array(select e->>'id' from jsonb_array_elements(domande) as s
            cross join lateral jsonb_array_elements(s->'elementi') as e
            where e->>'iniziale' = 'true') into campi_iniziali;
        aggiornamenti := p_risposte - campi_iniziali;
    end if;
    if p_consegna then
        select t.totale, t.svolte into v_totale, v_svolte
          from private.verifica_operatore_unita(domande, elaborato.risposte || aggiornamenti) t;
        v_consegna := v_totale > 0 and v_svolte >= private.minimo_unita_compiti(v_totale);
    end if;
    update private.verifica_operatore_elaborati
       set risposte = elaborato.risposte || aggiornamenti, aggiornato_il = now(),
           consegnato_il = case when v_consegna then now() else null end
     where id = elaborato.id
     returning * into elaborato;
    if p_consegna and not v_consegna then
        return jsonb_build_object('consegnato_il', null, 'svolte', v_svolte,
                                  'minimo', private.minimo_unita_compiti(v_totale));
    end if;
    return jsonb_build_object('consegnato_il', elaborato.consegnato_il);
end;
$$;

create or replace function public.docente_riepilogo_valutazioni(
    p_token text, p_limite integer default 1000
)
returns jsonb
language plpgsql security definer set search_path to ''
as $$
begin
    perform private.alunni_docente(p_token);

    return (
        with elaborati as (
            select 'lavori' as fonte, to_jsonb(r) as riga, r.school_year, r.class_code,
                   r.student_code, p.profilo_id, r.updated_at, r.id,
                   c.pubblicata as valutazione,
                   private.stato_completamento_lavoro(
                       e.chiave, p.data, c.pubblicata, c.progress_id is not null) as stato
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
$$;

commit;
