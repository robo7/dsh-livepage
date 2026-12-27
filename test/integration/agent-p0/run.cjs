// Starts a fresh test-only profile. Never run these probes against a user's profile.
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os')
const { execFileSync, spawn } = require('node:child_process')
const { setTimeout: delay } = require('node:timers/promises')
const flow = process.argv[3] === '--flow'
const sales = process.argv[3] === '--sales'
const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'lp-agent-web-'))
const dsh = fs.realpathSync(process.argv[2])
const modules = path.resolve(path.dirname(dsh), '../../..')
const sdk = fs.existsSync(path.join(path.dirname(dsh), '../node_modules/@deepseek-ai/dsh-llm'))
  ? path.resolve(path.dirname(dsh), '../node_modules')
  : modules
if (!fs.existsSync(path.join(sdk, '@deepseek-ai/dsh-llm/package.json')))
  throw Error('Pass a DSH npm installation bin.js')
fs.symlinkSync(sdk, path.join(root, 'node_modules'), 'junction')
const home = path.join(root, 'home')
fs.mkdirSync(home)
const env = {
  HOME: home,
  DSH_HOME: path.join(home, '.dsh'),
  PATH: path.dirname(process.execPath) + path.delimiter + process.env.PATH,
  LANG: 'en_US.UTF-8',
  CI: 'true',
}
const opts = { cwd: path.join(root, 'work'), env, encoding: 'utf8' }
console.log('Test directory', root)
const pkg = execFileSync(
  process.execPath,
  [path.join(__dirname, 'prepare.cjs'), root, flow ? 'flow' : sales ? 'sales' : 'probe'],
  {
    encoding: 'utf8',
  },
).trim()
console.log('DSH', execFileSync(process.execPath, [dsh, '--version'], opts).trim())
execFileSync(process.execPath, [dsh, 'plugin', '--profile', 'web', 'add', pkg, '--offline'], opts)
const log = path.join(root, 'web.log'),
  fd = fs.openSync(log, 'wx', 0o600)
const server = spawn(
  process.execPath,
  [
    dsh,
    '--profile',
    'web',
    '--patch',
    path.join(root, 'patch.yml'),
    '--no-open',
    '--host',
    '127.0.0.1',
    '--port',
    '0',
  ],
  { ...opts, stdio: ['ignore', fd, fd] },
)
fs.closeSync(fd)
function stop() {
  if (server.exitCode === null && !server.signalCode) server.kill('SIGINT')
}
process.once('SIGINT', stop)
process.once('SIGTERM', stop)
;(async () => {
  try {
    for (let i = 0; i < 100; i++) {
      if (server.exitCode !== null) throw Error('Server failed to launch, inspect private web.log')
      if (fs.readFileSync(log, 'utf8').includes('?token=')) break
      await delay(300)
    }
    execFileSync(
      process.execPath,
      [path.join(__dirname, flow ? 'flow.cjs' : sales ? 'sales.cjs' : 'browser.cjs'), root],
      {
        stdio: 'inherit',
        timeout: 180000,
      },
    )
  } finally {
    stop()
  }
})().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
