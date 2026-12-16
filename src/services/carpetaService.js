const NETWORK_ERROR_MESSAGE =
  'No se pudo conectar con el servidor. Revisa tu conexión e intenta nuevamente.'

async function parseJsonResponse(response) {
  if (response.status === 401) {
    throw new Error('Tu sesión expiró. Vuelve a iniciar sesión.')
  }
  if (response.status === 403) {
    throw new Error('No tienes permisos para acceder a esta carpeta.')
  }

  let payload = null
  try {
    payload = await response.json()
  } catch {
    if (!response.ok) {
      throw new Error('El servidor devolvió una respuesta no válida.')
    }
  }

  if (!response.ok) {
    throw new Error(payload?.error || 'No fue posible completar la operación en la carpeta.')
  }

  return payload
}

export async function getSolicitudCarpeta(solicitudId, { signal } = {}) {
  let response
  try {
    response = await fetch(`/api/solicitudes/${encodeURIComponent(solicitudId)}/carpeta`, {
      signal,
    })
  } catch (error) {
    if (error?.name === 'AbortError') throw error
    throw new Error(NETWORK_ERROR_MESSAGE, { cause: error })
  }
  return parseJsonResponse(response)
}

export async function updateSolicitudEstado(solicitudId, { estado, comentario }) {
  let response
  try {
    response = await fetch(`/api/solicitudes/${encodeURIComponent(solicitudId)}/estado`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ estado, comentario }),
    })
  } catch {
    throw new Error(NETWORK_ERROR_MESSAGE)
  }
  return parseJsonResponse(response)
}

export async function getPublicPostulacionTracking(codigo, { signal } = {}) {
  let response
  try {
    response = await fetch(
      `/api/postulaciones/seguimiento/${encodeURIComponent(codigo.trim().toUpperCase())}`,
      { signal },
    )
  } catch (error) {
    if (error?.name === 'AbortError') throw error
    throw new Error(NETWORK_ERROR_MESSAGE, { cause: error })
  }

  let payload = null
  try {
    payload = await response.json()
  } catch {
    if (!response.ok) {
      throw new Error('El servidor devolvió una respuesta no válida.')
    }
  }

  if (!response.ok) {
    throw new Error(payload?.error || 'No fue posible consultar el seguimiento.')
  }

  return payload
}

export async function uploadDocumentoCarpeta(
  solicitudId,
  { tipo, archivo, autorizacionTranscripcion },
) {
  const formData = new FormData()
  formData.append('tipo', tipo)
  formData.append('archivo', archivo)
  formData.append('autorizacionTranscripcion', String(Boolean(autorizacionTranscripcion)))

  let response
  try {
    response = await fetch(`/api/solicitudes/${encodeURIComponent(solicitudId)}/documentos`, {
      method: 'POST',
      body: formData,
    })
  } catch {
    throw new Error(NETWORK_ERROR_MESSAGE)
  }
  return parseJsonResponse(response)
}

export async function getDocumentoCarpetaSignedUrl(solicitudId, docId) {
  let response
  try {
    response = await fetch(
      `/api/solicitudes/${encodeURIComponent(solicitudId)}/documentos/${encodeURIComponent(docId)}/descarga`,
    )
  } catch {
    throw new Error(NETWORK_ERROR_MESSAGE)
  }
  return parseJsonResponse(response)
}
