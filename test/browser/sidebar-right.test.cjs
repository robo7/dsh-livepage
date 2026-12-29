// Browser regression: right-sidebar compact mode, switcher, in-session edit draft, Option B auto-update, missing state, Esc behavior, and main<->sidebar handoff.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const { loadPlaywright } = require('../helpers/playwright-loader.cjs')
const { chromium } = loadPlaywright()

;(async () => {
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 800 } })
    p.setDefaultTimeout(8000)
    await p.route('http://localhost/', r => r.fulfill({
      contentType: 'text/html',
      body: '<div id="main-app" style="width:760px;height:760px;display:inline-block"></div><div id="side-app" style="width:460px;height:760px;display:inline-block"></div>',
    }))
    await p.goto('http://localhost/')
    const code = fs.readFileSync(__dirname + '/../../client.js', 'utf8')
    await p.addScriptTag({ content: code.slice(code.indexOf('const sampleHTML='), code.lastIndexOf('return {inject:')) })

    const v1Html = '<!doctype html><html><head><meta charset="utf-8"><title>业绩日报</title></head><body><h1>业绩日报 V1</h1></body></html>'
    const v2Html = '<!doctype html><html><head><meta charset="utf-8"><title>业绩日报</title></head><body><h1>业绩日报 V2</h1></body></html>'
    const v3Html = '<!doctype html><html><head><meta charset="utf-8"><title>业绩日报</title></head><body><h1>业绩日报 V3</h1></body></html>'
    const otherHtml = '<!doctype html><html><head><meta charset="utf-8"><title>发版检查板</title></head><body><h1>发版检查板 V1</h1></body></html>'

    await p.evaluate(({ v1Html, v2Html, v3Html, otherHtml }) => {
      window.__store = new Map([
        ['业绩日报.v1.livepage.html', v1Html],
        ['业绩日报.v2.livepage.html', v2Html],
        ['发版检查板.v1.livepage.html', otherHtml],
      ])
      window.__v3Html = v3Html
      const enc = new TextEncoder()
      window.fetch = async input => {
        const u = new URL(String(input), location.origin)
        let payload, status = 200
        if (u.pathname === '/livepage-api/list') {
          payload = {
            ok: true,
            dir: '/Users/test/.dsh/livepages',
            entries: [...window.__store.keys()].map(name => ({ name, size: enc.encode(window.__store.get(name)).length })),
          }
        } else if (u.pathname === '/livepage-api/file') {
          const name = u.searchParams.get('name')
          if (!window.__store.has(name)) { status = 404; payload = { ok: false, message: 'not found' } }
          else payload = { ok: true, name, html: window.__store.get(name) }
        } else if (u.pathname === '/livepage-api/shares') {
          payload = { ok: true, shares: [], networks: [] }
        } else if (u.pathname === '/livepage-api/state') {
          payload = { ok: true, exists: false, data: null }
        } else {
          status = 404
          payload = { ok: false, message: 'not found' }
        }
        return new Response(JSON.stringify(payload), { status, headers: { 'content-type': 'application/json' } })
      }

      window.__openedSidebar = []
      window.__draftCalls = []
      window.__selectedPanels = []
      window.__stateEvents = []

      const fakeCtx = {
        sessions: {
          list: { getSnapshot: () => ({ phase: 'ready', byId: { s1: { updatedAt: 100 } }, ids: ['s1'] }), subscribe: () => () => {} },
          using: async (id, opts, fn) => fn({ binding: { id } }),
        },
        workspaces: { list: { getSnapshot: () => ({ phase: 'ready', items: [{ workspaceId: 'w1', sessionIds: ['s1'] }] }), subscribe: () => () => {} } },
        conversation: {
          input: {
            requestDraftInitialization: (binding, opts) => {
              window.__draftCalls.push({ binding, opts })
              return 'applied'
            },
          },
        },
        uiWorkspace: { openSession: () => {} },
        remote: { skills: { list: async () => ({ ok: true, value: { skills: [{ name: 'livepage' }] } }) } },
      }

      // Wire livepageSidebar to mock host
      livepageSidebar._ctx = fakeCtx
      livepageSidebar._layout = { selectPanel: id => window.__selectedPanels.push(id) }
      livepageSidebar._sub = {
        sidebarRightTabs: {},
        sidebarRight: {
          mounted: { getSnapshot: () => 's1', subscribe: () => () => {} },
          isExpanded: () => true,
          openTab: (kind, opts) => window.__openedSidebar.push({ kind, opts }),
        },
      }

      window.__mainDispose = mount(document.getElementById('main-app'), fakeCtx)
      window.__sideCtrl = mount(document.getElementById('side-app'), fakeCtx, {
        mode: 'sidebar',
        sessionId: 's1',
        tabId: 'tab-1',
        initialTarget: { base: '业绩日报', version: 2 },
        visible: true,
        onStateChange: st => window.__stateEvents.push(st),
      })
    }, { v1Html, v2Html, v3Html, otherHtml })

    // 1. Sidebar opens initial target directly in compact single-page mode
    await p.waitForFunction(() => {
      const sr = document.getElementById('side-app').shadowRoot
      return sr && !sr.querySelector('#viewer').hidden && sr.querySelector('#sb-switch-label').textContent === '业绩日报'
    })
    const sideState = await p.evaluate(() => {
      const el = document.getElementById('side-app')
      const sr = el.shadowRoot
      return {
        hasAttr: el.hasAttribute('data-sidebar'),
        editText: sr.querySelector('#edit span').textContent,
        fullHidden: getComputedStyle(sr.querySelector('#full')).display === 'none',
        openMainVisible: !sr.querySelector('#sb-open-main').hidden,
        lastEvent: window.__stateEvents[window.__stateEvents.length - 1],
      }
    })
    assert.equal(sideState.hasAttr, true)
    assert.equal(sideState.editText, '改此页')
    assert.equal(sideState.fullHidden, true)
    assert.equal(sideState.openMainVisible, true)
    assert.equal(sideState.lastEvent.base, '业绩日报')
    assert.equal(sideState.lastEvent.version, 2)

    // 2. Click "改此页" in sidebar fills current session draft with whenDraftExists:'append'
    await p.evaluate(() => document.getElementById('side-app').shadowRoot.querySelector('#edit').click())
    await p.waitForFunction(() => window.__draftCalls.length === 1)
    const draftCall = await p.evaluate(() => window.__draftCalls[0])
    assert.equal(draftCall.binding.id, 's1')
    assert.equal(draftCall.opts.whenDraftExists, 'append')
    assert.match(draftCall.opts.prompt, /业绩日报/)

    // 3. Auto-update to V3 while viewing latest V2 -> auto-switches and shows revert banner
    await p.evaluate(() => {
      window.__store.set('业绩日报.v3.livepage.html', window.__v3Html)
      livepageSidebar.emitCatalogChanged({ updated: [{ base: '业绩日报', prevVersion: 2, nextVersion: 3 }] })
    })
    await p.waitForFunction(() => {
      const sr = document.getElementById('side-app').shadowRoot
      return !sr.querySelector('#auto-update-banner').hidden && sr.querySelector('#auto-update-msg').textContent.includes('V3')
    })
    const revertText = await p.evaluate(() => document.getElementById('side-app').shadowRoot.querySelector('#auto-update-revert').textContent)
    assert.equal(revertText, '回看 V2')

    // 4. Open source view in sidebar via More menu, then Esc closes source view ONLY (stays on viewer!)
    await p.evaluate(() => {
      const sr = document.getElementById('side-app').shadowRoot
      sr.querySelector('#more-btn').click()
      sr.querySelector('#menu-source').click()
    })
    await p.waitForFunction(() => !document.getElementById('side-app').shadowRoot.querySelector('#source-view').hidden)
    await p.keyboard.press('Escape')
    await p.waitForFunction(() => document.getElementById('side-app').shadowRoot.querySelector('#source-view').hidden)
    // Pressing Esc again must NOT exit viewer in sidebar mode
    await p.keyboard.press('Escape')
    const stillViewer = await p.evaluate(() => !document.getElementById('side-app').shadowRoot.querySelector('#viewer').hidden)
    assert.equal(stillViewer, true)

    // 5. Switcher popover switches to another LivePage
    await p.evaluate(() => {
      const sr = document.getElementById('side-app').shadowRoot
      sr.querySelector('#sb-switch-btn').click()
    })
    await p.waitForFunction(() => document.getElementById('side-app').shadowRoot.querySelectorAll('#sb-switch-list [data-sb-pick]').length >= 2)
    await p.evaluate(() => {
      const sr = document.getElementById('side-app').shadowRoot
      const btn = [...sr.querySelectorAll('#sb-switch-list [data-sb-pick]')].find(b => b.textContent.includes('发版检查板'))
      btn.click()
    })
    await p.waitForFunction(() => document.getElementById('side-app').shadowRoot.querySelector('#sb-switch-label').textContent === '发版检查板')

    // 6. Click "在主视图打开" hands off to main panel & opens that page
    await p.evaluate(() => document.getElementById('side-app').shadowRoot.querySelector('#sb-open-main').click())
    await p.waitForFunction(() => {
      const mr = document.getElementById('main-app').shadowRoot
      return !mr.querySelector('#viewer').hidden && mr.querySelector('#title').textContent === '发版检查板'
    })
    const mainHandoff = await p.evaluate(() => {
      const mr = document.getElementById('main-app').shadowRoot
      return {
        selectedPanels: window.__selectedPanels,
        openSidebarVisible: !mr.querySelector('#open-sidebar').hidden,
      }
    })
    assert.equal(mainHandoff.selectedPanels.includes('livepage'), true)
    assert.equal(mainHandoff.openSidebarVisible, true)

    // 7. Click "侧栏打开" in main panel requests openTab on right sidebar
    await p.evaluate(() => document.getElementById('main-app').shadowRoot.querySelector('#open-sidebar').click())
    await p.waitForFunction(() => window.__openedSidebar.length === 1)
    assert.equal(await p.evaluate(() => window.__openedSidebar[0].opts.params.base), '发版检查板')

    // 8. Missing page empty state in sidebar
    await p.evaluate(() => window.__sideCtrl.navigateTo({ base: '已被删除的活页' }))
    await p.waitForFunction(() => !document.getElementById('side-app').shadowRoot.querySelector('#sidebar-missing').hidden)
    const missingMsg = await p.evaluate(() => document.getElementById('side-app').shadowRoot.querySelector('#sidebar-missing-msg').textContent)
    assert.match(missingMsg, /已被删除的活页/)

    // Clicking "选择其他活页" returns to compact picker list
    await p.evaluate(() => document.getElementById('side-app').shadowRoot.querySelector('#sidebar-pick-other').click())
    await p.waitForFunction(() => !document.getElementById('side-app').shadowRoot.querySelector('#lib').hidden)

    console.log('OK browser sidebar-right compact mode, switcher, in-session draft, auto-update V2->V3, Esc guard, main<->sidebar handoff, missing state')
  } finally {
    await browser.close()
  }
})().catch(e => {
  console.error(e)
  process.exitCode = 1
})
