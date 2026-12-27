// Stage an isolated copy of the public package for the official DSH installer.
const fs = require('node:fs')
const path = require('node:path')
module.exports = (source, target) => {
  fs.mkdirSync(target, { recursive: true })
  const files = ['package.json', 'package-lock.json', 'index.js', 'client.js', 'cordis.patch.yml',
    'icon.svg', 'config', 'locale', 'skill', 'server', 'scripts', 'src']
  for (const file of files) fs.cpSync(path.join(source, file), path.join(target, file), { recursive: true })
  const pkg = JSON.parse(fs.readFileSync(path.join(source, 'package.json'), 'utf8'))
  for (const dep of pkg.bundledDependencies || []) {
    const from = fs.realpathSync(path.join(source, 'node_modules', dep))
    const to = path.join(target, 'node_modules', dep)
    fs.mkdirSync(path.dirname(to), { recursive: true })
    fs.cpSync(from, to, { recursive: true })
  }
}
