import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, afterEach, before, beforeEach, describe, it, mock } from 'node:test'
import { startApp } from './helpers/app.js'
import { startFakeSupabase, USER_ID, VALID_PASSWORD } from './helpers/fakeSupabase.js'

const REQUEST_ID = '22222222-2222-4222-8222-222222222222'
const SESSION = 'aq_access=vigente; aq_refresh=r1'

let api
let supabase

before(async () => {
  supabase = await startFakeSupabase()
  Object.assign(process.env, {
    DEMO_ACCESS: 'false',
    SUPABASE_URL: supabase.url,
    SUPABASE_SERVICE_ROLE_KEY: randomUUID(),
    SUPABASE_ANON_KEY: randomUUID(),
  })
  api = await startApp()
})
after(() => {
  api.close()
  supabase.close()
})
beforeEach(() => {
  supabase.queries.length = 0
  Object.assign(supabase.state, {
    role: 'admin', hasProfile: true, accessValid: true, refreshValid: true, dbError: null,
  })
})

const login = (password) => api.post('/auth/login', { email: 'persona@example.com', password })

describe('ingreso normal', () => {
  it('entrega el rol y sus permisos', async () => {
    supabase.state.role = 'analista'
    const response = await login(VALID_PASSWORD)
    const body = await response.json()
    assert.equal(response.status, 200)
    assert.equal(body.rol, 'analista')
    assert.ok(body.permisos.includes('cv:ver'))
    assert.equal(body.demo, false)
  })

  it('rechaza una contraseña incorrecta', async () => {
    assert.equal((await login(randomUUID())).status, 401)
  })

  it('rechaza una cuenta sin perfil autorizado', async () => {
    supabase.state.hasProfile = false
    assert.equal((await login(VALID_PASSWORD)).status, 403)
  })

  it('el acceso simulado está apagado y su cookie no sirve', async () => {
    assert.deepEqual(await (await api.get('/auth/demo')).json(), { enabled: false, users: [] })
    assert.equal((await api.post('/auth/demo', { id: 'ADM-001' })).status, 404)
    assert.equal((await api.get('/solicitudes', 'aq_demo=ADM-001')).status, 401)
  })
})

describe('sesión', () => {
  it('se renueva sola si venció el acceso pero no la sesión', async () => {
    supabase.state.accessValid = false
    const response = await api.get('/auth/me', SESSION)
    assert.equal(response.status, 200)
    assert.match(response.headers.get('set-cookie'), /aq_access=nuevo/)
  })

  it('si venció del todo responde 401 y borra las cookies', async () => {
    Object.assign(supabase.state, { accessValid: false, refreshValid: false })
    const response = await api.get('/solicitudes', SESSION)
    assert.equal(response.status, 401)
    assert.match(response.headers.get('set-cookie'), /aq_access=;/)
  })
})

describe('consultas según el rol', () => {
  const queriesFor = async (role, path) => {
    supabase.state.role = role
    const response = await api.get(path, SESSION)
    return { response, queries: supabase.queries.filter(({ table }) => table === 'solicitudes') }
  }

  it('el admin consulta sin filtros', async () => {
    const { response, queries } = await queriesFor('admin', '/solicitudes')
    assert.equal(response.status, 200)
    assert.equal(queries[0].params.responsable_id, undefined)
    assert.equal(queries[0].params.familia_cargo, undefined)
  })

  it('el evaluador consulta solo lo asignado a él', async () => {
    for (const path of ['/solicitudes', '/candidatos', `/solicitudes/${REQUEST_ID}/cv`]) {
      supabase.queries.length = 0
      const { response, queries } = await queriesFor('evaluador', path)
      assert.equal(response.status, 200, path)
      assert.equal(queries[0].params.responsable_id, `eq.${USER_ID}`, path)
    }
  })

  it('jefatura sin área configurada no ve nada', async () => {
    const { response, queries } = await queriesFor('jefatura', '/solicitudes')
    assert.equal(response.status, 403)
    assert.equal(queries.length, 0)
  })

  it('el evaluador descarga una plantilla con un enlace temporal', async () => {
    supabase.state.role = 'evaluador'
    const response = await api.get(`/plantillas/${USER_ID}/descarga`, SESSION)
    assert.equal(response.status, 200)
    assert.match((await response.json()).signedUrl, /token=/)
  })

  it('el admin obtiene el equipo', async () => {
    const response = await api.get('/usuarios', SESSION)
    assert.deepEqual(await response.json(), [{ id: USER_ID, name: 'Persona Real', role: 'admin' }])
  })
})

describe('registro de errores', () => {
  let logged

  beforeEach(() => {
    logged = []
    mock.method(console, 'error', (line) => logged.push(line))
  })
  afterEach(() => mock.restoreAll())

  it('anota ruta y código, sin datos personales, y responde un mensaje general', async () => {
    supabase.state.dbError = {
      code: '42P01', message: 'fila de Juana Soto', details: 'juana@example.com', hint: null,
    }
    const response = await api.get('/solicitudes?buscar=Juana', SESSION)

    assert.equal(response.status, 500)
    assert.deepEqual(await response.json(), { error: 'Error interno del servidor.' })
    assert.equal(logged.length, 1)
    assert.match(logged[0], /GET \/api\/solicitudes → 500 \| Error de base de datos \| código 42P01/)
    assert.doesNotMatch(logged[0], /juana/i)
  })

  it('no anota los errores propios del usuario', async () => {
    assert.equal((await api.get('/solicitudes')).status, 401)
    assert.equal((await api.get('/solicitudes/no-es-un-id/cv', SESSION)).status, 400)
    assert.deepEqual(logged, [])
  })
})
