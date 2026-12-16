/**
 * Devuelve el usuario de la sesión actual o null si no hay sesión válida.
 */
export async function getSession({ signal } = {}) {
  const response = await fetch('/api/auth/me', { signal })
  if (response.status === 401 || response.status === 403) return null
  if (!response.ok) throw new Error('No fue posible verificar la sesión.')
  return response.json()
}

async function postCredentials(url, credentials) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(credentials),
  })

  let payload = null
  try {
    payload = await response.json()
  } catch {
    // Respuesta sin cuerpo JSON.
  }

  if (!response.ok) {
    throw new Error(payload?.error || 'No fue posible iniciar sesión.')
  }
  return payload
}

export function login(email, password) {
  return postCredentials('/api/auth/login', { email, password })
}

/** Indica si el acceso simulado está activo y qué ID de prueba existen. */
export async function getDemoAccess({ signal } = {}) {
  const response = await fetch('/api/auth/demo', { signal })
  if (!response.ok) return { enabled: false, users: [] }
  return response.json()
}

export function loginDemo(id) {
  return postCredentials('/api/auth/demo', { id })
}

export async function logout() {
  await fetch('/api/auth/logout', { method: 'POST' })
}
