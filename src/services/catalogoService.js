const NETWORK_ERROR_MESSAGE =
  'No se pudo conectar con el servidor. Revisa tu conexión e intenta nuevamente.'

async function parseJsonResponse(response) {
  if (response.status === 401) {
    throw new Error('Tu sesión expiró. Vuelve a iniciar sesión.')
  }
  if (response.status === 403) {
    throw new Error('No tienes permisos para administrar cargos y rubros.')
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
    throw new Error(payload?.error || 'No fue posible procesar la operación en el catálogo.')
  }

  return payload
}

export async function getPublicCatalog({ signal } = {}) {
  let response
  try {
    response = await fetch('/api/catalogo/publico', { signal })
  } catch (error) {
    if (error?.name === 'AbortError') throw error
    throw new Error(NETWORK_ERROR_MESSAGE, { cause: error })
  }
  return parseJsonResponse(response)
}

export async function getAdminRubros({ signal } = {}) {
  let response
  try {
    response = await fetch('/api/admin/rubros', { signal })
  } catch (error) {
    if (error?.name === 'AbortError') throw error
    throw new Error(NETWORK_ERROR_MESSAGE, { cause: error })
  }
  return parseJsonResponse(response)
}

export async function createRubro(payload) {
  let response
  try {
    response = await fetch('/api/admin/rubros', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
  } catch {
    throw new Error(NETWORK_ERROR_MESSAGE)
  }
  return parseJsonResponse(response)
}

export async function updateRubro(nombreActual, payload) {
  let response
  try {
    response = await fetch(`/api/admin/rubros/${encodeURIComponent(nombreActual)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
  } catch {
    throw new Error(NETWORK_ERROR_MESSAGE)
  }
  return parseJsonResponse(response)
}

export async function getAdminCatalogCargos({ signal } = {}) {
  let response
  try {
    response = await fetch('/api/admin/catalogo-cargos', { signal })
  } catch (error) {
    if (error?.name === 'AbortError') throw error
    throw new Error(NETWORK_ERROR_MESSAGE, { cause: error })
  }
  return parseJsonResponse(response)
}

export async function createCatalogCargo(payload) {
  let response
  try {
    response = await fetch('/api/admin/catalogo-cargos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
  } catch {
    throw new Error(NETWORK_ERROR_MESSAGE)
  }
  return parseJsonResponse(response)
}

export async function updateCatalogCargo(cargoId, payload) {
  let response
  try {
    response = await fetch(`/api/admin/catalogo-cargos/${encodeURIComponent(cargoId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
  } catch {
    throw new Error(NETWORK_ERROR_MESSAGE)
  }
  return parseJsonResponse(response)
}

export async function uploadCatalogCargoDoc(cargoId, { tipoDocumento, archivo }) {
  const formData = new FormData()
  formData.append('tipoDocumento', tipoDocumento)
  formData.append('archivo', archivo)

  let response
  try {
    response = await fetch(
      `/api/admin/catalogo-cargos/${encodeURIComponent(cargoId)}/documentos`,
      {
        method: 'POST',
        body: formData,
      },
    )
  } catch {
    throw new Error(NETWORK_ERROR_MESSAGE)
  }
  return parseJsonResponse(response)
}

export async function getCatalogCargoDocSignedUrl(cargoId, tipoDocumento) {
  let response
  try {
    response = await fetch(
      `/api/admin/catalogo-cargos/${encodeURIComponent(cargoId)}/documentos/${encodeURIComponent(tipoDocumento)}/descarga`,
    )
  } catch {
    throw new Error(NETWORK_ERROR_MESSAGE)
  }
  return parseJsonResponse(response)
}
