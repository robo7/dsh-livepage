// Serialized into the opaque-origin viewer. No host references cross this boundary.
function stateSdk(nonce) {
  const ch = new MessageChannel()
  const listeners = new Set()
  const pending = new Map()
  let seq = 0
  let current = null
  let updatedAt = null
  let loaded = false
  let hasLocalWrite = false
  let resolveInit
  const initPromise = new Promise(resolve => { resolveInit = resolve })
  const clone = v => (v === null || v === undefined ? null : JSON.parse(JSON.stringify(v)))
  function finishInit() {
    if (resolveInit) { const r = resolveInit; resolveInit = null; r() }
  }
  function notifyListeners() {
    for (const fn of listeners) {
      try { fn(clone(current), updatedAt) } catch (err) { console.error(err) }
    }
  }
  ch.port1.onmessage = ({ data }) => {
    if (!data || typeof data !== 'object') return
    if (data.kind === 'init') {
      if (hasLocalWrite) { finishInit(); return }
      loaded = true
      current = data.value ?? null
      updatedAt = data.updatedAt ?? null
      finishInit()
      notifyListeners()
      return
    }
    if (data.kind === 'sync') {
      loaded = true
      current = data.value ?? null
      updatedAt = data.updatedAt ?? null
      finishInit()
      notifyListeners()
      return
    }
    if (data.id && pending.has(data.id)) {
      const p = pending.get(data.id)
      pending.delete(data.id)
      if (data.error) p.reject(Object.assign(Error(data.error), { code: data.code || 'STATE_ERROR' }))
      else p.resolve(data.result)
    }
  }
  function call(kind, payload) {
    return new Promise((resolve, reject) => {
      const id = 's' + (++seq)
      pending.set(id, { resolve, reject })
      try {
        ch.port1.postMessage({ id, kind, ...payload })
      } catch {
        pending.delete(id)
        reject(Object.assign(Error('状态数据无法序列化'), { code: 'INVALID_STATE' }))
      }
    })
  }
  const state = Object.freeze({
    readonly: false,
    async get() {
      if (!loaded) await initPromise
      return clone(current)
    },
    async set(value) {
      if (value === undefined) throw Object.assign(Error('状态数据无效'), { code: 'INVALID_STATE' })
      let normalized
      try { normalized = value === null ? null : JSON.parse(JSON.stringify(value)) }
      catch { throw Object.assign(Error('状态数据无法序列化'), { code: 'INVALID_STATE' }) }
      hasLocalWrite = true
      loaded = true
      current = normalized
      finishInit()
      const res = await call('set', { value: normalized })
      updatedAt = res.updatedAt ?? null
      return { ok: true, updatedAt }
    },
    async clear() {
      hasLocalWrite = true
      loaded = true
      current = null
      finishInit()
      await call('clear', {})
      updatedAt = null
      return { ok: true }
    },
    subscribe(fn) {
      if (typeof fn !== 'function') return () => {}
      listeners.add(fn)
      if (loaded) {
        try { fn(clone(current), updatedAt) } catch (err) { console.error(err) }
      }
      return () => listeners.delete(fn)
    },
  })
  window.LivePage = Object.freeze({ ...(window.LivePage || {}), state })
  parent.postMessage({ kind: 'livepage-state-ready', nonce }, '*', [ch.port2])
}

const STATE_LIMIT_BYTES = 262144
const stateEncoder = new TextEncoder()

async function localStateDb(mode, operation) {
  const database = await new Promise((resolve, reject) => {
    const req = indexedDB.open('dsh-livepage:state:v1', 1)
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains('state')) {
        req.result.createObjectStore('state', { keyPath: 'key' })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error || Error('浏览器状态存储不可用'))
    req.onblocked = () => reject(Error('浏览器状态存储被占用'))
  })
  try {
    return await new Promise((resolve, reject) => {
      const tx = database.transaction('state', mode)
      let request
      tx.oncomplete = () => resolve(request?.result)
      tx.onabort = () => reject(tx.error || Error('浏览器状态存储操作未完成'))
      request = operation(tx.objectStore('state'))
    })
  } finally {
    database.close()
  }
}

