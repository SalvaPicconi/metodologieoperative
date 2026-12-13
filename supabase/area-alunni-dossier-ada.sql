-- Dossier di Ada in «I miei lavori» e in «Correzione verifiche e compiti».
insert into private.alunni_pagine (page_path, titolo, abilitata)
values ('/materiali/quinto/dossier-ada.html', 'Il dossier di Ada · UDA 9 di quinta', true)
on conflict (page_path) do nothing;

insert into private.verifiche_elenco (page_path, chiave, titolo, tipo)
values ('/materiali/quinto/dossier-ada.html', 'compito-dossier-ada', 'Il dossier di Ada · UDA 9 di quinta', 'compito')
on conflict (page_path) do nothing;

-- Una singola unità completa distingue la bozza dalla consegna.
insert into private.regole_completamento_lavori (chiave, unita)
values ('compito-dossier-ada', array['_ada_consegnato+ada_mappa+ada_autonomia+ada_ambiente+ada_procedura+ada_relazione'])
on conflict (chiave) do nothing;

create function private.alunni_proteggi_consegna_ada()
returns trigger language plpgsql set search_path = '' as $$
declare
    campo text;
begin
    if tg_op = 'UPDATE' then
        if old.data->'_ada_consegnato' = 'true'::jsonb then
            if new.data is distinct from old.data then
                raise exception 'Il dossier è già stato consegnato.' using errcode = '42501', hint = 'consegnato';
            end if;
            return new;
        end if;
    end if;
    if new.data->'_ada_consegnato' = 'true'::jsonb then
        foreach campo in array array['ada_mappa','ada_autonomia','ada_ambiente','ada_procedura','ada_relazione']
        loop
            if jsonb_typeof(new.data->campo) is distinct from 'string'
                or (new.data->>campo) !~ '[^[:space:]]'
                or length(new.data->>campo) > 1800 then
                raise exception 'Compila tutte e cinque le parti del dossier.' using errcode = '22023', hint = 'incompleto';
            end if;
        end loop;
    end if;
    return new;
end;
$$;

revoke all on function private.alunni_proteggi_consegna_ada() from public, anon, authenticated;

create trigger alunni_proteggi_consegna_ada
before insert or update of data on public.progress
for each row
when (new.page_path in ('/materiali/quinto/dossier-ada.html', '/metodologieoperative/materiali/quinto/dossier-ada.html'))
execute function private.alunni_proteggi_consegna_ada();
