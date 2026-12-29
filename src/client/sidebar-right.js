// Right-sidebar integration for DSH Web (optional progressive enhancement).
// Coexists cleanly with native sidebar tabs and dsh-better-sidebar (BSB).
const SIDEBAR_PAGE_ID = 'dsh-livepage:sidebar'
const SIDEBAR_PAGE_KIND = 'livepage'
const SIDEBAR_FILE_ID = 'dsh-livepage:file'
const SIDEBAR_FILE_KIND = 'livepage-file'
const SIDEBAR_PATTERN = /^([-_\p{L}\d]{1,80})\.v([1-9]\d{0,6})\.livepage\.html$/u

function parseLivePageAddress(raw) {
  if (typeof raw !== 'string' || !raw) return null
  let pathname = raw
  try {
    if (/^[a-z][a-z0-9+.-]*:/i.test(raw)) pathname = new URL(raw).pathname
  } catch {}
  const seg = pathname.replace(/\\/g, '/').split('/').filter(Boolean).pop() || ''
  let filename = seg
  try { filename = decodeURIComponent(seg) } catch {}
  if (!/\.livepage\.html$/i.test(filename)) return null
  const m = filename.match(SIDEBAR_PATTERN)
  if (m) return { base: m[1], version: +m[2], filename }
  const bare = filename.replace(/\.livepage\.html$/i, '')
  return bare ? { base: bare, version: undefined, filename } : null
}

function createSidebarBindings() {
  const key = () => 'livepage:v1:' + (typeof location !== 'undefined' ? location.origin : 'local') + ':sidebar-tabs'
  const readAll = () => {
    try {
      const parsed = JSON.parse(localStorage.getItem(key()) || '{}')
      return parsed && typeof parsed === 'object' ? parsed : {}
    } catch { return {} }
  }
  const writeAll = map => {
    try { localStorage.setItem(key(), JSON.stringify(map)) } catch {}
  }
  const slotKey = (sessionId, tabId) => `${sessionId || ''}:${tabId || ''}`
  const listeners = new Set()
  const notify = () => { for (const fn of listeners) { try { fn() } catch {} } }
  return {
    get(sessionId, tabId) {
      const k = slotKey(sessionId, tabId)
      const entry = readAll()[k]
      return entry && typeof entry === 'object' ? entry : null
    },
    set(sessionId, tabId, info) {
      if (!sessionId || !tabId) return
      const all = readAll()
      const k = slotKey(sessionId, tabId)
      if (!info) delete all[k]
      else all[k] = { base: info.base || null, version: info.version || null, title: info.title || '', followLatest: info.followLatest !== false, updatedAt: Date.now() }
      // Bound persisted entries to avoid unbounded localStorage growth.
      const keys = Object.keys(all)
      if (keys.length > 80) {
        keys.sort((a, b) => (all[a]?.updatedAt || 0) - (all[b]?.updatedAt || 0))
        for (const old of keys.slice(0, keys.length - 80)) delete all[old]
      }
      writeAll(all)
      notify()
    },
    prune(sessionId, validTabIds) {
      if (!sessionId || !Array.isArray(validTabIds)) return
      const valid = new Set(validTabIds)
      const all = readAll()
      const prefix = sessionId + ':'
      let changed = false
      for (const k of Object.keys(all)) {
        if (k.startsWith(prefix) && !valid.has(k.slice(prefix.length))) {
          delete all[k]
          changed = true
        }
      }
      if (changed) { writeAll(all); notify() }
    },
    subscribe(fn) {
      listeners.add(fn)
      return () => { listeners.delete(fn) }
    },
  }
}

