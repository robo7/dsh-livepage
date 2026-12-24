const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

function candidates() {
  const list = []
  if (process.env.PLAYWRIGHT_CORE) list.push(process.env.PLAYWRIGHT_CORE)
  const npx = path.join(os.homedir(), '.npm', '_npx')
  try {
    for (const d of fs.readdirSync(npx)) list.push(path.join(npx, d, 'node_modules', 'playwright-core'))
  } catch {}
  list.push(
    path.join(os.homedir(), '.cache', 'codex-runtimes', 'codex-primary-runtime', 'dependencies', 'node', 'node_modules', 'playwright-core'),
    path.join(os.homedir(), '.dsh', 'profiles', 'web', 'node_modules', 'playwright-core'),
  )
  return list
}

function loadPlaywright() {
  for (const dir of candidates()) {
    try {
      if (fs.existsSync(path.join(dir, 'package.json'))) return require(dir)
    } catch {}
  }
  return require('playwright-core')
}

module.exports = { loadPlaywright }
