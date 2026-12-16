import { HttpError } from './errors.js'

export const ROLES = {
  ADMIN: 'admin',
  ANALISTA: 'analista',
  EVALUADOR: 'evaluador',
  JEFATURA: 'jefatura',
}

export const ALL_INTERNAL_ROLES = [
  ROLES.ADMIN,
  ROLES.ANALISTA,
  ROLES.EVALUADOR,
  ROLES.JEFATURA,
]

export function normalizeRole(rawRole) {
  const value = String(rawRole ?? '')
    .trim()
    .toLowerCase()
  return ALL_INTERNAL_ROLES.includes(value) ? value : ROLES.ANALISTA
}

export function requireRole(...allowedRoles) {
  const normalizedAllowed = allowedRoles.map((r) => normalizeRole(r))
  return (request, _response, next) => {
    if (!request.user) {
      return next(new HttpError(401, 'Debes iniciar sesión para acceder a este recurso.'))
    }

    // Sin normalizar: un rol desconocido no debe recibir los permisos de analista.
    const userRole = request.user.rol
    if (!normalizedAllowed.includes(userRole)) {
      return next(
        new HttpError(
          403,
          `Tu perfil (${userRole}) no cuenta con permisos para realizar esta acción.`,
        ),
      )
    }
    return next()
  }
}
