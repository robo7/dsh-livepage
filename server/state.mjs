import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { registerOwnerRoute, sameOrigin } from './web-auth.mjs'
import { globalDir, ensureStoreDir, listEntries, NAME_RE } from './store.mjs'

export const MAX_STATE_BYTES = 262_144
const MAX_BODY_BYTES = MAX_STATE_BYTES + 8192
const STATE_DIR = '.state'

export const STATE_PATHS = {
  read: '/livepage-api/state',
  save: '/livepage-api/state/save',
  clear: '/livepage-api/state/clear',
}

const fail = (status, message) => Object.assign(new Error(message), { status })
const exact = (body, keys) => Object.keys(body).length === keys.length && keys.every(k => Object.hasOwn(body, k))

function reply(res, status, payload) {
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.setHeader('x-content-type-options', 'nosniff')
  res.end(JSON.stringify(payload))
}

function checkBase(base) {
  if (typeof base !== 'string' || !NAME_RE.test(base)) throw fail(400, '作品名无效')
}

function checkExistingDir(dir, label) {
  let st
  try { st = fs.lstatSync(dir) } catch (e) { if (e.code === 'ENOENT') return false; throw e }
  if (st.isSymbolicLink() || !st.isDirectory()) throw fail(409, label + '异常')
  return true
}

function ensureStateDir(root) {
  ensureStoreDir(root)
  const dir = path.join(root, STATE_DIR)
  fs.mkdirSync(dir, { recursive: true })
  const st = fs.lstatSync(dir)
  if (st.isSymbolicLink() || !st.isDirectory()) throw fail(409, '状态目录异常')
  return dir
}

export function readState(base, root = globalDir()) {
  checkBase(base)
  if (!checkExistingDir(root, '全局目录')) return { exists: false, value: null, updatedAt: null, bytes: 0 }
  const dir = path.join(root, STATE_DIR)
  if (!checkExistingDir(dir, '状态目录')) return { exists: false, value: null, updatedAt: null, bytes: 0 }
  const file = path.join(dir, base + '.json')
  let st
  try { st = fs.lstatSync(file) } catch (e) { if (e.code === 'ENOENT') return { exists: false, value: null, updatedAt: null, bytes: 0 }; throw e }
  if (st.isSymbolicLink() || !st.isFile()) throw fail(409, '状态文件异常')
  if (st.size > MAX_STATE_BYTES + 4096) throw fail(422, '状态文件超过 256 KiB 上限')
  const raw = fs.readFileSync(file)
  if (raw.length > MAX_STATE_BYTES + 4096) throw fail(422, '状态文件超过 256 KiB 上限')
  let parsed
  try { parsed = JSON.parse(raw.toString('utf8')) } catch { throw fail(422, '状态文件格式损坏') }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || parsed.v !== 1 || !Object.hasOwn(parsed, 'value')) {
    throw fail(422, '状态文件格式无效')
  }
  const encoded = JSON.stringify(parsed.value)
  if (encoded === undefined) throw fail(422, '状态文件格式无效')
  const bytes = Buffer.byteLength(encoded, 'utf8')
  if (bytes > MAX_STATE_BYTES) throw fail(422, '状态数据超过 256 KiB 上限')
  const updatedAt = Number.isFinite(parsed.updatedAt) && parsed.updatedAt > 0 ? Math.trunc(parsed.updatedAt) : null
  return { exists: true, value: parsed.value, updatedAt, bytes }
}

export function clearState(base, root = globalDir()) {
  checkBase(base)
  if (!checkExistingDir(root, '全局目录')) return { exists: false, updatedAt: null, bytes: 0 }
  const dir = path.join(root, STATE_DIR)
  if (!checkExistingDir(dir, '状态目录')) return { exists: false, updatedAt: null, bytes: 0 }
  const file = path.join(dir, base + '.json')
  let st
  try { st = fs.lstatSync(file) } catch (e) { if (e.code === 'ENOENT') return { exists: false, updatedAt: null, bytes: 0 }; throw e }
  if (st.isSymbolicLink() || !st.isFile()) throw fail(409, '状态文件异常')
  fs.unlinkSync(file)
  return { exists: false, updatedAt: null, bytes: 0 }
}

