-- v1 · Portal público y ofertas laborales (Renato)
-- Tabla de ofertas, vínculo opcional en solicitudes y actualización de crear_solicitud.

create table public.ofertas (
  id uuid primary key default gen_random_uuid(),
  cargo text not null check (char_length(cargo) between 3 and 80),
  familia_cargo text not null references public.familias_cargo (nombre) on update cascade,
  ubicacion text not null check (char_length(ubicacion) between 2 and 120),
  modalidad text not null check (modalidad in ('Presencial', 'Híbrida', 'Remota', 'Turnos / Faena')),
  fecha_publicacion date not null default current_date,
  fecha_cierre date not null,
  vacantes int not null default 1 check (vacantes between 1 and 99),
  requisitos text not null check (char_length(requisitos) between 10 and 3000),
  funciones text not null check (char_length(funciones) between 10 and 3000),
  beneficios text not null check (char_length(beneficios) between 5 and 2000),
  rango_salarial text not null check (char_length(rango_salarial) between 3 and 120),
  estado text not null default 'Borrador' check (
    estado in ('Borrador', 'Publicada', 'Despublicada', 'Cerrada por cupos', 'Cerrada administrativamente')
  ),
  motivo_cierre text,
  creado_por uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.ofertas enable row level security;

create index ofertas_estado_fecha_idx on public.ofertas (estado, fecha_publicacion desc);

alter table public.solicitudes
  add column oferta_id uuid references public.ofertas (id) on delete set null;

create index solicitudes_oferta_id_idx on public.solicitudes (oferta_id);

-- Actualiza crear_solicitud para aceptar p_oferta_id (opcional) manteniendo compatibilidad.
drop function if exists public.crear_solicitud(uuid, text, text, text, text, text, bigint);

create or replace function public.crear_solicitud(
  p_solicitud_id uuid,
  p_nombre text,
  p_cargo text,
  p_familia_cargo text,
  p_cv_path text,
  p_cv_mime text,
  p_cv_size bigint,
  p_oferta_id uuid default null
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_candidato_id uuid;
begin
  if p_oferta_id is not null then
    if not exists (
      select 1 from public.ofertas where id = p_oferta_id and estado = 'Publicada'
    ) then
      raise exception 'La oferta seleccionada no está disponible para postulación.';
    end if;
  end if;

  insert into public.candidatos (nombre)
  values (p_nombre)
  returning id into v_candidato_id;

  insert into public.solicitudes (id, candidato_id, oferta_id, cargo, familia_cargo, estado)
  values (p_solicitud_id, v_candidato_id, p_oferta_id, p_cargo, p_familia_cargo, 'Pendiente');

  insert into public.documentos (solicitud_id, tipo, bucket, storage_path, mime_type, size_bytes)
  values (p_solicitud_id, 'cv', 'cvs', p_cv_path, p_cv_mime, p_cv_size);

  return p_solicitud_id;
end;
$$;

revoke all on function public.crear_solicitud(uuid, text, text, text, text, text, bigint, uuid)
  from public, anon, authenticated;
grant execute on function public.crear_solicitud(uuid, text, text, text, text, text, bigint, uuid)
  to service_role;

-- Datos semilla verosímiles de AquaChile (Sur de Chile)
insert into public.ofertas (
  cargo,
  familia_cargo,
  ubicacion,
  modalidad,
  fecha_publicacion,
  fecha_cierre,
  vacantes,
  requisitos,
  funciones,
  beneficios,
  rango_salarial,
  estado
) values
(
  'Buzo Intermedio Centro de Cultivo',
  'Operaciones y Logística',
  'Quellón, Chiloé',
  'Turnos / Faena',
  current_date - interval '5 days',
  current_date + interval '25 days',
  3,
  'Matrícula de Buzo Intermedio vigente otorgada por DIRECTEMAR. Experiencia mínima de 2 años en centros de cultivo de salmónidos, inspección de redes y fondeos. Disponibilidad para trabajar en sistema de turnos 14x14.',
  'Ejecutar inmersiones de inspección y mantención preventiva de estructuras submarinas, redes peceras y loberas. Registrar bitácoras diarias de buceo y cumplir estrictamente los protocolos de seguridad marítima y prevención de riesgos de AquaChile.',
  'Seguro complementario de salud y vida, alimentación completa en centro, traslado desde puntos de embarque en Chiloé y Puerto Montt, bono por desempeño trimestral.',
  '$1.250.000 - $1.450.000 líquidos',
  'Publicada'
),
(
  'Jefe de Turno Planta de Proceso',
  'Operaciones y Logística',
  'Calbuco, Región de Los Lagos',
  'Presencial',
  current_date - interval '3 days',
  current_date + interval '20 days',
  1,
  'Ingeniería en Alimentos, Acuicultura, Industrial o carrera afín. Al menos 3 años liderando líneas de fileteo o empaque en plantas pesqueras o salmoneras, con dominio de normas HACCP y BRC.',
  'Dirigir al equipo operativo del turno asegurando metas de rendimiento, calidad e inocuidad alimentaria. Coordinar abastecimiento de materia prima con planificación y reportar indicadores de eficiencia operativa.',
  'Casino corporativo, bus de acercamiento desde Puerto Montt y Calbuco, seguro de salud familiar, aguinaldos de Fiestas Patrias y Navidad.',
  '$1.800.000 - $2.150.000 líquidos',
  'Publicada'
),
(
  'Analista TI/QA Sistemas Productivos',
  'Tecnología e Informática',
  'Puerto Montt, Región de Los Lagos',
  'Híbrida',
  current_date - interval '2 days',
  current_date + interval '30 days',
  1,
  'Ingeniería en Informática, Ejecución o analista programador. Experiencia de 2 años en aseguramiento de calidad de software (QA), pruebas automatizadas, SQL y levantamiento de procesos productivos o ERP.',
  'Diseñar y ejecutar planes de prueba funcionales y de regresión para plataformas internas de trazabilidad y logística. Documentar incidencias junto a usuarios clave en plantas y centros de cultivo.',
  'Modalidad híbrida (3 días oficina en Puerto Montt, 2 teletrabajo), seguro complementario de salud y dental, bono anual por cumplimiento y capacitación técnica.',
  '$1.650.000 - $1.950.000 líquidos',
  'Publicada'
),
(
  'Analista Contable y Control de Costos',
  'Administración y Finanzas',
  'Puerto Montt, Región de Los Lagos',
  'Presencial',
  current_date - interval '7 days',
  current_date + interval '15 days',
  2,
  'Contador Auditor o Ingeniero Comercial. Experiencia mínima de 2 años en análisis de cuentas, conciliaciones bancarias, cierre mensual bajo normativa IFRS y manejo avanzado de Excel y SAP.',
  'Ejecutar análisis de variaciones de costos por centro de cultivo, preparar reportes financieros mensuales y apoyar auditorías internas y externas del área de administración y finanzas.',
  'Seguro de salud y vida sin costo para el titular, bono de colación y movilización, convenio con instituciones educativas y día libre de cumpleaños.',
  '$1.350.000 - $1.550.000 líquidos',
  'Publicada'
),
(
  'Ejecutivo Comercial Mercado Exportación',
  'Comercial y Ventas',
  'Puerto Varas, Región de Los Lagos',
  'Híbrida',
  current_date - interval '10 days',
  current_date - interval '1 day',
  1,
  'Ingeniería Comercial o Comercio Exterior. Inglés avanzado excluyente y 3 años de experiencia en exportación de productos del mar hacia Norteamérica o Asia.',
  'Gestionar cartera de clientes internacionales, negociar programas de despacho semanal y coordinar documentación de exportación con comercio exterior y plantas.',
  'Seguro complementario de salud, bono variable trimestral por volumen y margen, teletrabajo parcial y estacionamiento en oficina Puerto Varas.',
  '$2.100.000 - $2.500.000 líquidos',
  'Borrador'
);
