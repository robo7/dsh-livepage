const fs = require('node:fs'),
  path = require('node:path'),
  crypto = require('node:crypto'),
  { execFileSync } = require('node:child_process')
const dir = path.resolve(process.argv[2])
const src = path.resolve(__dirname, '../../..')
if (
  path.dirname(fs.realpathSync(dir)) !== fs.realpathSync(require('node:os').tmpdir()) ||
  !path.basename(dir).startsWith('lp-agent-web-')
)
  throw Error('Use a fresh temporary directory')
const stage = fs.mkdtempSync(path.join(dir, 'pack-'))
fs.mkdirSync(path.join(dir, 'work'), { recursive: true })
const token = 'LP_REAL_FILE_' + crypto.randomBytes(6).toString('hex')
fs.writeFileSync(path.join(dir, 'work/fixture.txt'), token + '\n')
fs.copyFileSync(path.join(__dirname, 'fixture.mjs'), path.join(dir, 'fixture.mjs'))
require('../../helpers/stage-test-package.cjs')(src, stage)
if (process.argv[3] === 'flow') {
  fs.mkdirSync(path.join(dir, 'home/.dsh/livepages'), { recursive: true })
  for (const f of ['sales.html', 'sales.mjs'])
    if (fs.existsSync(path.join(stage, 'skill', f))) throw Error('Business template leaked into plugin')
  fs.copyFileSync(path.join(__dirname, 'sales-fixture.mjs'), path.join(dir, 'sales-fixture.mjs'))
  fs.copyFileSync(
    path.join(__dirname, '../../../examples/华南区经营分析.v1.livepage.html'),
    path.join(dir, 'workbook-fixture.html'),
  )
  fs.copyFileSync(path.join(__dirname, 'flow.mjs'), path.join(dir, 'flow.mjs'))
  fs.copyFileSync(path.join(__dirname, 'summary.py'), path.join(dir, 'work/summary.py'))
  fs.copyFileSync(
    path.join(__dirname, '../../../examples/华南区经营明细-11月.xlsx'),
    path.join(dir, 'work/11.xlsx'),
  )
} else if (process.argv[3] === 'sales') {
  const pages = path.join(dir, 'home/.dsh/livepages')
  fs.mkdirSync(pages, { recursive: true })
  const file = '华南区经营分析.v1.livepage.html'
  const draft = path.join(dir, 'sales.tmp')
  fs.copyFileSync(path.join(__dirname, '../../../examples', file), draft)
  execFileSync(process.execPath, [path.join(stage, 'skill/manage.mjs'), 'create', '华南区经营分析', draft], {
    env: { ...process.env, LIVEPAGE_DIR: pages },
  })
} else {
  const manifest = path.join(stage, 'package.json')
  const pkgInfo = JSON.parse(fs.readFileSync(manifest, 'utf8'))
  pkgInfo.dsh.client.inject.push('@deepseek-ai/dsh-api-remote-access')
  fs.writeFileSync(manifest, JSON.stringify(pkgInfo, null, 2))
  const base = fs.readFileSync(path.join(src, 'client.js'), 'utf8')
  const probe = fs
    .readFileSync(path.join(__dirname, 'panel.js'), 'utf8')
    .replaceAll('__TEST_WORK__', JSON.stringify(path.join(dir, 'work')))
  if (!base.includes('const mountPanel=el=>mount(el,ctx)')) throw Error('Unexpected LivePage bundle')
  const modified = base
    .replace('function apply(ctx){', () => probe + '\nfunction apply(ctx){')
    .replace(
      'const mountPanel=el=>mount(el,ctx)',
      'const install=installProbe(ctx);const mountPanel=el=>{const stop=mount(el,ctx);const clear=install(el);return ()=>{clear();stop()}}',
    )
    .replace(
      "'remote','remote.skills','remote.session'",
      "'remote','remote.skills','remote.session','remote.workspace','remoteAccess'",
    )
  new Function(modified)
  fs.writeFileSync(path.join(stage, 'client.js'), modified)
}
const pkg = execFileSync(
  'npm',
  ['pack', '--ignore-scripts', '--cache', path.join(dir, 'cache'), '--silent'],
  { cwd: stage, encoding: 'utf8' },
).trim()
fs.writeFileSync(
  path.join(dir, 'patch.yml'),
  [
    ...(process.argv[3] === 'flow'
      ? [
          '- id: sandbox-policy',
          '  name: "@deepseek-ai/dsh-sandbox-policy"',
          '  config:',
          '    mode: workspace-write',
          '    workspaceRoot: ' + JSON.stringify(path.join(dir, 'work')),
          '    additionalWritableRoots: ' + JSON.stringify([path.join(dir, 'home/.dsh/livepages')]),
        ]
      : []),
    '- insert:',
    '    - id: livepage-p0-fixture',
    '      name: ' + JSON.stringify(path.join(dir, 'fixture.mjs')),
    '- id: agent-default-model',
    '  name: "@deepseek-ai/dsh-agent-default-model"',
    '  config:',
    '    provider: lpprobe',
    '    model: fixture',
    '',
  ].join('\n'),
)
console.log(path.join(stage, pkg))
