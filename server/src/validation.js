import { HttpError } from './errors.js'

const CANDIDATE_NAME_MIN = 3
const CANDIDATE_NAME_MAX = 120
const JOB_TITLE_MIN = 2
const JOB_TITLE_MAX = 120
const JOB_FAMILY_MAX = 100
const NAME_PATTERN = /^[\p{L}][\p{L}\s'-]*$/u
const JOB_TITLE_PATTERN = /^[\p{L}\d][\p{L}\d\s().,/-]*$/u
// eslint-disable-next-line no-control-regex -- se buscan a propósito para rechazarlos
const CONTROL_CHARS_PATTERN = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/

const ALLOWED_MODALITIES = ['Presencial', 'Híbrido', 'Remoto', 'Turnos / Faena']
const ALLOWED_OFFER_STATUSES = ['Borrador', 'Publicada', 'Cerrada']
const ALLOWED_SOLICITUD_STATUSES = ['Pendiente', 'En evaluación', 'Completada', 'Descartada']
const FOLDER_CODE_PATTERN = /^AQ-\d{4}-[A-Z0-9]{6,12}$/
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

function normalizeText(value) {
  if (typeof value !== 'string') return ''
  return value.trim().replace(/\s+/g, ' ')
}

function normalizeMultilineText(value) {
  if (typeof value !== 'string') return ''
  return value.replace(/\r\n/g, '\n').trim()
}

export function validateCandidateName(raw) {
  const value = normalizeText(raw)
  if (!value) throw new HttpError(400, 'El nombre del candidato es obligatorio.')
  if (value.length < CANDIDATE_NAME_MIN || value.length > CANDIDATE_NAME_MAX) {
    throw new HttpError(
      400,
      `El nombre del candidato debe tener entre ${CANDIDATE_NAME_MIN} y ${CANDIDATE_NAME_MAX} caracteres.`,
    )
  }
  if (!NAME_PATTERN.test(value)) {
    throw new HttpError(400, 'El nombre del candidato contiene caracteres no permitidos.')
  }
  return value
}

export function validateJobFamilyName(raw) {
  const value = normalizeText(raw)
  if (!value) throw new HttpError(400, 'La familia de cargo es obligatoria.')
  if (value.length < 2 || value.length > JOB_FAMILY_MAX) {
    throw new HttpError(400, 'La familia de cargo no es válida.')
  }
  if (CONTROL_CHARS_PATTERN.test(value)) {
    throw new HttpError(400, 'La familia de cargo contiene caracteres no permitidos.')
  }
  return value
}

export function validateJobTitle(raw) {
  const value = normalizeText(raw)
  if (!value) throw new HttpError(400, 'El nombre del cargo es obligatorio.')
  if (value.length < JOB_TITLE_MIN || value.length > JOB_TITLE_MAX) {
    throw new HttpError(
      400,
      `El nombre del cargo debe tener entre ${JOB_TITLE_MIN} y ${JOB_TITLE_MAX} caracteres.`,
    )
  }
  if (!JOB_TITLE_PATTERN.test(value)) {
    throw new HttpError(400, 'El nombre del cargo contiene caracteres no permitidos.')
  }
  return value
}

export function validateOfferPayload(body) {
  const cargo = validateJobTitle(body.cargo)
  const familia_cargo = validateJobFamilyName(body.familiaCargo)

  const ubicacion = normalizeText(body.ubicacion)
  if (!ubicacion || ubicacion.length < 2 || ubicacion.length > 120 || CONTROL_CHARS_PATTERN.test(ubicacion)) {
    throw new HttpError(400, 'La ubicación de la oferta es obligatoria y debe tener entre 2 y 120 caracteres.')
  }

  const modalidad = normalizeText(body.modalidad)
  if (!ALLOWED_MODALITIES.includes(modalidad)) {
    throw new HttpError(400, 'La modalidad de trabajo no es válida.')
  }

  const fecha_publicacion = normalizeText(body.fechaPublicacion)
  if (!DATE_PATTERN.test(fecha_publicacion)) {
    throw new HttpError(400, 'La fecha de publicación debe tener formato YYYY-MM-DD.')
  }

  const fecha_cierre_raw = normalizeText(body.fechaCierre)
  if (fecha_cierre_raw && !DATE_PATTERN.test(fecha_cierre_raw)) {
    throw new HttpError(400, 'La fecha de cierre debe tener formato YYYY-MM-DD.')
  }
  if (fecha_cierre_raw && fecha_cierre_raw < fecha_publicacion) {
    throw new HttpError(400, 'La fecha de cierre no puede ser anterior a la fecha de publicación.')
  }

  const vacantes = Number(body.vacantes ?? 1)
  if (!Number.isInteger(vacantes) || vacantes < 1 || vacantes > 500) {
    throw new HttpError(400, 'El número de vacantes debe ser un entero entre 1 y 500.')
  }

  const requisitos = normalizeMultilineText(body.requisitos)
  if (!requisitos || requisitos.length < 10 || requisitos.length > 5000 || CONTROL_CHARS_PATTERN.test(requisitos)) {
    throw new HttpError(400, 'Los requisitos son obligatorios (entre 10 y 5000 caracteres).')
  }

  const funciones = normalizeMultilineText(body.funciones)
  if (!funciones || funciones.length < 10 || funciones.length > 5000 || CONTROL_CHARS_PATTERN.test(funciones)) {
    throw new HttpError(400, 'Las funciones principales son obligatorias (entre 10 y 5000 caracteres).')
  }

  const beneficios = normalizeMultilineText(body.beneficios)
  if (beneficios.length > 4000 || CONTROL_CHARS_PATTERN.test(beneficios)) {
    throw new HttpError(400, 'Los beneficios superan el límite permitido o contienen caracteres inválidos.')
  }

  const rango_salarial = normalizeText(body.rangoSalarial)
  if (rango_salarial.length > 120 || CONTROL_CHARS_PATTERN.test(rango_salarial)) {
    throw new HttpError(400, 'El rango salarial no es válido.')
  }

  const estado = body.estado ? normalizeText(body.estado) : 'Borrador'
  if (!ALLOWED_OFFER_STATUSES.includes(estado)) {
    throw new HttpError(400, 'El estado de la oferta no es válido.')
  }

  const motivo_cierre = normalizeText(body.motivoCierre)
  if (estado === 'Cerrada' && (!motivo_cierre || motivo_cierre.length < 3 || motivo_cierre.length > 300)) {
    throw new HttpError(400, 'Debes indicar un motivo de cierre de entre 3 y 300 caracteres.')
  }

  return {
    cargo,
    familia_cargo,
    ubicacion,
    modalidad,
    fecha_publicacion,
    fecha_cierre: fecha_cierre_raw || null,
    vacantes,
    requisitos,
    funciones,
    beneficios: beneficios || null,
    rango_salarial: rango_salarial || null,
    estado,
    motivo_cierre: estado === 'Cerrada' ? motivo_cierre : null,
  }
}

export function validateOfferStatusChange(body) {
  const estado = normalizeText(body?.estado)
  if (!ALLOWED_OFFER_STATUSES.includes(estado)) {
    throw new HttpError(400, 'El estado solicitado para la oferta no es válido.')
  }

  const motivo_cierre = normalizeText(body?.motivoCierre)
  if (estado === 'Cerrada' && (!motivo_cierre || motivo_cierre.length < 3 || motivo_cierre.length > 300)) {
    throw new HttpError(400, 'Para cerrar una oferta debes registrar un motivo (entre 3 y 300 caracteres).')
  }

  return {
    estado,
    motivo_cierre: estado === 'Cerrada' ? motivo_cierre : null,
  }
}

export function validateRubroPayload(body) {
  const nombre = validateJobFamilyName(body?.nombre)
  const descripcion = normalizeMultilineText(body?.descripcion)
  if (descripcion.length > 1000 || CONTROL_CHARS_PATTERN.test(descripcion)) {
    throw new HttpError(400, 'La descripción del rubro no puede superar los 1000 caracteres.')
  }
  const activa = body?.activa === undefined ? true : Boolean(body.activa)

  return {
    nombre,
    descripcion: descripcion || null,
    activa,
  }
}

export function validateCatalogCargoPayload(body) {
  const nombre = validateJobTitle(body?.nombre)
  const familia_cargo = validateJobFamilyName(body?.familiaCargo)
  const descripcion_resumen = normalizeMultilineText(body?.descripcionResumen)
  if (descripcion_resumen.length > 2000 || CONTROL_CHARS_PATTERN.test(descripcion_resumen)) {
    throw new HttpError(400, 'La descripción del cargo no puede superar los 2000 caracteres.')
  }
  const activo = body?.activo === undefined ? true : Boolean(body.activo)

  return {
    nombre,
    familia_cargo,
    descripcion_resumen: descripcion_resumen || null,
    activo,
  }
}

export function validateSolicitudStatusTransition(body) {
  const estado = normalizeText(body?.estado)
  if (!ALLOWED_SOLICITUD_STATUSES.includes(estado)) {
    throw new HttpError(
      400,
      'El estado indicado debe ser Pendiente, En evaluación, Completada o Descartada.',
    )
  }

  const comentario = normalizeMultilineText(body?.comentario)
  if (comentario.length > 600 || CONTROL_CHARS_PATTERN.test(comentario)) {
    throw new HttpError(400, 'El comentario de avance no puede superar los 600 caracteres.')
  }
  if (estado === 'Descartada' && comentario.length < 3) {
    throw new HttpError(
      400,
      'Para marcar una postulación como Descartada debes registrar un motivo breve.',
    )
  }

  return {
    estado,
    comentario: comentario || null,
  }
}

export function validateFolderTrackingCode(raw) {
  const code = normalizeText(raw).toUpperCase()
  if (!FOLDER_CODE_PATTERN.test(code)) {
    throw new HttpError(
      400,
      'Ingresa un código de seguimiento válido con formato AQ-AAAA-XXXXXXXX.',
    )
  }
  return code
}
