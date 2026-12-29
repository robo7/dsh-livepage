import {registerOwnerRoute} from './server/web-auth.mjs'
import {registerWeeklyRoutes} from './server/weekly.mjs'
import {changes} from './server/changes.js'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {globalDir,listEntries,readHtml,readData} from './server/store.mjs'
import {registerShareRoutes} from './server/share.mjs'
import {registerRecycleRoutes} from './server/recycle.mjs'
import {registerStateRoutes} from './server/state.mjs'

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

export function registerStoreRoutes(webCtx) {
  const handler = kind => async (req, res) => {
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
    webCtx.effect(() => registerOwnerRoute(webCtx, path, handler(kind)), `dsh-livepage: GET ${path}`)
  }
}

const BUNDLED_SKILL_RANK = 600
const DEFAULT_SKILL_DESCRIPTION = '管理活页 · 全局存储、创建、修改、回收、恢复与动态数据订阅'

export function parseSkillFile(raw) {
  const text = String(raw || '').replace(/^\uFEFF/u, '')
  const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/u.exec(text)
  if (!frontmatter) return { description: DEFAULT_SKILL_DESCRIPTION, content: text.trim() }
  const descLine = frontmatter[1].split(/\r?\n/u).find(line => /^\s*description\s*:/u.test(line))
  const parsedDesc = descLine
    ? descLine.replace(/^\s*description\s*:\s*/u, '').trim().replace(/^(['"])([\s\S]*)\1$/u, '$2').trim()
    : ''
  return {
    description: parsedDesc || DEFAULT_SKILL_DESCRIPTION,
    content: text.slice(frontmatter[0].length).trim(),
  }
}

export async function apply(ctx) {
  await ctx.sessionProjections.register(changes)
  const skillPath = fileURLToPath(new URL('./skill/SKILL.md', import.meta.url))
  const resourceBase = { kind: 'directory', path: fileURLToPath(new URL('./skill/', import.meta.url)) }
  const parsed = parseSkillFile(readFileSync(skillPath, 'utf8'))
  if (typeof ctx.skills.registerProvider === 'function') {
    const providerName = 'dsh-livepage'
    const summary = {
      name: 'livepage',
      description: parsed.description,
      invocation: { modelInvocable: true, userInvocable: true },
      source: 'bundled',
      provider: providerName,
      path: skillPath,
      resourceBase,
    }
    ctx.skills.registerProvider(() => ({
      name: providerName,
      async list() {
        return [{ ...summary, rank: BUNDLED_SKILL_RANK, locator: skillPath }]
      },
      async get(candidate) {
        if (candidate?.name !== 'livepage') return undefined
        const latest = parseSkillFile(readFileSync(skillPath, 'utf8'))
        return { ...summary, description: latest.description, content: latest.content }
      },
    }))
  } else {
    ctx.skills.register({ name: 'livepage', description: parsed.description, source: 'bundled', path: skillPath, resourceBase, content: parsed.content })
  }
  ctx.inject(['webServer', 'connection'], webCtx => { registerStoreRoutes(webCtx); registerStateRoutes(webCtx); registerWeeklyRoutes(webCtx); const shares=registerShareRoutes(webCtx); registerRecycleRoutes(webCtx,{shares}) })
}
