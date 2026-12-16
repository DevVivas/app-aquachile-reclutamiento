-- v2 · Carpeta privada de CV y documentos de evaluación (Renato)
-- Crea carpeta privada por postulación (nombre del postulante + código único),
-- amplía tipos de documentos (cv, informe_psicolaboral, notas_entrevista) y registra
-- consentimiento explícito para el uso de transcripción/notas de entrevista.

create table public.carpetas_postulacion (
  id uuid primary key default gen_random_uuid(),
  solicitud_id uuid not null unique references public.solicitudes (id) on delete cascade,
  oferta_id uuid references public.ofertas (id) on delete set null,
  codigo_unico text not null unique,
  nombre_carpeta text not null,
  storage_prefix text not null unique,
  created_at timestamptz not null default now()
);
alter table public.carpetas_postulacion enable row level security;

create index carpetas_postulacion_oferta_idx on public.carpetas_postulacion (oferta_id);

-- Amplía documentos para soportar informe psicolaboral, notas/transcripción y trazabilidad.
alter table public.documentos
  drop constraint if exists documentos_tipo_check;

alter table public.documentos
  add constraint documentos_tipo_check
  check (tipo in ('cv', 'plantilla', 'informe_psicolaboral', 'notas_entrevista'));

alter table public.documentos
  add column if not exists nombre_archivo text,
  add column if not exists autorizacion_transcripcion boolean not null default false,
  add column if not exists subido_por uuid references public.profiles (id) on delete set null;

-- Bucket privado adicional para informes psicolaborales y notas/transcripciones
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'expedientes', 'expedientes', false, 15728640,
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain'
  ]
)
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Actualiza crear_solicitud para crear también la carpeta privada con nombre y código único
drop function if exists public.crear_solicitud(uuid, text, text, text, text, text, bigint, uuid);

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

  return p_solicitud_id;
end;
$$;

revoke all on function public.crear_solicitud(uuid, text, text, text, text, text, bigint, uuid, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.crear_solicitud(uuid, text, text, text, text, text, bigint, uuid, text, text, text, text)
  to service_role;