export function writeState(base, value, root = globalDir()) {
  checkBase(base)
  if (value === undefined) throw fail(400, '状态数据无效')
  if (!listEntries(root).some(entry => entry.base === base)) throw fail(404, '未找到对应的全局活页')
  if (value === null) return clearState(base, root)
  let encoded
  try { encoded = JSON.stringify(value) } catch { throw fail(400, '状态数据无法序列化') }
  if (encoded === undefined) throw fail(400, '状态数据无法序列化')
  const bytes = Buffer.byteLength(encoded, 'utf8')
  if (bytes > MAX_STATE_BYTES) throw fail(413, '状态数据超过 256 KiB 上限')
  const dir = ensureStateDir(root)
  const file = path.join(dir, base + '.json')
  try {
    const st = fs.lstatSync(file)
    if (st.isSymbolicLink() || !st.isFile()) throw fail(409, '状态文件异常')
  } catch (e) {
    if (e.code !== 'ENOENT') throw e
  }
  const updatedAt = Date.now()
  const payload = JSON.stringify({ v: 1, updatedAt, value })
  const temp = path.join(dir, '.' + randomUUID() + '.part')
  fs.writeFileSync(temp, payload, { flag: 'wx', mode: 0o600 })
  try {
    fs.renameSync(temp, file)
  } catch (e) {
    try { fs.unlinkSync(temp) } catch {}
    throw e
  }
  return { exists: true, updatedAt, bytes }
}

async function readJsonBody(req) {
  const length = Number(req.headers['content-length'])
  if (Number.isFinite(length) && length > MAX_BODY_BYTES) throw fail(413, '状态数据超过 256 KiB 上限')
  const chunks = []
  let total = 0
  for await (const c of req) {
    const b = Buffer.from(c)
    total += b.length
    if (total > MAX_BODY_BYTES) throw fail(413, '状态数据超过 256 KiB 上限')
    chunks.push(b)
  }
  try {
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw Error()
    return body
  } catch {
    throw fail(400, '状态请求格式无效')
  }
}

export function registerStateRoutes(webCtx, { root = globalDir } = {}) {
  const resolveRoot = () => (typeof root === 'function' ? root() : root)
  const handler = kind => async (req, res) => {
    try {
      const method = kind === 'read' ? 'GET' : 'POST'
      if (req.method !== method) {
        res.setHeader('allow', method)
        return reply(res, 405, { ok: false, message: '请求方法错误' })
      }
      if (kind === 'read') {
        const base = new URL(String(req.url || '/'), 'http://localhost').searchParams.get('base')
        return reply(res, 200, { ok: true, ...readState(base, resolveRoot()) })
      }
      if (!sameOrigin(req) || !/^application\/json(?:\s*;|$)/i.test(String(req.headers['content-type'] || ''))) {
        return reply(res, 403, { ok: false, message: '只允许已登录 DSH 同源页面保存活页状态' })
      }
      const body = await readJsonBody(req)
      if (kind === 'save') {
        if (!exact(body, ['base', 'value'])) throw fail(400, '状态保存参数无效')
        return reply(res, 200, { ok: true, ...writeState(body.base, body.value, resolveRoot()) })
      }
      if (!exact(body, ['base'])) throw fail(400, '状态清除参数无效')
      return reply(res, 200, { ok: true, ...clearState(body.base, resolveRoot()) })
    } catch (e) {
      const status = Number.isInteger(e?.status) && e.status >= 400 && e.status < 500 ? e.status : 500
      return reply(res, status, { ok: false, message: status === 500 ? '读写活页状态失败' : e.message })
    }
  }
  for (const [kind, routePath] of Object.entries(STATE_PATHS)) {
    webCtx.effect(() => registerOwnerRoute(webCtx, routePath, handler(kind)), 'dsh-livepage: state ' + kind)
  }
}
