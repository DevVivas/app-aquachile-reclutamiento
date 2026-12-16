import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { getPermissions, getRequestScope, requirePermission } from '../src/permissions.js'

function runMiddleware(permission, user) {
  let result
  requirePermission(permission)({ user }, {}, (error) => {
    result = error ?? 'permitido'
  })
  return result
}

describe('permisos por rol', () => {
  it('solo el admin gestiona usuarios', () => {
    assert.ok(getPermissions('admin').includes('usuarios:gestionar'))
    for (const rol of ['analista', 'evaluador', 'jefatura']) {
      assert.ok(!getPermissions(rol).includes('usuarios:gestionar'), rol)
    }
  })

  it('jefatura es solo lectura y no accede a los CV', () => {
    assert.deepEqual(getPermissions('jefatura'), ['solicitudes:ver', 'reportes:ver'])
  })

  it('un rol desconocido no tiene permisos', () => {
    for (const rol of ['otro', undefined, '__proto__', 'constructor']) {
      assert.deepEqual(getPermissions(rol), [])
    }
  })

  it('el middleware deja pasar o responde 403', () => {
    assert.equal(runMiddleware('cv:ver', { rol: 'evaluador' }), 'permitido')
    assert.equal(runMiddleware('cv:ver', { rol: 'jefatura' }).status, 403)
    assert.equal(runMiddleware('cv:ver', undefined).status, 403)
  })
})

describe('alcance de solicitudes', () => {
  it('admin y analista ven todas', () => {
    assert.deepEqual(getRequestScope({ id: 'u1', rol: 'admin' }), {})
    assert.deepEqual(getRequestScope({ id: 'u1', rol: 'analista' }), {})
  })

  it('el evaluador ve solo las asignadas', () => {
    assert.deepEqual(getRequestScope({ id: 'u1', rol: 'evaluador' }), { ownerId: 'u1' })
  })

  it('jefatura ve solo su área', () => {
    assert.deepEqual(
      getRequestScope({ id: 'u1', rol: 'jefatura', area: 'Comercial y Ventas' }),
      { jobFamily: 'Comercial y Ventas' },
    )
  })

  it('niega el acceso si falta el área o el rol no existe', () => {
    assert.throws(() => getRequestScope({ id: 'u1', rol: 'jefatura' }), { status: 403 })
    assert.throws(() => getRequestScope({ id: 'u1', rol: 'otro' }), { status: 403 })
  })
})
