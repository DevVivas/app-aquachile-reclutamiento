const NETWORK_ERROR_MESSAGE =
  'No se pudo conectar con el servidor. Revisa tu conexión e intenta nuevamente.'

async function parseJsonSafe(response) {
  try {
    return await response.json()
  } catch {
    return null
  }
}

export async function getTeamAndNotifications({ signal } = {}) {
  let response
  try {
    response = await fetch('/api/admin/equipo', { signal })
  } catch (error) {
    if (error?.name === 'AbortError') throw error
    throw new Error(NETWORK_ERROR_MESSAGE, { cause: error })
  }

  const payload = await parseJsonSafe(response)
  if (!response.ok) {
    throw new Error(payload?.error || 'No fue posible cargar el equipo y los permisos.')
  }
  return payload
}

export async function updateTeamMemberRole(memberId, data) {
  let response
  try {
    response = await fetch(`/api/admin/equipo/${encodeURIComponent(memberId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
  } catch {
    throw new Error(NETWORK_ERROR_MESSAGE)
  }

  const payload = await parseJsonSafe(response)
  if (!response.ok) {
    throw new Error(payload?.error || 'No fue posible actualizar el rol del colaborador.')
  }
  return payload
}

export async function assignSolicitudOwner(solicitudId, responsableId) {
  let response
  try {
    response = await fetch(`/api/solicitudes/${encodeURIComponent(solicitudId)}/asignar`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ responsableId }),
    })
  } catch {
    throw new Error(NETWORK_ERROR_MESSAGE)
  }

  const payload = await parseJsonSafe(response)
  if (!response.ok) {
    throw new Error(payload?.error || 'No fue posible asignar el responsable de la solicitud.')
  }
  return payload
}
