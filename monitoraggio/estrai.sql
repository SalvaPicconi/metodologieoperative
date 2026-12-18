-- Estrazione per il monitoraggio dei pesi (solo lettura).
-- Per ogni pagina corretta: quanti elaborati e quanto hanno scritto in media gli alunni (indizio per il criterio
-- «Durata e impegno»). Restituisce solo numeri: MAI testi degli alunni né codici.
-- Si lancia con il connettore Supabase (execute_sql) o, per l'IA locale, con una sessione docente; il risultato
-- si salva in un file fuori dal repository e si passa a: scripts/monitora_valutazione.py controlla <file>.
-- Parametri da sostituire: :anno (es. 2026) e :dal (es. '2026-09-01').
with recursive c as (
    select p.id, p.page_path, p.data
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
), per_elaborato as (
    select c.id, c.page_path,
           coalesce((select sum(length(btrim(f.val #>> '{}'))) from flat f
                      where f.id = c.id and jsonb_typeof(f.val) = 'string' and length(btrim(f.val #>> '{}')) >= 3), 0) caratteri,
           (select count(*) from flat f where f.id = c.id and jsonb_typeof(f.val) = 'string' and length(btrim(f.val #>> '{}')) >= 3) risposte
      from c
)
select jsonb_build_object(
    'estratto_il', to_char(now() at time zone 'Europe/Rome', 'YYYY-MM-DD HH24:MI'),
    'anno', :anno, 'dal', :dal,
    'pagine', coalesce((select jsonb_agg(to_jsonb(a) order by a.pagina) from (
        select page_path pagina, count(*) elaborati,
               round(avg(caratteri)) caratteri_medi, round(avg(risposte), 1) risposte_medie
          from per_elaborato group by 1) a), '[]'::jsonb)
) estrazione;
