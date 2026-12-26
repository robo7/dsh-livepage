// Browser regression: global list scanning, auto-refresh, JSON subscription and workspace independence.
const { loadPlaywright } = require('../helpers/playwright-loader.cjs')
const fs = require('node:fs'), assert = require('node:assert/strict')
const { chromium } = loadPlaywright()

async function waitFrameText(p, selector, expected) {
  const frame = p.frameLocator('#page')
  const loc = frame.locator(selector)
  await loc.waitFor({ timeout: 4000 })
  const start = Date.now()
  while (Date.now() - start < 4000) {
    if ((await loc.innerText()) === expected) return true
    await p.waitForTimeout(50)
  }
  return (await loc.innerText()) === expected
}

;(async () => {
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const p = await browser.newPage()
    await p.route('http://localhost/', r => r.fulfill({ contentType: 'text/html', body: '<div id="app" style="height:800px"></div>' }))
    await p.goto('http://localhost/')
    const code = fs.readFileSync(__dirname + '/../../client.js', 'utf8')
    await p.addScriptTag({ content: code.slice(code.indexOf('const sampleHTML='), code.lastIndexOf('return {inject:')) })

    const checks = await p.evaluate(async () => {
      const out = []
      const eq = (label, cond) => out.push({ label, ok: !!cond })
      const tick = async (ms = 80) => { await new Promise(r => setTimeout(r, ms)) }

      const html = (title, body = '') => `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title></head><body>${body}</body></html>`
      const jsonPage = `<!doctype html><html><head><title>跨项目数据</title></head><body><div id="out">none</div><script id="livepage" type="application/json">{"v":1,"source":"json"}<\/script><script>window.LivePage.subscribe(d=>{document.querySelector('#out').textContent=JSON.stringify(d)})<\/script></body></html>`
      let firstStamp = Date.parse('2025-04-08T12:34:56Z')
      const store = new Map([
        ['Alpha周报.v1.livepage.html', html('Alpha周报', 'a1')],
        ['Beta报表.v1.livepage.html', html('Beta报表', 'b1')],
      ])
      const jsonData = new Map([['跨项目数据', { value: 1 }]])
      let listCalls = 0, fileCalls = 0, dataCalls = 0, failList = false
      const FILE_RE = /^([-_\p{L}\d]{1,80})\.v([1-9]\d{0,6})\.livepage\.html$/u
      const enc = new TextEncoder()
      window.fetch = async (input) => {
        const u = new URL(String(input), location.origin)
        let payload, status = 200
        if (u.pathname === '/livepage-api/list') {
          listCalls++
          if (failList) { status = 500; payload = { ok: false, message: '模拟目录故障' } }
          else {
            const entries = [...store.keys()].filter(n => FILE_RE.test(n)).map(name => {
              const m = name.match(FILE_RE)
              return { name, base: m[1], n: +m[2], size: enc.encode(store.get(name)).length, createdAt: name==='Alpha周报.v1.livepage.html'?firstStamp:(+m[2]>1?firstStamp+86400000:undefined) }
            })
            entries.push({ name: '超大文件.v1.livepage.html', base: '超大文件', n: 1, size: 10*1024*1024+1 })
            payload = { ok: true, dir: '/Users/test/.dsh/livepages', entries }
          }
        } else if (u.pathname === '/livepage-api/file') {
          fileCalls++
          const name = u.searchParams.get('name')
          if (store.has(name)) payload = { ok: true, name, html: store.get(name) }
          else { status = 404; payload = { ok: false, message: '文件不存在' } }
        } else if (u.pathname === '/livepage-api/data') {
          dataCalls++
          const base = u.searchParams.get('base')
          if (jsonData.has(base)) payload = { ok: true, value: jsonData.get(base) }
          else { status = 404; payload = { ok: false, message: '数据文件不存在或超过 256 KiB' } }
        } else { status = 404; payload = { ok: false } }
        return new Response(JSON.stringify(payload), { status, headers: { 'content-type': 'application/json' } })
      }

      const timers5s = []
      const origSetInterval = window.setInterval.bind(window)
      window.setInterval = (fn, delay, ...rest) => {
        if (delay === 5000) timers5s.push(fn)
        return origSetInterval(fn, delay, ...rest)
      }

      const wsListeners = []
      const wsSnap = { items: [{ workspaceId: 'w1', title: '项目一', path: '/p1', sessionIds: ['s1'] }, { workspaceId: 'w2', title: '项目二', path: '/p2', sessionIds: ['s2'] }], archivedSessionIds: [] }
      const ctx = {
        workspaces: { list: { getSnapshot: () => wsSnap, subscribe: fn => { wsListeners.push(fn); return () => {} } } },
        sessions: { list: { getSnapshot: () => ({ byId: {} }), subscribe: () => () => {} } },
        uiWorkspace: { openSession: () => {} },
      }

      const host = document.querySelector('#app')
      const stop = mount(host, ctx)
      const root = host.shadowRoot, $ = s => root.querySelector(s), $$ = s => [...root.querySelectorAll(s)]
      const titles = () => $$('.card-title').map(n => n.textContent)
      await tick(150)

      eq('no project select element', !$('#ws'))
      eq('global directory badge omitted from list', !$('#global-dir') && !$('#global-dir-name'))
      eq('list sync tooltip retains rules but omits absolute path', $('#sync-tip').textContent.includes('全局目录') && !$('#sync-tip').textContent.includes('/Users/test/.dsh/livepages'))
      eq('cards from multiple project names shown together', titles().includes('Alpha周报') && titles().includes('Beta报表') && titles().includes('工作统计') && titles().includes('活页灵感中心'))
      eq('create and import enabled without workspace', !$('#create').disabled && !$('#import').disabled)
      eq('import icon points into tray', $('#import svg path').getAttribute('d').startsWith('M12 4v11.5'))
      let capturedPrompt
      window.newChat=async (_ctx,_workspace,prompt)=>{ capturedPrompt=prompt }
      $('#create').click()
      await tick(30)
      eq('create prefills only the skill and requested text with trailing space', capturedPrompt==='/livepage 我想创建一个活页，关于 ')

      const article = name => $$('.card').find(c => c.querySelector('.card-title').textContent === name)
      const cardTime = name => article(name)?.querySelector('.card-created time')?.dateTime
      eq('V1 birth stamp shown as a machine-readable local date', cardTime('Alpha周报') === new Date(firstStamp).toISOString() && /创建时间 \d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(article('Alpha周报').querySelector('.card-created').textContent))
      eq('old hosts do not acquire a fake date', article('Beta报表').querySelector('.card-created').textContent==='创建时间 未记录')
      eq('bundled sample dates are stable', cardTime('工作统计')==='2026-12-24T03:45:03.637Z' && cardTime('活页灵感中心')==='2026-12-24T06:02:19.418Z')
      $('#view-list').click()
      eq('creation stamp visible in row view', $('#cards').classList.contains('rows') && article('Alpha周报').querySelector('.card-created time').getBoundingClientRect().width>0)
      $('#view-grid').click()
      eq('grid hides timestamps without reserving space', $$('.card-created').every(el => !el.getClientRects().length))
      firstStamp+=60000
      for (const fn of timers5s) fn()
      await tick(120)
      eq('date-only change reaches the card without a manual refresh', cardTime('Alpha周报')===new Date(firstStamp).toISOString())
      const alphaIframe = $$('.card').find(c => c.querySelector('.card-title').textContent === 'Alpha周报').querySelector('iframe')
      failList = true
      $('#refresh').click()
      await tick(100)
      eq('failed list fetch keeps existing catalog', $('#sync-text').textContent === '读取失败' && titles().includes('Alpha周报'))
      failList = false

      // Refreshing with unchanged content keeps existing preview iframes untouched.
      $('#refresh').click()
      await tick(150)
      eq('unchanged catalog does not remount preview iframe', $$('.card').find(c => c.querySelector('.card-title').textContent === 'Alpha周报').querySelector('iframe') === alphaIframe)

      // New file appears via the 5s auto-refresh timer callback without clicking refresh.
      store.set('跨项目数据.v1.livepage.html', jsonPage)
      for (const fn of timers5s) fn()
      await tick(150)
      eq('auto timer collects newly created global livepage', titles().includes('跨项目数据'))
      eq('oversized entry skipped and reported', $('#sync-text').textContent.includes('1 项跳过'))

      // Unchanged latest files are not re-fetched when a sibling changes.
      store.set('Alpha周报.v1.livepage.html', html('Alpha周报', 'a1-updated-longer'))
      $('#refresh').click()
      await tick(150)
      eq('changed file is reloaded', titles().includes('Alpha周报'))

      // Workspace snapshot changes do not clear global catalog.
      for (const fn of wsListeners) fn()
      await tick(50)
      eq('workspace list change does not clear global list', titles().includes('Alpha周报') && titles().includes('跨项目数据'))

      // Open JSON livepage and subscribe to global JSON data endpoint.
      $$('.card').find(c => c.querySelector('.card-title').textContent === '跨项目数据').click()
      await tick(50)
      eq('json detail auth prompt mentions global data file', $('#auth-msg').textContent.includes('.data.json') && $('#lib').hidden && !$('#viewer').hidden)
      eq('detail file info still uses the real global directory', $('#file-info-pop').textContent.startsWith('/Users/test/.dsh/livepages/跨项目数据.v1.livepage.html'))
      $('#connect').click()
      const subscribed = () => $('#live-capsule-text').textContent.startsWith('已订阅')
      for (let i = 0; i < 80 && !subscribed(); i++) await tick(50)
      eq('live capsule shows subscribed', subscribed())

      window.__t = {
        setJson: v => jsonData.set('跨项目数据', v),
        getDataCalls: () => dataCalls,
        async testVersions() {
          $('#back').click()
          await tick(100)
          store.set('Alpha周报.v2.livepage.html', html('Alpha周报V2', 'a2'))
          $('#refresh').click()
          await tick(120)
          const stableCreation=cardTime('Alpha周报V2')===new Date(firstStamp).toISOString()
          $$('.card').find(c => c.querySelector('.card-title').textContent === 'Alpha周报V2').click()
          await tick(80)
          const sel = $('#versions')
          const twoVersions = !sel.hidden && sel.options.length === 2
          sel.selectedIndex = 1
          sel.dispatchEvent(new Event('change'))
          await tick(150)
          return [
            { label: 'a new version keeps the original work creation time', ok: stableCreation },
            { label: 'version dropdown shows V2 and V1', ok: twoVersions },
            { label: 'switching to V1 loads historical HTML from global API', ok: $('#title').textContent === 'Alpha周报' && !$('#history-banner').hidden },
          ]
        },
      }
      return out
    })

    assert(await waitFrameText(p, '#out', '{"value":1}'), 'initial JSON data delivered into sandboxed iframe')
    await p.evaluate(() => window.__t.setJson({ value: 42 }))
    const beforeRetry = await p.evaluate(() => window.__t.getDataCalls())
    await p.locator('#live-capsule').click()
    await p.locator('#pop-retry').click()
    assert(await waitFrameText(p, '#out', '{"value":42}'), 'updated global JSON data refreshes live page')
    assert((await p.evaluate(() => window.__t.getDataCalls())) > beforeRetry, 'manual retry fetched global data again')

    for (const c of await p.evaluate(() => window.__t.testVersions())) checks.push(c)

    // Open the real More menu and export the selected historical version.
    await p.locator('#more-btn').click()
    const exportButton = p.getByRole('button', { name: '导出 HTML', exact: true })
    await exportButton.waitFor({ state: 'visible' })
    const exportPath = await exportButton.locator('svg path').getAttribute('d')
    const importPath = await p.locator('#import svg path').getAttribute('d')
    checks.push({ label: 'export arrow points out of the tray; import still points into it', ok: exportPath.startsWith('M12 15.5V4') && importPath.startsWith('M12 4v11.5') })
    const [download] = await Promise.all([p.waitForEvent('download'), exportButton.click()])
    const content = fs.readFileSync(await download.path(), 'utf8')
    checks.push({ label: 'export retains the selected HTML filename and contents', ok: download.suggestedFilename() === 'Alpha周报.v1.livepage.html' && content === '<!doctype html><html><head><meta charset="utf-8"><title>Alpha周报</title></head><body>a1-updated-longer</body></html>' })

    for (const c of checks) assert(c.ok, 'FAILED: ' + c.label)
    console.log('OK', checks.length + 3, 'global scan, auto-refresh, JSON subscription and version assertions')
  } finally { await browser.close() }
})().catch(e => { console.error(e); process.exitCode = 1 })
