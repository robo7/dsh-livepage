import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export const NAME_RE = /^[-_\p{L}\d]{1,80}$/u
export const FILE_RE = /^([-_\p{L}\d]{1,80})\.v([1-9]\d{0,6})\.livepage\.html$/u
export const MAX_HTML_BYTES = JSON.parse(fs.readFileSync(new URL('../config/limits.json',import.meta.url),'utf8')).htmlBytes
export const MAX_JSON_BYTES = 262_144

function expandHome(value) {
  if (value === '~') return os.homedir()
  if (value.startsWith('~/') || value.startsWith('~\\')) return path.join(os.homedir(), value.slice(2))
  return value
}

// All workspaces share one store. LIVEPAGE_DIR is an explicit override (used by tests);
// otherwise follow DSH_HOME (also injected into model shell calls) or ~/.dsh.
export function globalDir(env = process.env) {
  const explicit = typeof env.LIVEPAGE_DIR === 'string' ? env.LIVEPAGE_DIR.trim() : ''
  const home = typeof env.DSH_HOME === 'string' ? env.DSH_HOME.trim() : ''
  const selected = explicit || (home ? path.join(expandHome(home), 'livepages') : path.join(os.homedir(), '.dsh', 'livepages'))
  return path.resolve(expandHome(selected))
}

export function ensureStoreDir(root = globalDir()) {
  fs.mkdirSync(root, { recursive: true })
  const st = fs.lstatSync(root)
  if (st.isSymbolicLink() || !st.isDirectory()) throw Error('只允许本地普通目录：' + root)
  return root
}

export function readRegularFile(file, maxBytes = MAX_HTML_BYTES) {
  let st
  try { st = fs.lstatSync(file) } catch (e) { if (e.code === 'ENOENT') return null; throw e }
  if (!st.isFile() || st.size > maxBytes) return null
  const buf = fs.readFileSync(file)
  return buf.length <= maxBytes ? buf : null
}

export function listEntries(root = globalDir()) {
  let names
  try { names = fs.readdirSync(root) } catch (e) { if (e.code === 'ENOENT') return []; throw e }
  const out = []
  for (const name of names) {
    const m = name.match(FILE_RE)
    if (!m) continue
    let st
    try { st = fs.lstatSync(path.join(root, name)) } catch { continue }
    if (!st.isFile()) continue
    const entry = { name, base: m[1], n: Number(m[2]), size: st.size }
    // A work starts at V1. New versions, touches and restores must not reset it.
    if (entry.n === 1 && Number.isFinite(st.birthtimeMs) && st.birthtimeMs >= 1) entry.createdAt = Math.trunc(st.birthtimeMs)
    out.push(entry)
  }
  return out.sort((a, b) => a.name.localeCompare(b.name))
}

export function readHtml(name, root = globalDir()) {
  if (typeof name !== 'string' || !FILE_RE.test(name) || path.basename(name) !== name) {
    const err = Error('作品文件名无效')
    err.status = 400
    throw err
  }
  const buf = readRegularFile(path.join(root, name), MAX_HTML_BYTES)
  if (!buf) {
    const err = Error('文件不存在或超过 10 MiB')
    err.status = 404
    throw err
  }
  return { name, html: buf.toString('utf8'), size: buf.length }
}

export function readData(base, root = globalDir()) {
  if (typeof base !== 'string' || !NAME_RE.test(base)) {
    const err = Error('作品名无效')
    err.status = 400
    throw err
  }
  const buf = readRegularFile(path.join(root, base + '.data.json'), MAX_JSON_BYTES)
  if (!buf) {
    const err = Error('数据文件不存在或超过 256 KiB')
    err.status = 404
    throw err
  }
  try {
    return JSON.parse(buf.toString('utf8'))
  } catch {
    const err = Error('JSON 格式错误')
    err.status = 422
    throw err
  }
}
