import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { it } from 'node:test'

const configUrl = new URL('../src/config.js', import.meta.url).href

function loadConfig(env) {
  return spawnSync(process.execPath, ['--input-type=module', '-e', `await import('${configUrl}')`], {
    env: { SystemRoot: process.env.SystemRoot, ...env },
    encoding: 'utf8',
  })
}

it('el acceso simulado no puede activarse en producción', () => {
  const result = loadConfig({ NODE_ENV: 'production', DEMO_ACCESS: 'true' })
  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /DEMO_ACCESS no se puede activar en producción/)
})

it('sin acceso simulado exige las claves de Supabase', () => {
  const result = loadConfig({ DEMO_ACCESS: 'false' })
  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /Falta la variable de entorno obligatoria: SUPABASE_URL/)
})

it('con acceso simulado inicia sin claves de Supabase', () => {
  assert.equal(loadConfig({ DEMO_ACCESS: 'true' }).status, 0)
})
