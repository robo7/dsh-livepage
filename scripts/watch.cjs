const fs = require('node:fs')
const path = require('node:path')
const { execFileSync } = require('node:child_process')

const root = path.resolve(__dirname, '..')
const buildScript = path.join(__dirname, 'build.cjs')
const once = process.argv.includes('--once')

function stamp() {
  const d = new Date()
  return [d.getHours(), d.getMinutes(), d.getSeconds()]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
}

let timer = null
let pendingReason = ''

function runBuild(reason) {
  const t0 = Date.now()
  try {
    execFileSync(process.execPath, [buildScript], { cwd: root, stdio: 'inherit' })
    const sizeKB = (fs.statSync(path.join(root, 'client.js')).size / 1024).toFixed(1)
    console.log(`[${stamp()}] 已重建 client.js (${sizeKB} KB, ${Date.now() - t0}ms)${reason ? ` ← ${reason}` : ''}`)
    return true
  } catch (err) {
    console.error(`[${stamp()}] 构建失败${reason ? ` (${reason})` : ''}:`, err?.message || err)
    return false
  }
}

const ok = runBuild('初始构建')
if (once) process.exit(ok ? 0 : 1)

function schedule(target) {
  pendingReason = target
  clearTimeout(timer)
  timer = setTimeout(() => {
    const reason = pendingReason
    pendingReason = ''
    runBuild(reason)
  }, 80)
}

const watchers = []
function addWatch(rel, recursive = false) {
  const abs = path.join(root, rel)
  if (!fs.existsSync(abs)) return
  const w = fs.watch(abs, { recursive }, (_event, filename) => {
    const label = filename ? path.join(rel, String(filename)) : rel
    if (label.endsWith('.swp') || label.endsWith('~') || label.includes('.DS_Store')) return
    schedule(label)
  })
  watchers.push(w)
}

addWatch('src', true)
addWatch('config', true)
addWatch('icon.svg', false)
addWatch('scripts/build.cjs', false)

console.log(`[${stamp()}] 正在监听 src/、config/、icon.svg，修改后自动重建 client.js（Ctrl+C 退出）`)

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    clearTimeout(timer)
    for (const w of watchers) w.close()
    process.exit(0)
  })
}
