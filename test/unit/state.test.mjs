import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { EventEmitter } from 'node:events'
import {
  MAX_STATE_BYTES,
  STATE_PATHS,
  readState,
  writeState,
  clearState,
  registerStateRoutes,
} from '../../server/state.mjs'
import { ShareRegistry } from '../../server/share.mjs'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lp-state-unit-'))
try {
  // Missing dir / missing state file returns empty non-existent state.
  assert.deepEqual(readState('发版检查板', root), { exists: false, value: null, updatedAt: null, bytes: 0 })
  assert.deepEqual(clearState('发版检查板', root), { exists: false, updatedAt: null, bytes: 0 })

  // Invalid names and missing livepages are rejected.
  for (const bad of ['', '../evil', 'a.b', 'with space', 'a/b']) {
    assert.throws(() => readState(bad, root), e => e.status === 400)
    assert.throws(() => writeState(bad, { a: 1 }, root), e => e.status === 400)
    assert.throws(() => clearState(bad, root), e => e.status === 400)
  }
  assert.throws(() => writeState('不存在的活页', { a: 1 }, root), e => e.status === 404)

  // Create a global livepage so state writes are permitted.
  fs.writeFileSync(path.join(root, '发版检查板.v1.livepage.html'), '<!doctype html><title>发版检查板</title></html>')

  // Validation: undefined and oversize values rejected.
  assert.throws(() => writeState('发版检查板', undefined, root), e => e.status === 400)
  assert.throws(() => writeState('发版检查板', { big: 'x'.repeat(MAX_STATE_BYTES) }, root), e => e.status === 413)

  // Atomic save, read, overwrite, null-clears, clear idempotence.
  const saved = writeState('发版检查板', { checked: ['api', 'mobile'], note: '本周五前完成' }, root)
  assert.equal(saved.exists, true)
  assert(saved.updatedAt > 0 && saved.bytes > 0)
  const loaded = readState('发版检查板', root)
  assert.equal(loaded.exists, true)
  assert.deepEqual(loaded.value, { checked: ['api', 'mobile'], note: '本周五前完成' })
  assert.equal(loaded.bytes, saved.bytes)

  const stateFile = path.join(root, '.state', '发版检查板.json')
  assert.equal(fs.lstatSync(stateFile).isFile(), true)
  assert.equal(fs.readdirSync(path.join(root, '.state')).length, 1, 'no leftover .part temp files')

  // Passing null clears state cleanly.
  const nulled = writeState('发版检查板', null, root)
  assert.deepEqual(nulled, { exists: false, updatedAt: null, bytes: 0 })
  assert.equal(fs.existsSync(stateFile), false)
  assert.deepEqual(readState('发版检查板', root), { exists: false, value: null, updatedAt: null, bytes: 0 })

  // Save then explicit clearState.
  writeState('发版检查板', { count: 3 }, root)
  assert.deepEqual(clearState('发版检查板', root), { exists: false, updatedAt: null, bytes: 0 })
  assert.deepEqual(clearState('发版检查板', root), { exists: false, updatedAt: null, bytes: 0 })

  // Symlink protections on state file and .state directory.
  const decoy = path.join(root, 'decoy.json')
  fs.writeFileSync(decoy, JSON.stringify({ v: 1, updatedAt: 1, value: { pwn: true } }))
  fs.symlinkSync(decoy, stateFile)
  assert.throws(() => readState('发版检查板', root), e => e.status === 409)
  assert.throws(() => writeState('发版检查板', { ok: 1 }, root), e => e.status === 409)
  assert.throws(() => clearState('发版检查板', root), e => e.status === 409)
  fs.unlinkSync(stateFile)
  fs.unlinkSync(decoy)

  // HTTP route integration via registerStateRoutes.
  const routes = new Map()
  registerStateRoutes(
    {
      connection: {},
      webServer: {
        register(route) {
          assert.equal(route.auth, 'required')
          routes.set(route.path, route.handler)
          return () => routes.delete(route.path)
        },
      },
      effect: fn => fn(),
    },
    { root: () => root },
  )
  const owner = { principal: { kind: 'owner' }, signal: new AbortController().signal }
  async function callRoute(routePath, { method = 'GET', query = '', body, origin = 'http://localhost', contentType = 'application/json', peer = owner } = {}) {
    const req = new EventEmitter()
    req.method = method
    req.url = routePath + query
    req.headers = { host: 'localhost', ...(origin ? { origin } : {}), ...(contentType ? { 'content-type': contentType } : {}) }
    const chunks = body === undefined ? [] : [Buffer.from(typeof body === 'string' ? body : JSON.stringify(body))]
    req[Symbol.asyncIterator] = async function* () { for (const c of chunks) yield c }
    let raw = ''
    const res = {
      statusCode: 200,
      headers: {},
      setHeader(k, v) { this.headers[k.toLowerCase()] = v },
      end(data = '') { raw += data },
    }
    await routes.get(routePath)(req, res, peer)
    return { status: res.statusCode, json: raw ? JSON.parse(raw) : null }
  }

  assert.equal((await callRoute(STATE_PATHS.read, { query: '?base=' + encodeURIComponent('发版检查板') })).json.exists, false)
  assert.equal((await callRoute(STATE_PATHS.save, { method: 'POST', origin: 'https://evil.invalid', body: { base: '发版检查板', value: { a: 1 } } })).status, 403)
  assert.equal((await callRoute(STATE_PATHS.save, { method: 'POST', contentType: 'text/plain', body: { base: '发版检查板', value: { a: 1 } } })).status, 403)
  assert.equal((await callRoute(STATE_PATHS.save, { method: 'POST', body: { base: '发版检查板', value: { a: 1 }, extra: 1 } })).status, 400)
  const postSave = await callRoute(STATE_PATHS.save, { method: 'POST', body: { base: '发版检查板', value: { step: 2 } } })
  assert.equal(postSave.status, 200)
  assert.equal(postSave.json.exists, true)
  const getAfter = await callRoute(STATE_PATHS.read, { query: '?base=' + encodeURIComponent('发版检查板') })
  assert.equal(getAfter.status, 200)
  assert.deepEqual(getAfter.json.value, { step: 2 })
  const postClear = await callRoute(STATE_PATHS.clear, { method: 'POST', body: { base: '发版检查板' } })
  assert.equal(postClear.status, 200)
  assert.equal(postClear.json.exists, false)

  // ShareRegistry validation for pageState (pure registry checks without listening needed for rejections;
  // and unit-level validate + update checks using a fake closed-after record test where loopback is not fetched).
  const metricsHtml = fs.readFileSync(new URL('../../examples/经营指标.v1.livepage.html', import.meta.url), 'utf8')
  const reg = new ShareRegistry({ interfaces: () => [{ name: 'test', address: '127.0.0.1', mask: '255.0.0.0' }] })
  await assert.rejects(
    reg.start({
      key: 'file:经营指标',
      name: '经营指标.v1.livepage.html',
      title: '经营指标',
      html: metricsHtml,
      pageState: { secret: 1 },
      dynamic: true,
    }),
    /公开指标分享不允许附带页面状态/,
  )
  await assert.rejects(
    reg.start({
      key: 'file:发版检查板',
      name: '发版检查板.v1.livepage.html',
      title: '发版检查板',
      html: '<!doctype html><title>t</title></html>',
      pageState: { big: 'x'.repeat(MAX_STATE_BYTES) },
      dynamic: true,
    }),
    /256 KiB/,
  )
  reg.dispose()

  console.log('OK: global .state atomic CRUD, bounds, symlink defenses, HTTP owner/origin checks, share pageState validation')
} finally {
  fs.rmSync(root, { recursive: true, force: true })
}
