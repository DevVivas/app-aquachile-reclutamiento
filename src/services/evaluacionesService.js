const INICIAR_EVALUACION_URL = '/api/evaluaciones/iniciar'

const NETWORK_ERROR_MESSAGE =
  'No se pudo conectar con el servidor. Revisa tu conexión e intenta nuevamente.'
const DEFAULT_ERROR_MESSAGE =
  'No se pudo procesar la solicitud. Intenta nuevamente.'

/**
 * Envía la solicitud de evaluación (datos del candidato + CV + oferta opcional) al backend.
 * Devuelve { id, folderCode, folderName } al crear la carpeta privada.
 */
export async function iniciarEvaluacion({ candidateName, jobFamily, jobTitle, cvFile, ofertaId }) {
  const payload = new FormData()
  payload.append('candidateName', candidateName.trim())
  payload.append('jobFamily', jobFamily)
  payload.append('jobTitle', jobTitle.trim())
  if (ofertaId) {
    payload.append('ofertaId', ofertaId)
  }
  payload.append('cv', cvFile)

  let response
  try {
    response = await fetch(INICIAR_EVALUACION_URL, {
      method: 'POST',
      body: payload,
    })
  } catch {
    throw new Error(NETWORK_ERROR_MESSAGE)
  }

  let data = null
  try {
    data = await response.json()
  } catch {
    // Respuesta no JSON
  }

  if (!response.ok) {
    const message =
      typeof data?.error === 'string' && data.error ? data.error : DEFAULT_ERROR_MESSAGE
    throw new Error(message)
  }

  return data
}