function showFloatingNotice(text, actionLabel, onAction) {
  if (typeof document === 'undefined' || !document.body) return
  let host = document.getElementById('dsh-livepage-global-toast')
  if (!host) {
    host = document.createElement('div')
    host.id = 'dsh-livepage-global-toast'
    host.style.cssText = 'position:fixed;bottom:20px;left:50%;transform:translateX(-50%);z-index:99999;pointer-events:none;'
    document.body.appendChild(host)
  }
  const root = host.shadowRoot || host.attachShadow({ mode: 'open' })
  clearTimeout(host._timer)
  root.innerHTML = `<style>
    .t{pointer-events:auto;display:inline-flex;align-items:center;gap:10px;padding:9px 14px;border-radius:10px;background:#132433;color:#f4f7f9;font:13px/1.4 -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;box-shadow:0 12px 32px -6px rgba(10,22,36,.32),0 0 0 1px rgba(255,255,255,.1)}
    button{cursor:pointer;border:0;border-radius:6px;padding:4px 9px;background:#067b68;color:#fff;font:inherit;font-size:12px;font-weight:600}
    button:hover{background:#056354}
    .x{background:transparent;color:#9eb0c2;padding:2px 5px}
    .x:hover{color:#fff;background:rgba(255,255,255,.12)}
  </style><div class="t" role="status"><span></span>${actionLabel ? '<button type="button" class="act"></button>' : ''}<button type="button" class="x" aria-label="关闭">×</button></div>`
  root.querySelector('span').textContent = text
  const dismiss = () => { clearTimeout(host._timer); root.replaceChildren() }
  if (actionLabel) {
    const btn = root.querySelector('.act')
    btn.textContent = actionLabel
    btn.onclick = () => { dismiss(); onAction?.() }
  }
  root.querySelector('.x').onclick = dismiss
  host._timer = setTimeout(dismiss, 5200)
}

function removeFloatingNotice() {
  if (typeof document === 'undefined') return
  const host = document.getElementById('dsh-livepage-global-toast')
  if (host) { clearTimeout(host._timer); host.remove() }
}

const livepageSidebar = {
  _ctx: null,
  _sub: null,
  _layout: null,
  _bindings: createSidebarBindings(),
  _mainListeners: new Set(),
  _catalogListeners: new Set(),
  _pendingMain: null,
  isAvailable() {
    return !!(this._sub && this._sub.sidebarRight && this._sub.sidebarRightTabs)
  },
  onMainTarget(fn) {
    this._mainListeners.add(fn)
    if (this._pendingMain) {
      const target = this._pendingMain
      this._pendingMain = null
      try { fn(target) } catch {}
    }
    return () => { this._mainListeners.delete(fn) }
  },
  onCatalogChanged(fn) {
    this._catalogListeners.add(fn)
    return () => { this._catalogListeners.delete(fn) }
  },
  emitCatalogChanged(payload) {
    for (const fn of this._catalogListeners) { try { fn(payload) } catch {} }
  },
  openInMainPanel(base, version) {
    const target = { base, version }
    if (this._mainListeners.size > 0) {
      for (const fn of this._mainListeners) { try { fn(target) } catch {} }
    } else {
      this._pendingMain = target
    }
    try { this._layout?.selectPanel?.('livepage') } catch {}
  },
  async openInSidebar(base, opts = {}) {
    if (!this.isAvailable()) return false
    const sr = this._sub.sidebarRight
    const ctx = this._ctx
    const params = {
      base,
      ...(opts.version ? { version: opts.version } : {}),
      ...(opts.fromAutoOpen ? { fromAutoOpen: true } : {}),
      ...(opts.prevVersion ? { prevVersion: opts.prevVersion } : {}),
    }
    const tryOpen = () => {
      if (!sr.mounted?.getSnapshot?.()) return false
      sr.openTab(SIDEBAR_PAGE_KIND, { params })
      return true
    }
    if (tryOpen()) return true
    // Switch from the global LivePage panel back to the active conversation.
    try { this._layout?.selectPanel?.(null) } catch {}
    if (!sr.mounted?.getSnapshot?.() && ctx?.sessions?.list && ctx?.uiWorkspace?.openSession) {
      const snap = ctx.sessions.list.getSnapshot?.()
      const byId = snap?.byId || {}
      let recentId = null, latestAt = -Infinity
      for (const id of Object.keys(byId)) {
        const t = Number(byId[id]?.updatedAt) || 0
        if (t > latestAt) { latestAt = t; recentId = id }
      }
      if (recentId) {
        try { ctx.uiWorkspace.openSession(recentId) } catch {}
      }
    }
    if (tryOpen()) return true
    // Wait briefly for the conversation surface to mount its sidebar store.
    return await new Promise(resolve => {
      let done = false
      let unsub = () => {}
      const finish = ok => {
        if (done) return
        done = true
        clearTimeout(timer)
        unsub()
        resolve(ok)
      }
      const attempt = () => {
        if (!sr.mounted?.getSnapshot?.()) return
        queueMicrotask(() => {
          try { finish(tryOpen()) } catch { finish(false) }
        })
      }
      const timer = setTimeout(() => finish(false), 1800)
      if (typeof sr.mounted?.subscribe === 'function') {
        unsub = sr.mounted.subscribe(attempt)
      }
      attempt()
    })
  },
  async fillSessionDraft(sessionId, prompt, signal) {
    const ctx = this._ctx
    if (!ctx?.sessions?.using || !ctx?.conversation?.input) throw Error('当前宿主不支持预填会话输入')
    const targetId = sessionId || this._sub?.sidebarRight?.mounted?.getSnapshot?.()
    if (!targetId) throw Error('请先打开一个会话')
    return await ctx.sessions.using(targetId, { source: 'controllerOperation', signal }, async ref => {
      const input = ctx.conversation.input
      if (typeof input.requestDraftInitialization === 'function') {
        const res = input.requestDraftInitialization(ref.binding, { prompt, whenDraftExists: 'append' })
        return res === 'applied' || res === 'appended' ? res : 'applied'
      }
      const composer = input.for(ref.binding.ctx)
      const existing = String(composer.state.getSnapshot().draft || '')
      if (!existing.trim()) {
        composer.setDraft(prompt)
        return 'applied'
      }
      composer.setDraft(existing.trimEnd() + '\n' + prompt)
      return 'appended'
    })
  },
}

