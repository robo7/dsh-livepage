import {changes} from './changes.js'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {globalDir,listEntries,readHtml,readData} from './store.mjs'
import {registerShareRoutes} from './share.mjs'
import {registerRecycleRoutes} from './recycle.mjs'

export const name = 'livepage'
export const inject = ['skills', 'sessionProjections']

export const API_PATHS = {
  list: '/livepage-api/list',
  file: '/livepage-api/file',
  data: '/livepage-api/data',
}

function sendJson(res, status, payload) {
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.setHeader('x-content-type-options', 'nosniff')
  res.end(JSON.stringify(payload))
}

// Fallback only for compositions whose connection service predates requestRejection.
function fallbackRejection(req) {
  const host = String(req.headers?.host || '').toLowerCase()
  let hostname = host
  if (host.startsWith('[')) hostname = host.slice(0, host.indexOf(']') + 1)
  else hostname = host.split(':')[0]
  if (!['127.0.0.1', 'localhost', '[::1]', '::1'].includes(hostname)) return 403
  const origin = req.headers?.origin
  if (origin) {
    try { if (new URL(origin).host.toLowerCase() !== host) return 403 } catch { return 403 }
  }
  return undefined
}

function rejected(connection, req, res) {
  const status = typeof connection?.requestRejection === 'function' ? connection.requestRejection(req) : fallbackRejection(req)
  if (status === undefined || status === null) return false
  res.statusCode = status
  res.end()
  return true
}

// Read-only routes over the single global store. Browser auth, Host/Origin fencing and
// login cookies are enforced by connection.requestRejection before touching disk.
export function registerStoreRoutes(webCtx) {
  const connection = Reflect.get(webCtx, 'connection')
  const handler = kind => async (req, res) => {
    if (rejected(connection, req, res)) return
    if (req.method !== 'GET') {
      res.setHeader('allow', 'GET')
      return sendJson(res, 405, { ok: false, message: '仅支持 GET 请求' })
    }
    try {
      const url = new URL(String(req.url || '/'), 'http://localhost')
      if (kind === 'list') return sendJson(res, 200, { ok: true, dir: globalDir(), entries: listEntries() })
      if (kind === 'file') return sendJson(res, 200, { ok: true, ...readHtml(url.searchParams.get('name')) })
      return sendJson(res, 200, { ok: true, value: readData(url.searchParams.get('base')) })
    } catch (e) {
      const status = Number.isInteger(e?.status) && e.status >= 400 && e.status < 500 ? e.status : 500
      sendJson(res, status, { ok: false, message: status === 500 ? '读取全局活页目录失败' : e.message })
    }
  }
  for (const [kind, path] of Object.entries(API_PATHS)) {
    webCtx.effect(() => webCtx.webServer.register({ kind: 'exact', path, handler: handler(kind) }), `dsh-livepage: GET ${path}`)
  }
}

export async function apply(ctx) {
  await ctx.sessionProjections.register(changes)
  const path = fileURLToPath(new URL('./SKILL.md', import.meta.url))
  ctx.skills.register({ name: 'livepage', description: '管理活页 · 全局存储、创建、修改、回收、恢复与动态数据订阅', source: 'bundled', path, resourceBase: { kind: 'directory', path: fileURLToPath(new URL('.', import.meta.url)) }, content: readFileSync(path, 'utf8').split('---\n').slice(2).join('---\n') })
  ctx.inject(['webServer', 'connection'], webCtx => { registerStoreRoutes(webCtx); const shares=registerShareRoutes(webCtx); registerRecycleRoutes(webCtx,{shares}) })
}
