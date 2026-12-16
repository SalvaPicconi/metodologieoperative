-- Il caso scelto è già la prima bozza. Nessun elenco nominativo esposto.
-- La stessa classe riutilizza i 18 casi nel successivo anno scolastico.
create unique index animazione_un_caso_per_classe
    on public.progress (school_year, upper(class_code), ((data->>'ap_caso')::integer))
    where page_path = '/materiali/quarto/animazione-laboratorio.html';

create function private.animazione_blocca_caso()
returns trigger language plpgsql set search_path = '' as $$
begin
    if tg_op = 'INSERT' then
        if current_setting('app.animazione_scelta', true) is distinct from 'confermata' then
            raise exception 'Scegli un caso dalla pagina del progetto.' using errcode = '42501';
        end if;
    elsif old.data->>'ap_caso' is distinct from new.data->>'ap_caso'
       or old.school_year is distinct from new.school_year
       or upper(old.class_code) is distinct from upper(new.class_code)
       or old.student_code is distinct from new.student_code then
        raise exception 'La scelta è già confermata.' using errcode = '22023';
    end if;
    if coalesce(new.data->>'ap_caso', '') !~ '^(0?[1-9]|1[0-8])$' then
        raise exception 'Caso non valido.' using errcode = '22023';
    end if;
    return new;
end;
$$;
revoke all on function private.animazione_blocca_caso() from public, anon, authenticated;

create trigger animazione_scelta_confermata
before insert or update of data,class_code,student_code,school_year on public.progress
for each row when (new.page_path = '/materiali/quarto/animazione-laboratorio.html')
execute function private.animazione_blocca_caso();

create function public.alunni_animazione_casi(p_token text, p_caso integer default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
    v_profilo uuid := private.alunni_sessione(p_token);
    v_anno integer := private.alunni_anno_corrente();
    v_classe text;
    v_pagina constant text := '/materiali/quarto/animazione-laboratorio.html';
    v_lavoro jsonb;
    v_occupati jsonb;
    v_mio integer;
    v_vincolo text;
begin
    select c.sigla into v_classe
      from private.alunni_iscrizioni i join private.alunni_classi c on i.classe_id = c.id
     where i.profilo_id = v_profilo and i.school_year = v_anno;
    if v_classe is null then
        raise exception 'Iscrizione non disponibile.' using errcode = '42501', hint = 'iscrizione';
    end if;
    if p_caso is not null and p_caso not between 1 and 18 then
        raise exception 'Caso non valido.' using errcode = '22023';
    end if;

    -- Due schede dello stesso profilo ricevono la stessa scelta.
    if p_caso is not null then
        perform pg_advisory_xact_lock(hashtextextended('animazione:' || v_profilo::text, 0));
    end if;
    v_lavoro := public.alunni_lavoro_apri(p_token, v_pagina);
    if not coalesce((v_lavoro->>'modificabile')::boolean, false) then
        raise exception 'Scheda non disponibile.' using errcode = '42501', hint = 'pagina';
    end if;
    v_mio := (v_lavoro->'data'->>'ap_caso')::integer;
    if p_caso is not null and v_mio is null then
        begin
            perform set_config('app.animazione_scelta', 'confermata', true);
            perform public.alunni_lavoro_salva(p_token, v_pagina,
                coalesce(nullif(v_lavoro->'data','null'::jsonb),'{}'::jsonb) ||
                    jsonb_build_object('ap_caso', lpad(p_caso::text, 2, '0')),
                (v_lavoro->>'versione')::timestamptz, (v_lavoro->>'id')::uuid);
            perform set_config('app.animazione_scelta', '', true);
            v_mio := p_caso;
        exception when unique_violation then
            get stacked diagnostics v_vincolo = constraint_name;
            if v_vincolo <> 'animazione_un_caso_per_classe' then raise; end if;
            -- Un compagno ha confermato per primo. La sua identità resta riservata.
        end;
    end if;
    select coalesce(jsonb_agg((p.data->>'ap_caso')::integer order by p.data->>'ap_caso'), '[]'::jsonb)
      into v_occupati from public.progress p
     where p.page_path = '/materiali/quarto/animazione-laboratorio.html'
       and p.school_year = v_anno and upper(p.class_code) = upper(v_classe)
       and p.data->>'ap_caso' is not null;
    return jsonb_build_object('mio',v_mio,'occupati',v_occupati);
end;
$$;
revoke all on function public.alunni_animazione_casi(text,integer) from public;
grant execute on function public.alunni_animazione_casi(text,integer) to anon,authenticated;