function decideAutoOpenAction({ expanded, activeTab, activeBinding, base }) {
  if (!expanded) return 'auto-open'
  if (activeTab && (activeTab.kind === SIDEBAR_PAGE_KIND || activeTab.kind === SIDEBAR_FILE_KIND)) {
    const activeBase = activeBinding?.base || parseLivePageAddress(activeTab.contentId)?.base || null
    if (activeBase === base) return 'update-in-place'
  }
  return 'notify-only'
}

function initSidebarRight(ctx) {
  livepageSidebar._ctx = ctx
  ctx.inject(['layout'], layoutCtx => {
    livepageSidebar._layout = layoutCtx.layout
    layoutCtx.effect(() => () => {
      if (livepageSidebar._layout === layoutCtx.layout) livepageSidebar._layout = null
    }, 'dsh-livepage: layout handle')
  })

  ctx.inject(['sidebarRight', 'sidebarRightTabs'], subCtx => {
    livepageSidebar._sub = subCtx
    const bindings = livepageSidebar._bindings

    function SidebarLivePageBody(props) {
      const info = props.useTabInfo()
      const { tab } = info
      const sessionId = props.sessionId
      const hostRef = R.useRef(null)
      const ctrlRef = R.useRef(null)
      const lastNavRev = R.useRef(-1)

      const resolveTarget = () => {
        const nav = tab.navigation
        if (nav?.params && typeof nav.params === 'object' && nav.params.base) {
          return {
            base: nav.params.base,
            version: nav.params.version || undefined,
            fromAutoOpen: !!nav.params.fromAutoOpen,
            prevVersion: nav.params.prevVersion || undefined,
          }
        }
        const fromAddr = parseLivePageAddress(tab.contentId)
        if (fromAddr) return { base: fromAddr.base, version: fromAddr.version, filename: fromAddr.filename }
        const saved = bindings.get(sessionId, tab.id)
        if (saved?.base) return { base: saved.base, version: saved.version || undefined, followLatest: saved.followLatest }
        return null
      }

      R.useEffect(() => {
        const el = hostRef.current
        if (!el) return
        const initialTarget = resolveTarget()
        lastNavRev.current = tab.navigation?.revision ?? 0
        const ctrl = mount(el, ctx, {
          mode: 'sidebar',
          sessionId,
          tabId: tab.id,
          initialTarget,
          visible: tab.visible,
          onStateChange(st) {
            bindings.set(sessionId, tab.id, st ? { base: st.base, version: st.version, title: st.title, followLatest: st.followLatest } : null)
          },
        })
        ctrlRef.current = ctrl
        return () => {
          ctrlRef.current = null
          if (typeof ctrl === 'function') ctrl()
          else ctrl?.dispose?.()
        }
      }, [sessionId, tab.id])

      R.useEffect(() => {
        ctrlRef.current?.setVisible?.(!!tab.visible)
      }, [tab.visible])

      R.useEffect(() => {
        const rev = tab.navigation?.revision ?? 0
        if (rev === lastNavRev.current) return
        lastNavRev.current = rev
        const target = resolveTarget()
        if (target) ctrlRef.current?.navigateTo?.(target)
      }, [tab.navigation?.revision, tab.contentId])

      return h('div', { ref: hostRef, style: { height: '100%', width: '100%', overflow: 'hidden', minHeight: 0 } })
    }

    function SidebarLivePageTitle(props) {
      const info = props.useTabInfo()
      const { tab } = info
      const sessionId = props.sessionId
      const [, setTick] = R.useState(0)
      R.useEffect(() => bindings.subscribe(() => setTick(n => n + 1)), [])
      const saved = bindings.get(sessionId, tab.id)
      const fromAddr = parseLivePageAddress(tab.contentId)
      const label = saved?.title
        ? `${saved.title}${saved.version ? ' · V' + saved.version : ''}`
        : fromAddr
          ? `${fromAddr.base}${fromAddr.version ? ' · V' + fromAddr.version : ''}`
          : '活页'
      return h(R.Fragment, null, h(Icon, { size: 15 }), label)
    }

    // 1. Register page-type LivePage tab + guide entry (ordered after built-in/BSB panels).
    subCtx.effect(() => subCtx.sidebarRightTabs.register({
      id: SIDEBAR_PAGE_ID,
      kind: SIDEBAR_PAGE_KIND,
      priority: 'extension',
      title: () => '活页',
      guide: [{
        id: 'open',
        order: 60,
        title: () => '活页',
        description: () => '在右侧边栏查看与迭代活页',
        icon: Icon,
      }],
    }), 'dsh-livepage: sidebar right page type')

    // 2. Register precise *.livepage.html file previewer (never intercepts plain *.html).
    subCtx.effect(() => subCtx.sidebarRightTabs.register({
      id: SIDEBAR_FILE_ID,
      kind: SIDEBAR_FILE_KIND,
      patterns: ['*.livepage.html'],
      priority: 'extension',
      canOpen: address => !!parseLivePageAddress(address),
      title: address => {
        const parsed = parseLivePageAddress(address)
        return parsed ? `${parsed.base}${parsed.version ? ' · V' + parsed.version : ''}` : '活页'
      },
    }), 'dsh-livepage: sidebar right file preview type')

    // 3. Register tab body and live chip title for both page and file kinds.
    for (const id of [SIDEBAR_PAGE_ID, SIDEBAR_FILE_ID]) {
      subCtx.effect(() => subCtx.slots.inject('sidebar.right.pane.tab', () => subCtx.slots.register({
        name: 'sidebar.right.pane.tab',
        key: id,
      }, SidebarLivePageBody)), `dsh-livepage: sidebar body (${id})`)

      subCtx.effect(() => subCtx.slots.inject('sidebar.right.pane.tab.title', () => subCtx.slots.register({
        name: 'sidebar.right.pane.tab.title',
        key: id,
      }, SidebarLivePageTitle)), `dsh-livepage: sidebar title (${id})`)
    }

    // 4. Option B auto-open & live-sync watcher for /livepage updates.
    subCtx.effect(() => {
      const ac = new AbortController()
      const baseline = new Map()
      let initialized = false
      let inflight = false
      let debounceTimer = null

      const checkCatalog = async () => {
        if (ac.signal.aborted || inflight || (typeof document !== 'undefined' && document.hidden)) return
        const sr = subCtx.sidebarRight
        const mountedSession = sr.mounted?.getSnapshot?.()
        if (!mountedSession && !initialized) {
          // Still initialize baseline lazily so switching back to a session won't false-trigger.
        }
        inflight = true
        try {
          const url = typeof document === 'undefined' ? '/livepage-api/list' : new URL('livepage-api/list', document.baseURI).href
          const res = await fetch(url, { credentials: 'same-origin', cache: 'no-store', signal: ac.signal })
          if (!res.ok) return
          const body = await res.json()
          if (!body?.ok || !Array.isArray(body.entries)) return
          const latestMap = new Map()
          for (const f of body.entries) {
            if (!f || typeof f.name !== 'string') continue
            const m = f.name.match(SIDEBAR_PATTERN)
            if (!m) continue
            const base = m[1], n = +m[2]
            if (!latestMap.has(base) || n > latestMap.get(base)) latestMap.set(base, n)
          }
          if (!initialized) {
            for (const [b, n] of latestMap) baseline.set(b, n)
            initialized = true
            return
          }
          const updated = []
          for (const [b, n] of latestMap) {
            const prev = baseline.get(b)
            if (prev === undefined || n > prev) {
              updated.push({ base: b, prevVersion: prev, nextVersion: n })
            }
          }
          baseline.clear()
          for (const [b, n] of latestMap) baseline.set(b, n)
          if (!updated.length) return

          // Broadcast updates to all mounted LivePage instances first.
          livepageSidebar.emitCatalogChanged({ updated, latestMap })

          // Only apply Option B auto-open / toast when a conversation session is on screen.
          const activeSession = sr.mounted?.getSnapshot?.()
          if (!activeSession) return

          const primary = updated[updated.length - 1]
          const expanded = typeof sr.isExpanded === 'function' ? sr.isExpanded() : false
          const activeTab = typeof sr.active === 'function' ? sr.active() : undefined
          const activeBinding = activeTab ? bindings.get(activeSession, activeTab.id) : null
          const action = decideAutoOpenAction({ expanded, activeTab, activeBinding, base: primary.base })

          if (action === 'auto-open') {
            sr.openTab(SIDEBAR_PAGE_KIND, {
              params: {
                base: primary.base,
                version: primary.nextVersion,
                fromAutoOpen: true,
                prevVersion: primary.prevVersion,
              },
            })
          } else if (action === 'notify-only') {
            showFloatingNotice(
              `活页「${primary.base}」已更新到 V${primary.nextVersion}`,
              '切过去看',
              () => { void livepageSidebar.openInSidebar(primary.base, { version: primary.nextVersion }) }
            )
          }
        } catch {
          // Ignore transient network/abort errors; next tick retries.
        } finally {
          inflight = false
        }
      }

      const scheduleCheck = () => {
        clearTimeout(debounceTimer)
        debounceTimer = setTimeout(() => { void checkCatalog() }, 450)
      }

      void checkCatalog()
      const timer = setInterval(() => { void checkCatalog() }, 3500)
      let unsubSessions = () => {}
      if (typeof ctx.sessions?.list?.subscribe === 'function') {
        unsubSessions = ctx.sessions.list.subscribe(scheduleCheck)
      }
      const onVis = () => { if (!document.hidden) scheduleCheck() }
      if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVis)

      return () => {
        ac.abort()
        clearInterval(timer)
        clearTimeout(debounceTimer)
        unsubSessions()
        if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVis)
        removeFloatingNotice()
        if (livepageSidebar._sub === subCtx) livepageSidebar._sub = null
      }
    }, 'dsh-livepage: sidebar auto-open watcher')

    // 5. Optional lightweight BSB file-tree viewer hook (never registers a duplicate tab).
    subCtx.inject(['betterSidebar'], bsbCtx => {
      if (typeof bsbCtx.betterSidebar?.registerFileViewer !== 'function') return
      bsbCtx.effect(() => {
        const dispose = bsbCtx.betterSidebar.registerFileViewer({
          id: 'dsh-livepage:bsb-viewer',
          label: '活页预览',
          extensions: ['.livepage.html'],
          match: filePath => !!parseLivePageAddress(filePath),
          component: ({ filePath, path }) => {
            const parsed = parseLivePageAddress(filePath || path)
            const hostRef = R.useRef(null)
            R.useEffect(() => {
              const el = hostRef.current
              if (!el) return
              const ctrl = mount(el, ctx, {
                mode: 'sidebar',
                sessionId: subCtx.sidebarRight.mounted?.getSnapshot?.() || 'bsb',
                tabId: 'bsb:' + (parsed?.base || 'picker'),
                initialTarget: parsed ? { base: parsed.base, version: parsed.version, filename: parsed.filename } : null,
                visible: true,
              })
              return () => { if (typeof ctrl === 'function') ctrl(); else ctrl?.dispose?.() }
            }, [filePath, path])
            return h('div', { ref: hostRef, style: { height: '100%', width: '100%', overflow: 'hidden', minHeight: 0 } })
          },
        })
        return () => { if (typeof dispose === 'function') dispose() }
      }, 'dsh-livepage: betterSidebar file viewer')
    })
  })
}
