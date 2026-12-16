import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import { startApp } from './helpers/app.js'

const FIRST_REQUEST = '00000000-0000-4000-8000-000000000101' // asignada al evaluador
const SECOND_REQUEST = '00000000-0000-4000-8000-000000000102' // sin asignar

let api

before(async () => {
  process.env.DEMO_ACCESS = 'true'
  delete process.env.NODE_ENV
  api = await startApp()
})
after(() => api.close())

const as = (code) => `aq_demo=${code}`

describe('ingreso con ID de prueba', () => {
  it('informa que está activo y lista los cuatro roles', async () => {
    const body = await (await api.get('/auth/demo')).json()
    assert.equal(body.enabled, true)
    assert.deepEqual(body.users.map(({ rol }) => rol), ['admin', 'analista', 'evaluador', 'jefatura'])
  })

  it('entra con un ID válido, sin distinguir mayúsculas, y deja una cookie protegida', async () => {
    const response = await api.post('/auth/demo', { id: ' eva-001 ' })
    assert.equal(response.status, 200)
    assert.equal((await response.json()).rol, 'evaluador')
    const cookie = response.headers.get('set-cookie')
    assert.match(cookie, /aq_demo=EVA-001/)
    assert.match(cookie, /HttpOnly/)
    assert.match(cookie, /SameSite=Strict/)
  })

  it('rechaza un ID inexistente o con otro formato', async () => {
    for (const id of ['XXX-999', 123, null]) {
      assert.equal((await api.post('/auth/demo', { id })).status, 401)
    }
  })

  it('sin sesión no entrega datos', async () => {
    assert.equal((await api.get('/solicitudes')).status, 401)
    assert.equal((await api.get('/solicitudes', as('INVENTADO'))).status, 401)
  })

  it('bloquea el ingreso con contraseña y el envío del formulario', async () => {
    assert.equal((await api.post('/auth/login', {})).status, 403)
    assert.equal((await api.post('/evaluaciones/iniciar', {})).status, 403)
  })

  it('cerrar sesión borra la cookie', async () => {
    const response = await api.post('/auth/logout', {}, as('ADM-001'))
    assert.equal(response.status, 204)
    assert.match(response.headers.get('set-cookie'), /aq_demo=;/)
  })
})

describe('qué ve cada rol', () => {
  const expected = { 'ADM-001': 7, 'ANA-001': 7, 'EVA-001': 4, 'JEF-001': 3 }

  for (const [code, count] of Object.entries(expected)) {
    it(`${code} ve ${count} solicitudes y sus candidatos`, async () => {
      const requests = await (await api.get('/solicitudes', as(code))).json()
      const candidates = await (await api.get('/candidatos', as(code))).json()
      assert.equal(requests.length, count)
      assert.deepEqual(
        requests.map(({ candidateId }) => candidateId).sort(),
        candidates.map(({ id }) => id).sort(),
      )
    })
  }

  it('el evaluador solo recibe las suyas y jefatura solo las de su área', async () => {
    const own = await (await api.get('/solicitudes', as('EVA-001'))).json()
    assert.ok(own.every(({ owner }) => owner === 'Elías Evaluador'))
    const area = await (await api.get('/solicitudes', as('JEF-001'))).json()
    assert.ok(area.every(({ jobFamily }) => jobFamily === 'Operaciones y Logística'))
  })

  it('solo admin y analista ven el equipo', async () => {
    assert.equal((await api.get('/admin/equipo', as('ADM-001'))).status, 200)
    assert.equal((await api.get('/admin/equipo', as('ANA-001'))).status, 200)
    for (const code of ['EVA-001', 'JEF-001']) {
      assert.equal((await api.get('/admin/equipo', as(code))).status, 403, code)
    }
  })

  it('CV: jefatura no accede y el evaluador no distingue los ajenos', async () => {
    assert.equal((await api.get(`/solicitudes/${FIRST_REQUEST}/cv`, as('JEF-001'))).status, 403)
    const foreign = await api.get(`/solicitudes/${SECOND_REQUEST}/cv`, as('EVA-001'))
    assert.equal(foreign.status, 404)
    assert.equal((await foreign.json()).error, 'No se encontró el CV de esta solicitud.')
  })

  it('plantillas: jefatura no accede', async () => {
    assert.equal((await api.get('/plantillas', as('EVA-001'))).status, 200)
    assert.equal((await api.get('/plantillas', as('JEF-001'))).status, 403)
  })

  it('lo que necesita Supabase responde 403 en vez de fallar', async () => {
    for (const path of ['/ofertas', '/admin/ofertas', '/admin/reportes/resumen', `/solicitudes/${FIRST_REQUEST}/carpeta`]) {
      assert.equal((await api.get(path, as('ADM-001'))).status, 403, path)
    }
  })
})
