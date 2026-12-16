const SESSION_EXPIRED_EVENT = 'aquachile:session-expired'

/**
 * Avisa cuando la API responde 401 (sesión vencida). Devuelve la función para dejar de escuchar.
 */
export function onSessionExpired(listener) {
  window.addEventListener(SESSION_EXPIRED_EVENT, listener)
  return () => window.removeEventListener(SESSION_EXPIRED_EVENT, listener)
}

async function getJson(url, signal) {
  const response = await fetch(url, { signal })
  if (response.status === 401) {
    window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT))
    throw new Error('Tu sesión expiró. Vuelve a iniciar sesión.')
  }
  let payload
  try {
    payload = await response.json()
  } catch {
    throw new Error('El servidor devolvió una respuesta no válida.')
  }

  if (!response.ok) {
    throw new Error(payload?.error || 'No fue posible cargar la información.')
  }

  return payload
}

export function getRequests({ signal } = {}) {
  return getJson('/api/solicitudes', signal)
}

export function getCandidates({ signal } = {}) {
  return getJson('/api/candidatos', signal)
}
