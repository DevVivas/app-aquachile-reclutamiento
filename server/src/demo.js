import { Router } from 'express'
import { HttpError } from './errors.js'

// Acceso simulado (DEMO_ACCESS=true): usuarios y datos FICTICIOS, sin conexión a Supabase.
// No agregues personas reales aquí: cualquiera con un ID de prueba puede ver estos datos.

const EVALUATOR_ID = '00000000-0000-4000-8000-000000000003'

const USERS = [
  { code: 'ADM-001', id: '00000000-0000-4000-8000-000000000001', nombre: 'Andrea Admin', rol: 'admin' },
  { code: 'ANA-001', id: '00000000-0000-4000-8000-000000000002', nombre: 'Ana Analista', rol: 'analista' },
  { code: 'EVA-001', id: EVALUATOR_ID, nombre: 'Elías Evaluador', rol: 'evaluador' },
  {
    code: 'JEF-001',
    id: '00000000-0000-4000-8000-000000000004',
    nombre: 'Julia Jefatura',
    rol: 'jefatura',
    area: 'Operaciones y Logística',
  },
]

const requestId = (number) => `00000000-0000-4000-8000-0000000001${String(number).padStart(2, '0')}`

// [candidato, cargo, familia de cargo, ¿asignada al evaluador?, días desde la solicitud, estado]
const REQUESTS = [
  ['Candidata Uno', 'Jefa de Planta', 'Operaciones y Logística', true, 1, 'En evaluación'],
  ['Candidato Dos', 'Operario de Proceso', 'Operaciones y Logística', false, 2, 'Pendiente'],
  ['Candidata Tres', 'Contadora', 'Administración y Finanzas', true, 3, 'Pendiente'],
  ['Candidato Cuatro', 'Ejecutivo de Ventas', 'Comercial y Ventas', false, 5, 'Pendiente'],
  ['Candidata Cinco', 'Desarrolladora Web', 'Tecnología e Informática', true, 8, 'Completada'],
  ['Candidato Seis', 'Supervisor de Bodega', 'Operaciones y Logística', true, 12, 'Completada'],
  ['Candidata Siete', 'Gerenta de Personas', 'Jefaturas y Gerencia', false, 15, 'En evaluación'],
].map(([candidateName, jobTitle, jobFamily, assigned, daysAgo, status], index) => ({
  id: requestId(index + 1),
  candidateId: `demo-${index + 1}`,
  candidateName,
  jobTitle,
  jobFamily,
  ownerId: assigned ? EVALUATOR_ID : null,
  daysAgo,
  status,
}))

const isVisible = (request, scope) =>
  (!scope.ownerId || request.ownerId === scope.ownerId)
  && (!scope.jobFamily || request.jobFamily === scope.jobFamily)

const dateDaysAgo = (days) =>
  new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)

export function findDemoUser(code) {
  if (typeof code !== 'string') return null
  const user = USERS.find((candidate) => candidate.code === code.trim().toUpperCase())
  return user ? { ...user, email: null, demo: true } : null
}

export function listDemoUsers() {
  return USERS.map(({ code, nombre, rol }) => ({ id: code, nombre, rol }))
}

/** Equipo ficticio, con el formato de GET /admin/equipo. */
export function listDemoMembers() {
  return USERS.map(({ id, nombre, rol, area }) => ({
    id, nombre, rol, email: '', area: area ?? 'Selección y Desarrollo', activo: true,
  }))
}

/** Misma interfaz que el repositorio de Supabase (requestsRepository.js). */
export const demoRepository = {
  async listRequests(scope) {
    return REQUESTS.filter((request) => isVisible(request, scope)).map((request) => ({
      id: request.id,
      candidateId: request.candidateId,
      jobTitle: request.jobTitle,
      jobFamily: request.jobFamily,
      ownerId: request.ownerId,
      owner: USERS.find(({ id }) => id === request.ownerId)?.nombre ?? null,
      requestedAt: dateDaysAgo(request.daysAgo),
      status: request.status,
    }))
  },

  async listCandidates(scope) {
    return REQUESTS.filter((request) => isVisible(request, scope))
      .map(({ candidateId, candidateName }) => ({ id: candidateId, name: candidateName }))
  },

  async canSeeRequest(id, scope) {
    return REQUESTS.some((request) => request.id === id && isVisible(request, scope))
  },
}

// Lo que necesita archivos o escribir en Supabase no está disponible en la demo.
export const demoUnavailableRouter = Router()
const unavailable = (_request, _response, next) => {
  next(new HttpError(403, 'No disponible con el acceso simulado.'))
}
demoUnavailableRouter.post('/evaluaciones/iniciar', unavailable)
demoUnavailableRouter.post('/auth/login', unavailable)
demoUnavailableRouter.get(
  ['/catalogo/publico', '/ofertas', '/ofertas/:id', '/postulaciones/seguimiento/:codigo'],
  unavailable,
)

const DEMO_PATHS = [
  /^\/(solicitudes|candidatos|plantillas|admin\/equipo)$/,
  /^\/solicitudes\/[^/]+\/cv$/,
  /^\/plantillas\/[^/]+\/descarga$/,
]

/** Deja pasar solo las consultas que tienen datos ficticios; el resto usaría Supabase. */
export function demoRoutesOnly(request, response, next) {
  const allowed = request.method === 'GET' && DEMO_PATHS.some((path) => path.test(request.path))
  return allowed ? next() : unavailable(request, response, next)
}
