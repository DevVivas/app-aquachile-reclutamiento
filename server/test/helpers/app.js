import { once } from 'node:events'

/** Levanta la API en un puerto libre. Definir process.env antes de llamarla. */
export async function startApp() {
  const { app } = await import('../../src/app.js')
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const baseUrl = `http://127.0.0.1:${server.address().port}/api`

  const send = (method) => (path, body, cookie) =>
    fetch(baseUrl + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(cookie ? { cookie } : {}) },
      body: JSON.stringify(body ?? {}),
    })

  return {
    get: (path, cookie) => fetch(baseUrl + path, { headers: cookie ? { cookie } : {} }),
    post: send('POST'),
    patch: send('PATCH'),
    close: () => server.close(),
  }
}
