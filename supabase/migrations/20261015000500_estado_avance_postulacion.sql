-- v4 · Estado de avance en postulación (Renato)
-- Agrega historial auditable de transiciones de estado en postulaciones y permite
-- consultar el avance público mediante código único de carpeta (ej. AQ-2026-XXXXXXXX).

create table public.historial_estados_solicitud (
  id uuid primary key default gen_random_uuid(),
  solicitud_id uuid not null references public.solicitudes (id) on delete cascade,
  estado_anterior text,
  estado_nuevo text not null references public.estados_solicitud (nombre) on update cascade,
  comentario text,
  cambiado_por uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.historial_estados_solicitud enable row level security;

create index historial_estados_solicitud_idx
  on public.historial_estados_solicitud (solicitud_id, created_at desc);

-- Backfill inicial para solicitudes existentes sin historial registrado
insert into public.historial_estados_solicitud (
  solicitud_id,
  estado_anterior,
  estado_nuevo,
  comentario,
  created_at
)
select
  s.id,
  null,
  s.estado,
  'Postulación recibida en el sistema.',
  s.created_at
from public.solicitudes s
where not exists (
  select 1 from public.historial_estados_solicitud h where h.solicitud_id = s.id
);

-- Actualiza crear_solicitud para registrar el hito inicial en historial_estados_solicitud
drop function if exists public.crear_solicitud(uuid, text, text, text, text, text, bigint, uuid, text, text, text, text);

create or replace function public.crear_solicitud(
  p_solicitud_id uuid,
  p_nombre text,
  p_cargo text,
  p_familia_cargo text,
  p_cv_path text,
  p_cv_mime text,
  p_cv_size bigint,
  p_oferta_id uuid default null,
  p_codigo_carpeta text default null,
  p_nombre_carpeta text default null,
  p_storage_prefix text default null,
  p_cv_nombre_archivo text default null
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_candidato_id uuid;
  v_codigo text;
  v_nombre_carpeta text;
  v_prefix text;
begin
  if p_oferta_id is not null then
    if not exists (
      select 1 from public.ofertas where id = p_oferta_id and estado = 'Publicada'
    ) then
      raise exception 'La oferta seleccionada no está disponible para postulación.';
    end if;
  else
    if not exists (
      select 1 from public.familias_cargo where nombre = p_familia_cargo and activa = true
    ) then
      raise exception 'La familia o rubro de cargo no está activa para postulación.';
    end if;
  end if;

  v_codigo := coalesce(
    nullif(trim(p_codigo_carpeta), ''),
    'AQ-' || to_char(now(), 'YYYY') || '-' || upper(substr(replace(p_solicitud_id::text, '-', ''), 1, 8))
  );
  v_nombre_carpeta := coalesce(nullif(trim(p_nombre_carpeta), ''), p_nombre || ' [' || v_codigo || ']');
  v_prefix := coalesce(nullif(trim(p_storage_prefix), ''), p_solicitud_id::text);

  insert into public.candidatos (nombre)
  values (p_nombre)
  returning id into v_candidato_id;

  insert into public.solicitudes (id, candidato_id, oferta_id, cargo, familia_cargo, estado)
  values (p_solicitud_id, v_candidato_id, p_oferta_id, p_cargo, p_familia_cargo, 'Pendiente');

  insert into public.carpetas_postulacion (
    solicitud_id,
    oferta_id,
    codigo_unico,
    nombre_carpeta,
    storage_prefix
  ) values (
    p_solicitud_id,
    p_oferta_id,
    v_codigo,
    v_nombre_carpeta,
    v_prefix
  );

  insert into public.documentos (
    solicitud_id,
    tipo,
    bucket,
    storage_path,
    nombre_archivo,
    mime_type,
    size_bytes
  ) values (
    p_solicitud_id,
    'cv',
    'cvs',
    p_cv_path,
    coalesce(nullif(trim(p_cv_nombre_archivo), ''), 'curriculum.pdf'),
    p_cv_mime,
    p_cv_size
  );

  insert into public.historial_estados_solicitud (
    solicitud_id,
    estado_anterior,
    estado_nuevo,
    comentario
  ) values (
    p_solicitud_id,
    null,
    'Pendiente',
    'Postulación recibida y registrada en carpeta privada.'
  );

  return p_solicitud_id;
end;
$$;

revoke all on function public.crear_solicitud(uuid, text, text, text, text, text, bigint, uuid, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.crear_solicitud(uuid, text, text, text, text, text, bigint, uuid, text, text, text, text)
  to service_role;