function connectState({ frame, version, isLocal, storageKey, apiUrl, onChange }) {
  const nonce = crypto.randomUUID()
  const ac = new AbortController()
  let port = null
  let disposed = false
  let initialSent = false
  let stateSnap = { exists: false, value: null, updatedAt: null, bytes: 0 }
  let writeChain = Promise.resolve()

  function encodeChecked(value) {
    if (value === undefined) throw Object.assign(Error('状态数据无效'), { code: 'INVALID_STATE' })
    if (value === null) return { cleared: true, encoded: '', bytes: 0, parsed: null }
    let encoded
    try { encoded = JSON.stringify(value) } catch { throw Object.assign(Error('状态数据无法序列化'), { code: 'INVALID_STATE' }) }
    if (encoded === undefined) throw Object.assign(Error('状态数据无法序列化'), { code: 'INVALID_STATE' })
    const bytes = stateEncoder.encode(encoded).length
    if (bytes > STATE_LIMIT_BYTES) throw Object.assign(Error('状态数据超过 256 KiB 上限'), { code: 'STATE_TOO_LARGE' })
    return { cleared: false, encoded, bytes, parsed: JSON.parse(encoded) }
  }

  async function loadBackend() {
    if (isLocal) {
      try {
        const rec = await localStateDb('readonly', store => store.get(storageKey))
        if (!rec || rec.v !== 1 || !Object.hasOwn(rec, 'value')) return { exists: false, value: null, updatedAt: null, bytes: 0 }
        const checked = encodeChecked(rec.value)
        if (checked.cleared) return { exists: false, value: null, updatedAt: null, bytes: 0 }
        return {
          exists: true,
          value: checked.parsed,
          updatedAt: Number.isFinite(rec.updatedAt) ? Math.trunc(rec.updatedAt) : null,
          bytes: checked.bytes,
        }
      } catch {
        return { exists: false, value: null, updatedAt: null, bytes: 0 }
      }
    }
    try {
      const r = await fetch(apiUrl('/livepage-api/state?base=' + encodeURIComponent(version.base)), {
        cache: 'no-store',
        credentials: 'same-origin',
        signal: ac.signal,
      })
      if (!r.ok) return { exists: false, value: null, updatedAt: null, bytes: 0 }
      const body = await r.json()
      if (!body?.ok || !body.exists) return { exists: false, value: null, updatedAt: null, bytes: 0 }
      const checked = encodeChecked(body.value)
      if (checked.cleared) return { exists: false, value: null, updatedAt: null, bytes: 0 }
      return {
        exists: true,
        value: checked.parsed,
        updatedAt: Number.isFinite(body.updatedAt) ? Math.trunc(body.updatedAt) : null,
        bytes: checked.bytes,
      }
    } catch {
      return { exists: false, value: null, updatedAt: null, bytes: 0 }
    }
  }

  async function saveBackend(value) {
    const checked = encodeChecked(value)
    if (checked.cleared) return clearBackend()
    if (isLocal) {
      const updatedAt = Date.now()
      await localStateDb('readwrite', store => store.put({
        key: storageKey,
        v: 1,
        value: checked.parsed,
        updatedAt,
        bytes: checked.bytes,
      }))
      return { exists: true, value: checked.parsed, updatedAt, bytes: checked.bytes }
    }
    const r = await fetch(apiUrl('/livepage-api/state/save'), {
      method: 'POST',
      cache: 'no-store',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ base: version.base, value: checked.parsed }),
      signal: ac.signal,
    })
    let body = null
    try { body = await r.json() } catch {}
    if (!r.ok || !body?.ok) {
      throw Object.assign(Error(body?.message || '保存活页状态失败'), {
        code: r.status === 413 ? 'STATE_TOO_LARGE' : 'STATE_SAVE_FAILED',
      })
    }
    return {
      exists: !!body.exists,
      value: body.exists ? checked.parsed : null,
      updatedAt: Number.isFinite(body.updatedAt) ? Math.trunc(body.updatedAt) : Date.now(),
      bytes: Number.isFinite(body.bytes) ? body.bytes : checked.bytes,
    }
  }

  async function clearBackend() {
    if (isLocal) {
      await localStateDb('readwrite', store => store.delete(storageKey))
      return { exists: false, value: null, updatedAt: null, bytes: 0 }
    }
    const r = await fetch(apiUrl('/livepage-api/state/clear'), {
      method: 'POST',
      cache: 'no-store',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ base: version.base }),
      signal: ac.signal,
    })
    let body = null
    try { body = await r.json() } catch {}
    if (!r.ok || !body?.ok) {
      throw Object.assign(Error(body?.message || '清除活页状态失败'), { code: 'STATE_CLEAR_FAILED' })
    }
    return { exists: false, value: null, updatedAt: null, bytes: 0 }
  }

  function pushInitial() {
    if (disposed || !port || !initDone || initialSent) return
    initialSent = true
    try {
      port.postMessage({ kind: 'init', value: stateSnap.exists ? stateSnap.value : null, updatedAt: stateSnap.updatedAt })
    } catch {}
  }

  let initDone = false
  const initPromise = loadBackend().then(snap => {
    if (disposed) return stateSnap
    stateSnap = snap
    initDone = true
    onChange?.(stateSnap, false)
    pushInitial()
    return stateSnap
  })

  function enqueue(fn) {
    const run = writeChain.then(fn, fn)
    writeChain = run.catch(() => {})
    return run
  }

  function handleMessage({ data }) {
    if (disposed || !data || typeof data !== 'object' || typeof data.id !== 'string') return
    const { id, kind } = data
    if (kind !== 'set' && kind !== 'clear') {
      port?.postMessage({ id, error: '不支持的状态操作', code: 'INVALID_STATE' })
      return
    }
    void enqueue(async () => {
      await initPromise
      if (disposed) return
      const next = kind === 'clear' ? await clearBackend() : await saveBackend(data.value)
      if (disposed) return
      stateSnap = next
      onChange?.(stateSnap, true)
      port?.postMessage({ id, result: { exists: next.exists, updatedAt: next.updatedAt } })
    }).catch(err => {
      if (disposed) return
      port?.postMessage({ id, error: String(err?.message || '状态操作失败'), code: err?.code || 'STATE_ERROR' })
    })
  }

  function ready(e) {
    if (disposed || e.source !== frame.contentWindow || e.data?.kind !== 'livepage-state-ready' || e.data?.nonce !== nonce || e.ports.length !== 1) return
    window.removeEventListener('message', ready)
    port = e.ports[0]
    port.onmessage = handleMessage
    pushInitial()
  }
  window.addEventListener('message', ready)

  return {
    script: '<script>(' + stateSdk.toString() + ')(' + JSON.stringify(nonce) + ')<\/script>',
    ready() { return initPromise },
    snapshot() { return stateSnap },
    clearFromHost() {
      return enqueue(async () => {
        await initPromise
        if (disposed) return stateSnap
        const next = await clearBackend()
        if (disposed) return stateSnap
        stateSnap = next
        if (port && initialSent) {
          try { port.postMessage({ kind: 'sync', value: null, updatedAt: null }) } catch {}
        }
        onChange?.(stateSnap, true)
        return stateSnap
      })
    },
    close() {
      disposed = true
      ac.abort()
      window.removeEventListener('message', ready)
      port?.close()
      port = null
    },
  }
}
