import { HttpError } from './errors.js'

// Estas reglas replican las del formulario (src/pages/formulario/constants.js).
// El frontend ayuda al usuario; el backend es quien realmente las hace cumplir.
export const CANDIDATE_NAME_MIN_LENGTH = 5
export const CANDIDATE_NAME_MAX_LENGTH = 80
export const JOB_TITLE_MIN_LENGTH = 3
export const JOB_TITLE_MAX_LENGTH = 80

const NAME_PATTERN =
  /^[\p{L}][\p{L}\p{M}]*\.?(?:[ '\u2019-][\p{L}][\p{L}\p{M}]*\.?)*$/u
const JOB_TITLE_ALLOWED_CHARS = /^[\p{L}\p{M}\p{N} .,'\u2019()/&+-]+$/u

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
