const NETWORK_ERROR_MESSAGE =
  'No se pudo conectar con el servidor. Revisa tu conexión e intenta nuevamente.'

export async function getExecutiveReport(filters = {}, { signal } = {}) {
  const params = new URLSearchParams()
  if (filters.familia) params.set('familia', filters.familia)
  if (filters.estado) params.set('estado', filters.estado)
  if (filters.desde) params.set('desde', filters.desde)
  if (filters.hasta) params.set('hasta', filters.hasta)

  const query = params.toString()
  const url = query ? `/api/admin/reportes/resumen?${query}` : '/api/admin/reportes/resumen'

  let response
  try {
    response = await fetch(url, { signal })
  } catch (error) {
    if (error?.name === 'AbortError') throw error
    throw new Error(NETWORK_ERROR_MESSAGE, { cause: error })
  }

  if (response.status === 401) {
    throw new Error('Tu sesión expiró. Vuelve a iniciar sesión.')
  }
  if (response.status === 403) {
    throw new Error('No tienes permisos para consultar reportes ejecutivos.')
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
    throw new Error(payload?.error || 'No fue posible cargar el resumen ejecutivo.')
  }

  return payload
}
