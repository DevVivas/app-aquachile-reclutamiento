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
    role: 'admin', hasProfile: true, accessValid: true, active: true, area: null, noRequests: false, refreshValid: true, dbError: null,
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
    const { miembros } = await (await api.get('/admin/equipo', SESSION)).json()
    assert.equal(miembros[0].nombre, 'Persona Real')
  })

  it('el rol llega a las rutas: jefatura no asigna, no cambia estados ni baja documentos', async () => {
    supabase.state.role = 'jefatura'
    supabase.state.area = 'Comercial y Ventas'
    const send = (path) => api.patch(path, {}, SESSION)
    assert.equal((await send(`/solicitudes/${REQUEST_ID}/asignar`)).status, 403)
    assert.equal((await send(`/solicitudes/${REQUEST_ID}/estado`)).status, 403)
    assert.equal((await send(`/admin/equipo/${USER_ID}`)).status, 403)
    const download = await api.get(`/solicitudes/${REQUEST_ID}/documentos/${USER_ID}/descarga`, SESSION)
    assert.equal(download.status, 403)
  })

  it('jefatura consulta solo su área, también en los reportes', async () => {
    supabase.state.area = 'Comercial y Ventas'
    for (const path of ['/solicitudes', '/admin/reportes/resumen', `/solicitudes/${REQUEST_ID}/carpeta`]) {
      supabase.queries.length = 0
      const { response, queries } = await queriesFor('jefatura', path)
      assert.equal(response.status, 200, path)
      assert.equal(queries[0].params.familia_cargo, 'eq.Comercial y Ventas', path)
    }
  })

  it('el evaluador no abre ni modifica casos ajenos', async () => {
    supabase.state.role = 'evaluador'
    supabase.state.noRequests = true
    assert.equal((await api.get(`/solicitudes/${REQUEST_ID}/carpeta`, SESSION)).status, 404)
    const change = await api.patch(`/solicitudes/${REQUEST_ID}/estado`, { estado: 'Completada' }, SESSION)
    assert.equal(change.status, 404)
  })

  it('un rol desconocido o una cuenta desactivada no entran', async () => {
    supabase.state.role = 'psicologo'
    assert.equal((await api.get('/solicitudes', SESSION)).status, 403)
    supabase.state.role = 'admin'
    supabase.state.active = false
    assert.equal((await api.get('/solicitudes', SESSION)).status, 403)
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
