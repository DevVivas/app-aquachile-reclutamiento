import { HttpError } from './errors.js'

/**
 * Único lugar donde se define qué puede hacer cada rol.
 * La interfaz recibe estos permisos al iniciar sesión, así que no hay que repetirlos en el frontend.
 *
 * `alcance` limita qué solicitudes ve el rol:
 *   todas     → todas las solicitudes
 *   asignadas → solo aquellas en las que es responsable
 *   area      → solo las de su familia de cargo
 */
const ROLES = {
  admin: {
    alcance: 'todas',
    permisos: [
      'solicitudes:ver',
      'solicitudes:crear',
      'solicitudes:gestionar',
      'cv:ver',
      'plantillas:ver',
      'equipo:ver',
      'reportes:ver',
      'usuarios:gestionar',
    ],
  },
  analista: {
    alcance: 'todas',
    permisos: [
      'solicitudes:ver',
      'solicitudes:crear',
      'solicitudes:gestionar',
      'cv:ver',
      'plantillas:ver',
      'equipo:ver',
      'reportes:ver',
    ],
  },
  evaluador: {
    alcance: 'asignadas',
    permisos: ['solicitudes:ver', 'cv:ver', 'plantillas:ver'],
  },
  jefatura: {
    alcance: 'area',
    permisos: ['solicitudes:ver', 'reportes:ver'],
  },
}

// Un rol desconocido no tiene ningún permiso.
export function getPermissions(rol) {
  return Object.hasOwn(ROLES, rol) ? ROLES[rol].permisos : []
}

/** Middleware: usar después de requireAuth. */
export function requirePermission(permission) {
  return (request, _response, next) => {
    if (!getPermissions(request.user?.rol).includes(permission)) {
      return next(new HttpError(403, 'Tu rol no tiene permiso para realizar esta acción.'))
    }
    return next()
  }
}

/**
 * Filtro de solicitudes según el usuario: {} = todas.
 * Si falta el dato necesario para filtrar, se niega el acceso en vez de mostrar todo.
 */
export function getRequestScope(user) {
  const alcance = Object.hasOwn(ROLES, user.rol) ? ROLES[user.rol].alcance : null

  if (alcance === 'todas') return {}
  if (alcance === 'asignadas') return { ownerId: user.id }
  if (alcance === 'area' && user.area) return { jobFamily: user.area }
  throw new HttpError(403, 'Tu usuario no tiene un área asignada. Pídele a un administrador que la configure.')
}
