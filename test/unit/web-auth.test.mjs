// All plugin endpoints must enforce the same owner boundary, including GETs.
import assert from 'node:assert/strict'
import { apply } from '../../index.js'

const owner = { principal: { kind: 'owner' }, signal: new AbortController().signal }
async function routesFor(connection) {
  const routes = new Map()
  const host = {
    connection,
    webServer: {
      register(route) {
        assert.equal(route.auth, 'required')
        routes.set(route.path, route.handler)
        return () => routes.delete(route.path)
      },
    },
    effect: fn => fn(),
  }
  await apply({
    sessionProjections: { register() {} },
    skills: { registerProvider() {} },
    inject: (_, fn) => fn(host),
  })
  assert.equal(routes.size, 21)
  return routes
}

async function invoke(handler, peer, method = 'OPTIONS', origin = 'http://localhost') {
  const req = { method, headers: { host: 'localhost', origin, 'content-type': 'application/json' } }
  const res = { setHeader() {}, end() {} }
  await handler(req, res, peer)
  return res.statusCode
}

const modern = await routesFor({})
const legacy = await routesFor({ requestRejection: () => 403 })
for (const [path, handler] of modern) {
  assert.equal(await invoke(handler, undefined), 401, path)
  assert.equal(await invoke(handler, { principal: owner.principal }), 401, path)
  assert.equal(await invoke(handler, { ...owner, signal: AbortSignal.abort() }), 401, path)
  assert.equal(await invoke(handler, { ...owner, principal: { kind: 'guest' } }), 403, path)
  // Authenticated requests reach method validation, without modifying any files.
  assert.equal(await invoke(handler, owner), 405, path)
  assert.equal(await invoke(legacy.get(path), owner), 403, path)
}
for (const route of ['state/save', 'state/clear', 'weekly/read', 'weekly/generate', 'weekly/save', 'trash/recycle',
  'trash/purge', 'trash/restore', 'share/start', 'share/update', 'share/stop', 'share/prepare', 'share/revoke']) {
  const handler = modern.get('/livepage-api/' + route)
  assert.equal(await invoke(handler, owner, 'POST', 'https://other.invalid'), 403, route)
}
const unavailable = await routesFor({ requestRejection() { throw Error('not ready') } })
assert.equal(await invoke(unavailable.get('/livepage-api/list'), owner), 503)
console.log('OK 21 owner routes, legacy denials, missing/expired/non-owner peers and cross-origin writes')
