const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const code = fs.readFileSync(path.join(__dirname, '../../src/client/sidebar-right.js'), 'utf8')

function loadModule(env = {}) {
  const store = new Map()
  const localStorage = {
    getItem: k => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: k => store.delete(k),
  }
  const ReactMock = {
    Fragment: Symbol('Fragment'),
    createElement: (type, props, ...children) => ({ type, props, children }),
    useRef: v => ({ current: v }),
    useState: v => [v, () => {}],
    useEffect: () => {},
  }
  const fn = new Function(
    'R', 'h', 'Icon', 'mount', 'localStorage', 'location', 'fetch', 'document',
    code + '\nreturn { SIDEBAR_PAGE_ID, SIDEBAR_PAGE_KIND, SIDEBAR_FILE_ID, SIDEBAR_FILE_KIND, parseLivePageAddress, createSidebarBindings, decideAutoOpenAction, livepageSidebar, initSidebarRight }'
  )
  return {
    store,
    mod: fn(
      ReactMock,
      ReactMock.createElement,
      () => null,
      env.mount || (() => ({ dispose() {} })),
      localStorage,
      { origin: 'http://localhost:3000' },
      env.fetch || (async () => ({ ok: true, json: async () => ({ ok: true, entries: [] }) })),
      env.document
    ),
  }
}

