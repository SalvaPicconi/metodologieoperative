-- Estrazione per il monitoraggio della valutazione (solo lettura).
-- Restituisce numeri e segnalazioni, MAI testi degli alunni né codici: ogni correzione è indicata dalle
-- prime 8 cifre del suo progress_id. Si lancia con il connettore Supabase (execute_sql) o, per l'IA locale,
-- con una sessione docente; il risultato si salva in un file e si passa a scripts/monitora_valutazione.py.
-- Parametri da sostituire: :anno (es. 2026) e :dal (es. '2026-09-01').
with recursive c as (
    select p.id, p.page_path, p.class_code, p.data, coalesce(v.pubblicata, v.bozza) j, v.aggiornata_il
      from private.verifiche_correzioni v join public.progress p on p.id = v.progress_id
     where p.school_year = :anno and v.aggiornata_il >= :dal::timestamptz
), flat(id, path, val, livello) as (
    select c.id, e.key, e.value, 1
      from c, jsonb_each(case when jsonb_typeof(c.data) = 'object' then c.data else '{}'::jsonb end) e
     where e.key !~ '^_'
    union all
    select f.id, f.path || '.' || x.k, x.v, f.livello + 1
      from flat f cross join lateral (
            select o.key k, o.value v from jsonb_each(case when jsonb_typeof(f.val) = 'object' then f.val else '{}'::jsonb end) o
            union all
            select (a.ord - 1)::text, a.value
              from jsonb_array_elements(case when jsonb_typeof(f.val) = 'array' then f.val else '[]'::jsonb end) with ordinality a(value, ord)
           ) x
     where f.livello < 6
), risposte as (
    select id, regexp_replace(path, '^act_', 'act.') campo, length(btrim(val #>> '{}')) lun
      from flat where jsonb_typeof(val) = 'string' and btrim(val #>> '{}') <> ''
), commenti as (
    select c.id, c.page_path, e->>'campo' campo, md5(lower(btrim(coalesce(e->>'commento', '')))) h,
           length(btrim(coalesce(e->>'commento', ''))) lun
      from c, jsonb_array_elements(case when jsonb_typeof(c.j->'commenti') = 'array' then c.j->'commenti' else '[]'::jsonb end) e
), ripetuti as (
    select page_path, campo, h from commenti where lun > 0 group by 1, 2, 3 having count(distinct id) >= 3
), righe as (
    select left(c.id::text, 8) id, c.page_path pagina, c.class_code classe,
           coalesce(nullif(lower(c.j->>'rivista_da'), ''), c.j->>'autore', 'sconosciuto') autore,
           c.j->>'tipo' tipo, c.j->>'fase' fase, c.j->>'voto' voto, c.j->>'voto_proposto' voto_proposto,
           (c.j ? 'motivazione_voto' and btrim(c.j->>'motivazione_voto') <> '') motivato,
           c.j#>>'{competenza,codice}' competenza, c.j#>>'{competenza,livello}' livello,
           (select round(10 * sum((x->>'punti')::numeric) / nullif(sum((x->>'massimo')::numeric), 0), 2)
              from jsonb_array_elements(case when jsonb_typeof(c.j#>'{griglia,criteri}') = 'array' then c.j#>'{griglia,criteri}' else '[]'::jsonb end) x
             where (x->>'punti') ~ '^[0-9.]+$' and (x->>'massimo') ~ '^[0-9.]+$') griglia10,
           (select count(*) from risposte r where r.id = c.id) risposte,
           (select count(*) from risposte r where r.id = c.id and r.lun >= 40
               and not exists (select 1 from commenti m where m.id = c.id and m.campo = r.campo)) lunghe_senza_commento,
           (select count(*) from commenti m where m.id = c.id and m.campo !~ '^blocco\.'
               and not exists (select 1 from risposte r where r.id = c.id and r.campo = m.campo)) commenti_senza_risposta,
           (select count(*) from commenti m where m.id = c.id) commenti,
           (select count(*) from commenti m where m.id = c.id and m.lun between 1 and 25) commenti_brevi,
           (select count(*) from commenti m join ripetuti t using (page_path, campo, h) where m.id = c.id) commenti_ripetuti,
           to_char(c.aggiornata_il at time zone 'Europe/Rome', 'YYYY-MM-DD') data
      from c
), segnalate as (
    -- Solo le correzioni con un problema puntuale sul voto (regole V*): le altre entrano nei totali.
    select r.*, case when r.voto ~ '^[0-9]+([.,][0-9]+)?$' then replace(r.voto, ',', '.')::numeric end v,
                case when r.voto_proposto ~ '^[0-9]+([.,][0-9]+)?$' then replace(r.voto_proposto, ',', '.')::numeric end vp
      from righe r
)
select jsonb_build_object(
    'estratto_il', to_char(now() at time zone 'Europe/Rome', 'YYYY-MM-DD HH24:MI'),
    'anno', :anno, 'dal', :dal,
    'aggregati', coalesce((select jsonb_agg(to_jsonb(a) order by a.pagina, a.autore) from (
        select pagina, autore, count(*) n, count(voto) con_voto, count(griglia10) con_griglia,
               count(*) filter (where fase = 'FINALE') finali,
               sum(risposte) risposte, sum(commenti) commenti, sum(lunghe_senza_commento) lunghe_senza_commento,
               sum(commenti_senza_risposta) commenti_senza_risposta, sum(commenti_brevi) commenti_brevi,
               sum(commenti_ripetuti) commenti_ripetuti, min(data) prima, max(data) ultima,
               coalesce(jsonb_agg(distinct competenza) filter (where competenza is not null), '[]'::jsonb) competenze
          from righe group by 1, 2) a), '[]'::jsonb),
    'segnalate', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'pagina', s.pagina, 'classe', s.classe,
            'autore', s.autore, 'fase', s.fase, 'voto', s.voto, 'voto_proposto', s.voto_proposto, 'motivato', s.motivato,
            'griglia10', s.griglia10, 'competenza', s.competenza, 'data', s.data) order by s.pagina, s.id)
          from segnalate s
         where (s.voto is not null and (s.v is null or s.v < 1 or s.v > 10))
            or (s.v is not null and s.griglia10 is not null and abs(s.v - s.griglia10) >= 1 and not s.motivato)
            or (s.v is not null and s.vp is not null and abs(s.v - s.vp) >= 1 and not s.motivato)
            or (s.fase = 'FINALE' and (s.voto is null or s.competenza is null))), '[]'::jsonb),
    'laboratorio', coalesce((select jsonb_agg(to_jsonb(l) order by l.attivita) from (
        select attivita, count(*) n, max(peso) peso,
               count(*) filter (where voto is not null and punteggi is not null
                   and abs(voto - greatest(1, round(2 * (select sum(x) from unnest(punteggi) x) / 25.0 * 10) / 2)) >= 1) scarto_rubrica
          from private.valutazioni_laboratorio where school_year = :anno and not annullato group by 1) l), '[]'::jsonb),
    'registro', coalesce((select jsonb_agg(to_jsonb(g) order by g.classe, g.quadrimestre) from (
        select classe, quadrimestre, count(*) n,
               count(*) filter (where voto is not null and (proposta->>'media') ~ '^[0-9.]+$'
                   and abs(voto - (proposta->>'media')::numeric) >= 1 and nota = '') scarto_senza_nota
          from private.valutazioni_registro where school_year = :anno group by 1, 2) g), '[]'::jsonb)
) estrazione;
