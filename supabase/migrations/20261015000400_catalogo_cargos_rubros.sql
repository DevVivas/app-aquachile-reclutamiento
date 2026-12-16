-- v3 · Panel administrativo de cargos y rubros (Renato)
-- Gestiona catálogo dinámico de familias/rubros y cargos con su documentación asociada
-- (descripción de cargo y pauta de entrevista) en Storage privado, preservando registros históricos.

alter table public.familias_cargo
  add column if not exists descripcion text,
  add column if not exists activa boolean not null default true,
  add column if not exists updated_at timestamptz not null default now();

create table public.catalogo_cargos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null unique,
  familia_cargo text not null references public.familias_cargo (nombre) on update cascade on delete restrict,
  descripcion_resumen text,
  activo boolean not null default true,
  descripcion_doc_path text,
  descripcion_doc_nombre text,
  descripcion_doc_mime text,
  descripcion_doc_size bigint,
  pauta_doc_path text,
  pauta_doc_nombre text,
  pauta_doc_mime text,
  pauta_doc_size bigint,
  creado_por uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint catalogo_cargos_nombre_length check (char_length(trim(nombre)) between 2 and 120)
);
alter table public.catalogo_cargos enable row level security;

create index catalogo_cargos_familia_idx on public.catalogo_cargos (familia_cargo);
create index catalogo_cargos_activo_idx on public.catalogo_cargos (activo);

-- Bucket privado para descripciones de cargo y pautas de entrevista del catálogo
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'catalogo-cargos', 'catalogo-cargos', false, 15728640,
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Actualiza crear_solicitud para exigir que la familia de cargo esté activa en postulaciones abiertas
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

  return p_solicitud_id;
end;
$$;

revoke all on function public.crear_solicitud(uuid, text, text, text, text, text, bigint, uuid, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.crear_solicitud(uuid, text, text, text, text, text, bigint, uuid, text, text, text, text)
  to service_role;