;(async () => {
  const { mod } = loadModule()

  // 1. parseLivePageAddress: matches *.livepage.html only, never plain *.html
  assert.deepEqual(
    mod.parseLivePageAddress('dsh-resource://file/session/s1/home/%E4%B8%9A%E7%BB%A9%E6%97%A5%E6%8A%A5.v3.livepage.html'),
    { base: '业绩日报', version: 3, filename: '业绩日报.v3.livepage.html' }
  )
  assert.deepEqual(
    mod.parseLivePageAddress('/Users/demo/.dsh/livepages/report_a.v12.livepage.html'),
    { base: 'report_a', version: 12, filename: 'report_a.v12.livepage.html' }
  )
  assert.deepEqual(
    mod.parseLivePageAddress('dsh-resource://file/session/s1/custom.livepage.html'),
    { base: 'custom', version: undefined, filename: 'custom.livepage.html' }
  )
  assert.equal(mod.parseLivePageAddress('dsh-resource://file/session/s1/index.html'), null)
  assert.equal(mod.parseLivePageAddress('dsh-resource://file/session/s1/README.md'), null)
  assert.equal(mod.parseLivePageAddress(''), null)

  // 2. decideAutoOpenAction: Option B rules
  assert.equal(
    mod.decideAutoOpenAction({ expanded: false, activeTab: undefined, activeBinding: null, base: '业绩日报' }),
    'auto-open'
  )
  assert.equal(
    mod.decideAutoOpenAction({
      expanded: true,
      activeTab: { id: 't1', kind: mod.SIDEBAR_PAGE_KIND, contentId: 'sidebar://page/livepage' },
      activeBinding: { base: '业绩日报' },
      base: '业绩日报',
    }),
    'update-in-place'
  )
  assert.equal(
    mod.decideAutoOpenAction({
      expanded: true,
      activeTab: { id: 't2', kind: mod.SIDEBAR_FILE_KIND, contentId: 'dsh-resource://file/session/s1/业绩日报.v2.livepage.html' },
      activeBinding: null,
      base: '业绩日报',
    }),
    'update-in-place'
  )
  assert.equal(
    mod.decideAutoOpenAction({
      expanded: true,
      activeTab: { id: 't3', kind: 'terminal', contentId: 'sidebar://page/terminal/1' },
      activeBinding: null,
      base: '业绩日报',
    }),
    'notify-only'
  )
  assert.equal(
    mod.decideAutoOpenAction({
      expanded: true,
      activeTab: { id: 't4', kind: mod.SIDEBAR_PAGE_KIND, contentId: 'sidebar://page/livepage' },
      activeBinding: { base: '发版检查板' },
      base: '业绩日报',
    }),
    'notify-only'
  )

  // 3. createSidebarBindings persistence, prune & subscription
  const bindings = mod.createSidebarBindings()
  let ticks = 0
  const unsub = bindings.subscribe(() => { ticks++ })
  bindings.set('s1', 't1', { base: '业绩日报', version: 3, title: '业绩日报', followLatest: true })
  assert.equal(ticks, 1)
  assert.equal(bindings.get('s1', 't1').base, '业绩日报')
  assert.equal(bindings.get('s1', 't1').version, 3)
  bindings.prune('s1', ['t2'])
  assert.equal(bindings.get('s1', 't1'), null)
  unsub()

  // 4. Optional injection: host WITHOUT sidebarRight degrades cleanly
  {
    const { mod: m2 } = loadModule()
    const injectCalls = []
    const oldCtx = {
      inject(deps, fn) { injectCalls.push(deps) },
    }
    m2.initSidebarRight(oldCtx)
    assert.equal(m2.livepageSidebar.isAvailable(), false)
    assert.equal(await m2.livepageSidebar.openInSidebar('业绩日报'), false)
    assert.deepEqual(injectCalls, [['layout'], ['sidebarRight', 'sidebarRightTabs']])
  }

  // 5. Full registration + BSB coexistence (no duplicate registerTab) + Option B auto-open
  {
    let listEntries = [{ name: '业绩日报.v3.livepage.html', size: 1200 }]
    const { mod: m3 } = loadModule({
      fetch: async () => ({ ok: true, json: async () => ({ ok: true, entries: listEntries }) }),
    })

    const registeredTabs = []
    const registeredSlots = []
    const openedTabs = []
    const bsbFileViewers = []
    const bsbTabs = []
    const disposers = []
    let expanded = false
    let activeTab = undefined
    let mountedSession = 's1'
    let sessionListener = null
    let draftCalls = []
    let selectedPanel = 'livepage'

    const subCtx = {
      effect(fn) {
        const d = fn()
        if (typeof d === 'function') disposers.push(d)
        return d
      },
      inject(deps, fn) {
        if (deps.includes('betterSidebar')) {
          fn({
            effect: f => { const d = f(); if (typeof d === 'function') disposers.push(d); return d },
            betterSidebar: {
              registerTab: cfg => { bsbTabs.push(cfg) },
              registerFileViewer: cfg => { bsbFileViewers.push(cfg); return () => {} },
            },
          })
        }
      },
      sidebarRightTabs: {
        register: def => { registeredTabs.push(def); return () => {} },
      },
      sidebarRight: {
        mounted: { getSnapshot: () => mountedSession, subscribe: () => () => {} },
        isExpanded: () => expanded,
        active: () => activeTab,
        openTab: (kind, opts) => { openedTabs.push({ kind, opts }); expanded = true },
      },
      slots: {
        inject: (name, fn) => fn(),
        register: (cfg, comp) => { registeredSlots.push({ cfg, comp }); return () => {} },
      },
    }

    const fullCtx = {
      inject(deps, fn) {
        if (deps.includes('layout')) {
          fn({
            effect: f => { const d = f(); if (typeof d === 'function') disposers.push(d); return d },
            layout: { selectPanel: id => { selectedPanel = id } },
          })
        }
        if (deps.includes('sidebarRight')) fn(subCtx)
      },
      sessions: {
        list: {
          getSnapshot: () => ({ byId: { s1: { updatedAt: 100 } } }),
          subscribe: fn => { sessionListener = fn; return () => {} },
        },
        using: async (id, opts, fn) => fn({ binding: { id } }),
      },
      conversation: {
        input: {
          requestDraftInitialization: (binding, opts) => {
            draftCalls.push({ binding, opts })
            return 'appended'
          },
        },
      },
    }

    m3.initSidebarRight(fullCtx)
    assert.equal(m3.livepageSidebar.isAvailable(), true)
    assert.equal(registeredTabs.length, 2)
    assert.equal(registeredTabs[0].id, m3.SIDEBAR_PAGE_ID)
    assert.equal(registeredTabs[0].guide[0].order, 60)
    assert.equal(registeredTabs[1].id, m3.SIDEBAR_FILE_ID)
    assert.deepEqual(registeredTabs[1].patterns, ['*.livepage.html'])
    assert.equal(registeredTabs[1].canOpen('dsh-resource://file/session/s1/a.v1.livepage.html'), true)
    assert.equal(registeredTabs[1].canOpen('dsh-resource://file/session/s1/a.html'), false)
    assert.equal(registeredSlots.length, 4) // body + title for both page & file types
    // BSB coexistence: only registerFileViewer, never duplicate registerTab
    assert.equal(bsbFileViewers.length, 1)
    assert.equal(bsbTabs.length, 0)

    // fillSessionDraft uses whenDraftExists: 'append'
    const draftRes = await m3.livepageSidebar.fillSessionDraft('s1', '/livepage 修改', new AbortController().signal)
    assert.equal(draftRes, 'appended')
    assert.equal(draftCalls.length, 1)
    assert.equal(draftCalls[0].opts.whenDraftExists, 'append')

    // Wait initial baseline check, then trigger V4 update while collapsed -> auto-open!
    await new Promise(r => setTimeout(r, 40))
    assert.equal(openedTabs.length, 0)
    listEntries = [
      { name: '业绩日报.v3.livepage.html', size: 1200 },
      { name: '业绩日报.v4.livepage.html', size: 1300 },
    ]
    sessionListener()
    await new Promise(r => setTimeout(r, 520))
    assert.equal(openedTabs.length, 1)
    assert.equal(openedTabs[0].kind, m3.SIDEBAR_PAGE_KIND)
    assert.equal(openedTabs[0].opts.params.base, '业绩日报')
    assert.equal(openedTabs[0].opts.params.version, 4)
    assert.equal(openedTabs[0].opts.params.prevVersion, 3)
    assert.equal(openedTabs[0].opts.params.fromAutoOpen, true)

    // Now sidebar is expanded and showing terminal -> V5 update must NOT steal focus!
    expanded = true
    activeTab = { id: 't-term', kind: 'terminal', contentId: 'sidebar://page/terminal/1' }
    listEntries = [
      ...listEntries,
      { name: '业绩日报.v5.livepage.html', size: 1400 },
    ]
    sessionListener()
    await new Promise(r => setTimeout(r, 520))
    assert.equal(openedTabs.length, 1) // still 1, never called openTab to steal focus!

    // openInMainPanel switches layout back to 'livepage'
    selectedPanel = null
    let receivedMain = null
    m3.livepageSidebar.onMainTarget(t => { receivedMain = t })
    m3.livepageSidebar.openInMainPanel('业绩日报', 5)
    assert.equal(selectedPanel, 'livepage')
    assert.deepEqual(receivedMain, { base: '业绩日报', version: 5 })

    // Cleanup all effects
    for (const d of disposers) d()
    assert.equal(m3.livepageSidebar.isAvailable(), false)
  }

  console.log('OK sidebar-right address matching, Option B auto-open/no-steal, bindings, legacy fallback, BSB non-duplicate coexistence, draft append')
})().catch(e => {
  console.error(e)
  process.exitCode = 1
})
