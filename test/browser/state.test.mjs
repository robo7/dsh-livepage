import assert from 'node:assert/strict'
import http from 'node:http'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
import { registerStateRoutes } from '../../server/state.mjs'
import { ShareRegistry, registerShareRoutes } from '../../server/share.mjs'
import { listEntries, readHtml } from '../../server/store.mjs'

const { chromium } = createRequire(import.meta.url)('../helpers/playwright-loader.cjs').loadPlaywright()

const checklistHtml = versionTag => `<!doctype html>
<html lang="zh-CN">
<head><meta charset="utf-8"><title>发版检查板</title></head>
<body>
  <h1 id="heading">发版检查板 ${versionTag}</h1>
  <div id="mode"></div>
  <label><input type="checkbox" id="c-api"> 接口兼容检查</label>
  <label><input type="checkbox" id="c-mobile"> 移动端回归</label>
  <label><input type="checkbox" id="c-rollback"> 回滚方案演练</label>
  <input type="text" id="note" placeholder="备注">
  <div id="count">0/3</div>
  <script>
    const boxes = ['c-api', 'c-mobile', 'c-rollback'].map(id => document.getElementById(id));
    const note = document.getElementById('note');
    const count = document.getElementById('count');
    const mode = document.getElementById('mode');
    mode.textContent = window.LivePage?.state ? (window.LivePage.state.readonly ? 'GUEST_READONLY' : 'OWNER_RW') : 'NO_STATE';
    function apply(s) {
      const checked = Array.isArray(s?.checked) ? s.checked : [];
      for (const b of boxes) b.checked = checked.includes(b.id);
      note.value = typeof s?.note === 'string' ? s.note : '';
      count.textContent = boxes.filter(b => b.checked).length + '/3';
    }
    async function persist() {
      const next = { checked: boxes.filter(b => b.checked).map(b => b.id), note: note.value };
      apply(next);
      if (window.LivePage?.state) await window.LivePage.state.set(next);
    }
    for (const b of boxes) b.addEventListener('change', () => { void persist(); });
    note.addEventListener('change', () => { void persist(); });
    if (window.LivePage?.state) {
      window.LivePage.state.subscribe(s => apply(s));
      window.LivePage.state.get().then(s => apply(s));
    }
  </script>
</body>
</html>`

const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lp-state-browser-'))
fs.writeFileSync(path.join(rootDir, '发版检查板.v1.livepage.html'), checklistHtml('V1'))
fs.writeFileSync(path.join(rootDir, '发版检查板.v2.livepage.html'), checklistHtml('V2'))

const registry = new ShareRegistry({ interfaces: () => [{ name: 'loopback', address: '127.0.0.1', mask: '255.0.0.0' }] })
const routeMap = new Map()
const disposers = []
const mockWebCtx = {
  connection: { requestRejection: req => (req.headers.cookie?.includes('lp-test=ok') ? undefined : 401) },
  webServer: { register: r => { routeMap.set(r.path, r); return () => routeMap.delete(r.path) } },
  effect: fn => { const stop = fn(); disposers.push(stop); return stop },
}
registerStateRoutes(mockWebCtx, { root: () => rootDir })
registerShareRoutes(mockWebCtx, { registry })

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1')
  const route = routeMap.get(url.pathname)
  if (route) { void route.handler(req, res); return }
  if (url.pathname === '/') {
    res.setHeader('set-cookie', 'lp-test=ok; Path=/; HttpOnly; SameSite=Strict')
    res.setHeader('content-type', 'text/html; charset=utf-8')
    res.end('<html><body><div id="app" style="height:860px"></div></body></html>')
    return
  }
  res.setHeader('content-type', 'application/json; charset=utf-8')
  if (url.pathname === '/livepage-api/list') {
    res.end(JSON.stringify({ ok: true, dir: rootDir, entries: listEntries(rootDir) }))
    return
  }
  if (url.pathname === '/livepage-api/file') {
    try {
      res.end(JSON.stringify({ ok: true, ...readHtml(url.searchParams.get('name'), rootDir) }))
    } catch (e) {
      res.statusCode = e.status || 404
      res.end(JSON.stringify({ ok: false, message: e.message }))
    }
    return
  }
  res.statusCode = 404
  res.end(JSON.stringify({ ok: false }))
})

