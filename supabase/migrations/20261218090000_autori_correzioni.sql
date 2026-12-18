-- [CLAUDE 2026-12-18] Autore dell'ultima versione di ogni correzione, per l'etichetta in Area docente.
-- Funzione nuova, solo lettura: non cambia elaborati, salvataggi né la vista degli alunni.
-- docente: salvata dall'Area docente (rivista_da = 'docente', scritto da correzione-in-pagina.js)
-- claude / gpt: firmata dall'AI (rivista_da); qwen: correttore locale (autore = 'qwen-locale') non ancora rivisto.
create or replace function public.verifiche_docente_autori(p_token text, p_chiave text)
returns table (id uuid, autore text)
language plpgsql volatile security definer set search_path to '' as $$
declare
    v_doc text := private.alunni_docente(p_token);
begin
    return query
        select p.id,
               case
                   when lower(coalesce(c.bozza->>'rivista_da', '')) in ('docente', 'claude', 'gpt')
                       then lower(c.bozza->>'rivista_da')
                   when c.bozza->>'autore' = 'qwen-locale' then 'qwen'
                   else null
               end
          from public.progress p
          join private.verifiche_elenco e on e.page_path = private.alunni_percorso(p.page_path)
          join private.verifiche_correzioni c on c.progress_id = p.id
         where e.chiave = p_chiave;
end;
$$;
revoke all on function public.verifiche_docente_autori(text, text) from public;
grant execute on function public.verifiche_docente_autori(text, text) to anon, authenticated, service_role;
