-- Catalogo del titolare, consultabile con una sessione dell'Area docente.
create table private.programmi_docente (
    singleton boolean primary key default true check (singleton),
    documento jsonb not null check (jsonb_typeof(documento) = 'object')
);

alter table private.programmi_docente enable row level security;
revoke all on table private.programmi_docente from public, anon, authenticated;

create function public.docente_programmi_ssas(p_token text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
begin
    if private.progress_docente_sessione_ok(p_token) is not true then
        raise exception 'sessione docente scaduta' using errcode = '42501';
    end if;

    return (select documento from private.programmi_docente where singleton);
end;
$$;

revoke all on function public.docente_programmi_ssas(text) from public, anon, authenticated;
grant execute on function public.docente_programmi_ssas(text) to anon, authenticated;
