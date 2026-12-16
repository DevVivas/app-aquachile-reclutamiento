export const INITIAL_FORM_STATE = {
  candidateName: '',
  jobFamily: '',
  jobTitle: '',
  cvFile: null,
}

export const CANDIDATE_NAME_MIN_LENGTH = 5
export const CANDIDATE_NAME_MAX_LENGTH = 80
export const JOB_TITLE_MIN_LENGTH = 3
export const JOB_TITLE_MAX_LENGTH = 80

export const MAX_CV_BYTES = 10 * 1024 * 1024
export const ACCEPTED_CV_EXTENSIONS = ['.pdf', '.doc', '.docx']

export const INPUT_CLASSNAME =
  'form-input'

// Letras (con tildes), separadas por un solo espacio, guion o apóstrofe.
// Acepta abreviaturas con punto final, como "Ma." o "Jr.".
const NAME_PATTERN =
  /^[\p{L}][\p{L}\p{M}]*\.?(?:[ '\u2019-][\p{L}][\p{L}\p{M}]*\.?)*$/u

// Caracteres permitidos en un cargo: letras, números, espacios y . , ' ’ ( ) / & + -
const JOB_TITLE_ALLOWED_CHARS = /^[\p{L}\p{M}\p{N} .,'\u2019()/&+-]+$/u

export function validateCandidateName(value) {
  const name = value.trim()

  if (name.length < CANDIDATE_NAME_MIN_LENGTH) {
    return `El nombre debe tener al menos ${CANDIDATE_NAME_MIN_LENGTH} caracteres.`
  }

  if (name.length > CANDIDATE_NAME_MAX_LENGTH) {
    return `El nombre no puede superar ${CANDIDATE_NAME_MAX_LENGTH} caracteres.`
  }

  if (/\s{2,}/.test(name)) {
    return 'El nombre no puede tener espacios dobles.'
  }

  if (!NAME_PATTERN.test(name)) {
    return 'El nombre: usa solo letras, espacios, guiones o apóstrofes.'
  }

  return ''
}

export function validateJobTitle(value) {
  const title = value.trim()

  if (title.length < JOB_TITLE_MIN_LENGTH) {
    return `El cargo debe tener al menos ${JOB_TITLE_MIN_LENGTH} caracteres.`
  }

  if (title.length > JOB_TITLE_MAX_LENGTH) {
    return `El cargo no puede superar ${JOB_TITLE_MAX_LENGTH} caracteres.`
  }

  if (!/^\p{L}/u.test(title)) {
    return 'El cargo debe comenzar con una letra.'
  }

  if (/\s{2,}/.test(title)) {
    return 'El cargo no puede tener espacios dobles.'
  }

  if (!JOB_TITLE_ALLOWED_CHARS.test(title)) {
    return 'El cargo solo puede incluir letras, números, espacios y los signos . , \' ( ) / & + -'
  }

  return ''
}

export function validateJobFamily(value) {
  return value ? '' : 'Selecciona la familia del cargo.'
}

export function validateCvFile(file) {
  if (!file) {
    return 'Adjunta el CV del candidato.'
  }

  const dotIndex = file.name.lastIndexOf('.')
  const extension = dotIndex === -1 ? '' : file.name.slice(dotIndex).toLowerCase()
  if (!ACCEPTED_CV_EXTENSIONS.includes(extension)) {
    return 'El CV debe ser un archivo PDF, DOC o DOCX.'
  }

  if (file.size === 0) {
    return 'El archivo del CV está vacío.'
  }

  if (file.size > MAX_CV_BYTES) {
    return 'El CV no puede superar los 10 MB.'
  }

  return ''
}

export function capitalizeName(value) {
  return value.replace(/(^|[\s'\u2019-])(\p{L})/gu, (_, separator, letter) =>
    separator + letter.toLocaleUpperCase('es-CL'),
  )
}

export function capitalizeJobTitle(value) {
  return value.replace(/^\p{L}/u, (letter) => letter.toLocaleUpperCase('es-CL'))
}
