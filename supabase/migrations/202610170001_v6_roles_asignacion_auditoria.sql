-- Migración v6: Control de acceso por roles (RBAC), gestión de equipo y trazabilidad de asignaciones

alter table public.profiles
  add column if not exists area text not null default 'Selección y Desarrollo',
  add column if not exists activo boolean not null default true,
  add column if not exists updated_at timestamptz not null default now();

-- Actualizar restricción de roles permitidos si existe una previa
do $$
begin
  if exists (
    select 1
    from pg_constraint
    where conname = 'profiles_rol_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles drop constraint profiles_rol_check;
  end if;
end $$;

update public.profiles
set rol = lower(trim(rol))
where rol is not null;

update public.profiles
set rol = 'analista'
where rol is null or rol not in ('admin', 'analista', 'evaluador', 'jefatura');

alter table public.profiles
  add constraint profiles_rol_check
  check (rol in ('admin', 'analista', 'evaluador', 'jefatura'));

-- Tabla de registro de notificaciones y eventos de asignación (lista para integración SMTP/Resend)
create table if not exists public.notificaciones_postulacion (
  id uuid primary key default gen_random_uuid(),
  solicitud_id uuid not null references public.solicitudes(id) on delete cascade,
  tipo_evento text not null check (tipo_evento in ('asignacion_responsable', 'cambio_estado', 'documento_cargado')),
  destinatario_email text,
  destinatario_nombre text,
  asunto text not null,
  detalle text not null,
  estado_envio text not null default 'registrada' check (estado_envio in ('registrada', 'enviada', 'omitida')),
  creado_por uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_notificaciones_solicitud_created
  on public.notificaciones_postulacion (solicitud_id, created_at desc);

alter table public.notificaciones_postulacion enable row level security;

drop policy if exists "Equipo autenticado lee notificaciones" on public.notificaciones_postulacion;
create policy "Equipo autenticado lee notificaciones"
  on public.notificaciones_postulacion
  for select
  to authenticated
  using (true);

drop policy if exists "Equipo autenticado inserta notificaciones" on public.notificaciones_postulacion;
create policy "Equipo autenticado inserta notificaciones"
  on public.notificaciones_postulacion
  for insert
  to authenticated
  with check (true);
