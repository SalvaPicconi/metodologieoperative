-- Gioco di benvenuto dell'Area alunni (richiesta del docente, 30/12/2026): chi l'ha già visto non lo
-- ritrova, da qualunque dispositivo entri. Prima lo ricordava solo il browser.
-- Solo aggiunte: una tabella privata e una funzione. Nessun salvataggio esistente viene toccato.
begin;

create table private.alunni_gioco (
    profilo_id uuid not null references private.alunni_profili (id) on delete cascade,
    chiave text not null check (chiave ~ '^[a-z0-9-]{1,40}$'),
    visto_il timestamptz not null default now(),
    primary key (profilo_id, chiave)
);
alter table private.alunni_gioco enable row level security;
revoke all on private.alunni_gioco from public, anon, authenticated;

-- Dice se l'alunno della sessione ha già visto il gioco; con p_segna lo registra.
create function public.alunni_gioco_visto(p_token text, p_chiave text, p_segna boolean default false)
returns boolean language plpgsql volatile security definer set search_path to '' as $$
declare
    v_profilo uuid := private.alunni_sessione(p_token);
    v_visto boolean;
begin
    select exists (select 1 from private.alunni_gioco g
                    where g.profilo_id = v_profilo and g.chiave = p_chiave) into v_visto;
    if p_segna and not v_visto then
        insert into private.alunni_gioco (profilo_id, chiave) values (v_profilo, p_chiave)
        on conflict do nothing;
    end if;
    return v_visto;
end;
$$;
revoke all on function public.alunni_gioco_visto(text, text, boolean) from public;
grant execute on function public.alunni_gioco_visto(text, text, boolean) to anon, authenticated;

commit;