let browser
try {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const origin = 'http://127.0.0.1:' + server.address().port

  browser = await chromium.launch({ channel: 'chrome' })
  const owner = await browser.newPage()
  const guest = await browser.newPage()
  owner.setDefaultTimeout(7000)
  guest.setDefaultTimeout(7000)
  owner.on('pageerror', e => console.error('OWNER PAGEERROR:', e.message))
  guest.on('pageerror', e => console.error('GUEST PAGEERROR:', e.message))

  await owner.goto(origin)
  const code = fs.readFileSync(new URL('../../client.js', import.meta.url), 'utf8')
  await owner.addScriptTag({ content: code.slice(code.indexOf('const sampleHTML='), code.lastIndexOf('return {inject:')) })
  await owner.evaluate(() => {
    mount(document.querySelector('#app'), {
      sessions: { list: { getSnapshot: () => ({ phase: 'ready', byId: {} }), subscribe: () => () => {} } },
      workspaces: { list: { getSnapshot: () => ({ items: [], archivedSessionIds: [] }), subscribe: () => () => {} } },
    })
  })

  // 1. Global livepage state persists to disk (.state/发版检查板.json) across reload and version switch.
  await owner.locator('.card-title', { hasText: '发版检查板' }).click()
  const frame = owner.frameLocator('#page')
  await frame.locator('#mode').getByText('OWNER_RW', { exact: true }).waitFor()
  const clickInOwner = async sel => { await frame.locator(sel).evaluate(e => e.click()) }
  await clickInOwner('#c-api')
  await clickInOwner('#c-mobile')
  await frame.locator('#note').evaluate(e => { e.value = '周四晚压测'; e.dispatchEvent(new Event('change', { bubbles: true })) })
  await frame.locator('#count').getByText('2/3', { exact: true }).waitFor()

  // Wait for disk persistence to complete.
  const statePath = path.join(rootDir, '.state', '发版检查板.json')
  for (let i = 0; i < 40 && !fs.existsSync(statePath); i++) await owner.waitForTimeout(50)
  const disk = JSON.parse(fs.readFileSync(statePath, 'utf8'))
  assert.deepEqual(disk.value, { checked: ['c-api', 'c-mobile'], note: '周四晚压测' })

  // Return to library and reopen -> state is restored from disk!
  await owner.locator('#back').click()
  await owner.locator('.card-title', { hasText: '发版检查板' }).click()
  await frame.locator('#count').getByText('2/3', { exact: true }).waitFor()
  assert.equal(await frame.locator('#note').inputValue(), '周四晚压测')

  // Switch from V2 to V1 -> shared base state still applies!
  await owner.locator('#versions').selectOption('1')
  await frame.locator('#heading').getByText('发版检查板 V1', { exact: true }).waitFor()
  await frame.locator('#count').getByText('2/3', { exact: true }).waitFor()
  await owner.locator('#back-latest').click()
  await frame.locator('#heading').getByText('发版检查板 V2', { exact: true }).waitFor()
  await frame.locator('#count').getByText('2/3', { exact: true }).waitFor()

  // 2. LAN share WITHOUT state (user unchecks #share-include-state): guest sees blank state.
  await owner.locator('#share').click()
  const stateOpt = owner.locator('#share-include-state')
  await stateOpt.waitFor()
  assert.equal(await stateOpt.isChecked(), true)
  assert.match(await owner.locator('#share-foreground').textContent(), /字段：checked、note/)
  await stateOpt.uncheck()
  assert.match(await owner.locator('#share-foreground').textContent(), /不发送已保存状态/)
  await owner.locator('#share-start').click()
  const blankUrl = await owner.locator('#share-url').inputValue()
  await guest.goto(blankUrl)
  const gFrame = guest.frameLocator('#lp-frame')
  await gFrame.locator('#mode').getByText('GUEST_READONLY', { exact: true }).waitFor()
  await gFrame.locator('#count').getByText('0/3', { exact: true }).waitFor()
  assert.equal(await gFrame.locator('#note').inputValue(), '')
  await owner.locator('#share-stop').click()
  await owner.locator('#share-start').waitFor()

  // 3. LAN share WITH state checked: guest sees owner's checkmarks & note, guest edits stay local,
  //    and subsequent owner updates push live to guest!
  assert.equal(await owner.locator('#share-include-state').isChecked(), true)
  await owner.locator('#share-start').click()
  const syncedUrl = await owner.locator('#share-url').inputValue()
  await owner.locator('#catbox .head button').click()

  await guest.goto(syncedUrl)
  await gFrame.locator('#mode').getByText('GUEST_READONLY', { exact: true }).waitFor()
  await gFrame.locator('#count').getByText('2/3', { exact: true }).waitFor()
  assert.equal(await gFrame.locator('#note').inputValue(), '周四晚压测')

  // Guest checks item #3 locally: UI responds in guest tab, but owner disk state stays at 2/3!
  await gFrame.locator('#c-rollback').check()
  await gFrame.locator('#count').getByText('3/3', { exact: true }).waitFor()
  assert.deepEqual(JSON.parse(fs.readFileSync(statePath, 'utf8')).value.checked, ['c-api', 'c-mobile'])

  // Owner updates note & checks item #3 -> guest receives live update via polling!
  await clickInOwner('#c-rollback')
  await frame.locator('#note').evaluate(e => { e.value = '全部就绪可发布'; e.dispatchEvent(new Event('change', { bubbles: true })) })
  for (let i = 0; i < 40; i++) {
    if (await gFrame.locator('#note').inputValue() === '全部就绪可发布') break
    await guest.waitForTimeout(150)
  }
  assert.equal(await gFrame.locator('#note').inputValue(), '全部就绪可发布')
  assert.equal(await gFrame.locator('#count').textContent(), '3/3')

  // 4. Clearing state from host menu while sharing clears disk AND pushes cleared state to guest.
  owner.once('dialog', d => d.accept())
  await owner.locator('#more-btn').click()
  await owner.locator('#menu-clear-state').click()
  await frame.locator('#count').getByText('0/3', { exact: true }).waitFor()
  assert.equal(fs.existsSync(statePath), false)
  for (let i = 0; i < 40; i++) {
    if (await gFrame.locator('#count').textContent() === '0/3') break
    await guest.waitForTimeout(150)
  }
  assert.equal(await gFrame.locator('#count').textContent(), '0/3')
  assert.equal(await gFrame.locator('#note').inputValue(), '')

  // Stop share and return to library.
  await owner.locator('#share').click()
  await owner.locator('#share-stop').click()
  await owner.locator('#catbox .head button').click()
  await owner.locator('#back').click()

  // 5. Local imported HTML uses browser IndexedDB fallback (no file written to global .state/).
  const localFile = path.join(rootDir, '本机清单.html')
  fs.writeFileSync(localFile, checklistHtml('LOCAL').replace('<title>发版检查板</title>', '<title>本机导入清单</title>'))
  await owner.locator('#upload').setInputFiles(localFile)
  await owner.locator('.card-title', { hasText: '本机导入清单' }).click()
  await frame.locator('#heading').getByText('发版检查板 LOCAL', { exact: true }).waitFor()
  await clickInOwner('#c-api')
  await frame.locator('#count').getByText('1/3', { exact: true }).waitFor()
  await owner.waitForTimeout(150)
  assert.equal(fs.existsSync(path.join(rootDir, '.state', '本机清单.json')), false)

  // Reopen imported page -> state restored from IndexedDB!
  await owner.locator('#back').click()
  await owner.locator('.card-title', { hasText: '本机导入清单' }).click()
  await frame.locator('#heading').getByText('发版检查板 LOCAL', { exact: true }).waitFor()
  await frame.locator('#count').getByText('1/3', { exact: true }).waitFor()

  // Clear local state via menu -> reloads to 0/3.
  owner.once('dialog', d => d.accept())
  await owner.locator('#more-btn').click()
  await owner.locator('#menu-clear-state').click()
  await frame.locator('#count').getByText('0/3', { exact: true }).waitFor()

  console.log('OK: global .state persistence, version carryover, LAN share opt-in/opt-out & live sync, guest isolation, clear state, local IndexedDB fallback')
} finally {
  await browser?.close()
  registry.dispose()
  for (const stop of disposers) stop()
  server.close()
  fs.rmSync(rootDir, { recursive: true, force: true })
}
