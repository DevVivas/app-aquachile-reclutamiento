const NETWORK_ERROR_MESSAGE =
  'No se pudo conectar con el servidor. Revisa tu conexión e intenta nuevamente.'

async function requestJson(url, options = {}) {
  let response
  try {
    response = await fetch(url, {
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers ?? {}),
      },
      ...options,
    })
  } catch (error) {
    if (error?.name === 'AbortError') throw error
    throw new Error(NETWORK_ERROR_MESSAGE, { cause: error })
  }

  if (response.status === 401) {
    throw new Error('Tu sesión expiró. Vuelve a iniciar sesión.')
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
    throw new Error(payload?.error || 'No fue posible procesar la solicitud de ofertas.')
  }

  return payload
}

// Público
export function getPublicOffers(filters = {}, { signal } = {}) {
  const params = new URLSearchParams()
  if (filters.q?.trim()) params.set('q', filters.q.trim())
  if (filters.familia?.trim()) params.set('familia', filters.familia.trim())
  if (filters.ubicacion?.trim()) params.set('ubicacion', filters.ubicacion.trim())
  if (filters.modalidad?.trim()) params.set('modalidad', filters.modalidad.trim())

  const query = params.toString()
  return requestJson(`/api/ofertas${query ? `?${query}` : ''}`, { signal })
}

export function getPublicOfferById(id, { signal } = {}) {
  return requestJson(`/api/ofertas/${encodeURIComponent(id)}`, { signal })
}

// Interno (requiere sesión)
export function getAdminOffers({ signal } = {}) {
  return requestJson('/api/admin/ofertas', { signal })
}

export function createOffer(offerData) {
  return requestJson('/api/admin/ofertas', {
    method: 'POST',
    body: JSON.stringify(offerData),
  })
}

export function updateOffer(id, offerData) {
  return requestJson(`/api/admin/ofertas/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(offerData),
  })
}

export function changeOfferStatus(id, { estado, motivoCierre }) {
  return requestJson(`/api/admin/ofertas/${encodeURIComponent(id)}/estado`, {
    method: 'PATCH',
    body: JSON.stringify({ estado, motivoCierre }),
  })
}
