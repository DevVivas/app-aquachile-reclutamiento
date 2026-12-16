import { once } from 'node:events'
import { createServer } from 'node:http'

export const USER_ID = '11111111-1111-4111-8111-111111111111'
export const VALID_PASSWORD = crypto.randomUUID()

const CANDIDATE = { id: 'cand-1', nombre: 'Candidata de Prueba' }
const REQUEST = {
  id: '22222222-2222-4222-8222-222222222222',
  candidato_id: CANDIDATE.id,
  cargo: 'Jefa de Planta',
  familia_cargo: 'Operaciones y Logística',
  estado: 'Pendiente',
  created_at: '2026-12-01T10:00:00Z',
  responsable_id: null,
  responsable: null,
  candidato: CANDIDATE,
}

/**
 * Imita las respuestas de Supabase que usa la API, sin red ni base de datos.
 * `state` permite cambiar el escenario y `queries` guarda las consultas recibidas.
 */
export async function startFakeSupabase() {
  const state = { role: 'admin', hasProfile: true, accessValid: true, active: true, area: null, refreshValid: true, dbError: null }
  const queries = []

  const tables = {
    profiles: () => (state.hasProfile ? [{ id: USER_ID, nombre: 'Persona Real', rol: state.role, area: state.area, activo: state.active }] : []),
    solicitudes: () => (state.noRequests ? [] : [REQUEST]),
    candidatos: () => [CANDIDATE],
    documentos: () => [{ bucket: 'cvs', storage_path: 'carpeta/cv.pdf' }],
    plantillas: () => [{ id: USER_ID, nombre: 'Informe', version: 1, storage_path: 'informe.docx' }],
  }

  function answer(url, body) {
    const user = { id: USER_ID, email: 'persona@example.com', aud: 'authenticated' }
    const session = { access_token: 'nuevo', refresh_token: 'r2', expires_in: 3600, user }

    if (url.pathname === '/auth/v1/token') {
      const isRefresh = url.searchParams.get('grant_type') === 'refresh_token'
      const valid = isRefresh ? state.refreshValid : JSON.parse(body).password === VALID_PASSWORD
      return valid ? [200, session] : [400, { error: 'invalid_grant' }]
    }
    if (url.pathname === '/auth/v1/user') {
      return state.accessValid ? [200, user] : [401, { message: 'expired' }]
    }
    if (url.pathname.startsWith('/storage/')) {
      return [200, { signedURL: '/object/sign/cvs/carpeta/cv.pdf?token=abc' }]
    }

    const table = url.pathname.replace('/rest/v1/', '')
    if (state.dbError && table !== 'profiles') return [500, state.dbError]
    queries.push({ table, params: Object.fromEntries(url.searchParams) })
    return [200, tables[table]?.() ?? []]
  }

  const server = createServer(async (request, response) => {
    let body = ''
    for await (const chunk of request) body += chunk
    const [status, payload] = answer(new URL(request.url, 'http://localhost'), body)
    response.writeHead(status, { 'Content-Type': 'application/json' })
    response.end(JSON.stringify(payload))
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')

  return {
    state,
    queries,
    url: `http://127.0.0.1:${server.address().port}`,
    close: () => server.close(),
  }
}
