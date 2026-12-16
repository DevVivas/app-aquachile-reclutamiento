import { HttpError } from './errors.js'

// Estas reglas replican las del formulario (src/pages/formulario/constants.js).
// El frontend ayuda al usuario; el backend es quien realmente las hace cumplir.
export const CANDIDATE_NAME_MIN_LENGTH = 5
export const CANDIDATE_NAME_MAX_LENGTH = 80
export const JOB_TITLE_MIN_LENGTH = 3
export const JOB_TITLE_MAX_LENGTH = 80

export const OFFER_MODALITIES = ['Presencial', 'Híbrida', 'Remota', 'Turnos / Faena']
export const OFFER_STATUSES = [
  'Borrador',
  'Publicada',
  'Despublicada',
  'Cerrada por cupos',
  'Cerrada administrativamente',
]

const NAME_PATTERN =
  /^[\p{L}][\p{L}\p{M}]*\.?(?:[ '\u2019-][\p{L}][\p{L}\p{M}]*\.?)*$/u
const JOB_TITLE_ALLOWED_CHARS = /^[\p{L}\p{M}\p{N} .,'\u2019()/&+-]+$/u
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

function readText(value, label) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new HttpError(400, `El campo ${label} es obligatorio.`)
  }
  return value.trim()
}

export function validateCandidateName(value) {
  const name = readText(value, 'nombre')

  if (name.length < CANDIDATE_NAME_MIN_LENGTH) {
    throw new HttpError(400, `El nombre debe tener al menos ${CANDIDATE_NAME_MIN_LENGTH} caracteres.`)
  }
  if (name.length > CANDIDATE_NAME_MAX_LENGTH) {
    throw new HttpError(400, `El nombre no puede superar ${CANDIDATE_NAME_MAX_LENGTH} caracteres.`)
  }
  if (/\s{2,}/.test(name)) {
    throw new HttpError(400, 'El nombre no puede tener espacios dobles.')
  }
  if (!NAME_PATTERN.test(name)) {
    throw new HttpError(400, 'El nombre solo puede incluir letras, espacios, guiones o apóstrofes.')
  }
  return name
}

export function validateJobTitle(value) {
  const title = readText(value, 'cargo')

  if (title.length < JOB_TITLE_MIN_LENGTH) {
    throw new HttpError(400, `El cargo debe tener al menos ${JOB_TITLE_MIN_LENGTH} caracteres.`)
  }
  if (title.length > JOB_TITLE_MAX_LENGTH) {
    throw new HttpError(400, `El cargo no puede superar ${JOB_TITLE_MAX_LENGTH} caracteres.`)
  }
  if (!/^\p{L}/u.test(title)) {
    throw new HttpError(400, 'El cargo debe comenzar con una letra.')
  }
  if (/\s{2,}/.test(title)) {
    throw new HttpError(400, 'El cargo no puede tener espacios dobles.')
  }
  if (!JOB_TITLE_ALLOWED_CHARS.test(title)) {
    throw new HttpError(
      400,
      "El cargo solo puede incluir letras, números, espacios y los signos . , ' ( ) / & + -",
    )
  }
  return title
}

export function validateJobFamilyName(value) {
  const family = readText(value, 'familia de cargo')
  if (family.length > 120) {
    throw new HttpError(400, 'La familia de cargo no es válida.')
  }
  return family
}

function readBoundedText(value, label, min, max) {
  const text = readText(value, label)
  if (text.length < min) {
    throw new HttpError(400, `El campo ${label} debe tener al menos ${min} caracteres.`)
  }
  if (text.length > max) {
    throw new HttpError(400, `El campo ${label} no puede superar ${max} caracteres.`)
  }
  return text
}

function validateIsoDate(value, label) {
  const raw = readText(value, label)
  if (!ISO_DATE_PATTERN.test(raw) || Number.isNaN(Date.parse(`${raw}T00:00:00Z`))) {
    throw new HttpError(400, `La fecha en ${label} no tiene un formato válido (AAAA-MM-DD).`)
  }
  return raw
}

export function validateOfferPayload(body) {
  const cargo = validateJobTitle(body.cargo)
  const familiaCargo = validateJobFamilyName(body.familiaCargo)
  const ubicacion = readBoundedText(body.ubicacion, 'ubicación', 2, 120)
  const modalidad = readText(body.modalidad, 'modalidad')

  if (!OFFER_MODALITIES.includes(modalidad)) {
    throw new HttpError(400, 'La modalidad seleccionada no es válida.')
  }

  const fechaPublicacion = validateIsoDate(body.fechaPublicacion, 'fecha de publicación')
  const fechaCierre = validateIsoDate(body.fechaCierre, 'fecha de cierre')

  if (fechaCierre < fechaPublicacion) {
    throw new HttpError(400, 'La fecha de cierre no puede ser anterior a la fecha de publicación.')
  }

  const vacantesNum = Number(body.vacantes)
  if (!Number.isInteger(vacantesNum) || vacantesNum < 1 || vacantesNum > 99) {
    throw new HttpError(400, 'Las vacantes deben ser un número entero entre 1 y 99.')
  }

  const requisitos = readBoundedText(body.requisitos, 'requisitos', 10, 3000)
  const funciones = readBoundedText(body.funciones, 'funciones', 10, 3000)
  const beneficios = readBoundedText(body.beneficios, 'beneficios', 5, 2000)
  const rangoSalarial = readBoundedText(body.rangoSalarial, 'rango salarial', 3, 120)

  const estado = body.estado ? readText(body.estado, 'estado') : 'Borrador'
  if (!OFFER_STATUSES.includes(estado)) {
    throw new HttpError(400, 'El estado de la oferta no es válido.')
  }

  let motivoCierre = null
  if (estado === 'Cerrada por cupos' || estado === 'Cerrada administrativamente') {
    motivoCierre = readBoundedText(body.motivoCierre, 'motivo de cierre', 5, 300)
  } else if (typeof body.motivoCierre === 'string' && body.motivoCierre.trim()) {
    motivoCierre = body.motivoCierre.trim().slice(0, 300)
  }

  return {
    cargo,
    familia_cargo: familiaCargo,
    ubicacion,
    modalidad,
    fecha_publicacion: fechaPublicacion,
    fecha_cierre: fechaCierre,
    vacantes: vacantesNum,
    requisitos,
    funciones,
    beneficios,
    rango_salarial: rangoSalarial,
    estado,
    motivo_cierre: motivoCierre,
  }
}

export function validateOfferStatusChange(body) {
  const estado = readText(body?.estado, 'estado')
  if (!OFFER_STATUSES.includes(estado)) {
    throw new HttpError(400, 'El estado de la oferta no es válido.')
  }

  let motivoCierre = null
  if (estado === 'Cerrada por cupos' || estado === 'Cerrada administrativamente') {
    motivoCierre = readBoundedText(body?.motivoCierre, 'motivo de cierre', 5, 300)
  }

  return { estado, motivo_cierre: motivoCierre }
}
