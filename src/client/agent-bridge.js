// Serialized into the opaque-origin viewer. No host references cross this boundary.
function agentSdk(nonce) {
  const ch = new MessageChannel()
  let pending
  ch.port1.onmessage = ({ data }) => {
    if (!pending) return
    if (data.phase) {
      pending.onProgress?.({ phase: data.phase })
      return
    }
    const p = pending
    pending = null
    if (data.code) p.reject(Object.assign(Error(data.code), { code: data.code }))
    else p.resolve({ text: data.text })
  }
  const agent = Object.freeze({
    run(options) {
      return new Promise((resolve, reject) => {
        const fail = (code) => reject(Object.assign(Error(code), { code }))
        if (pending) return fail('BUSY')
        if (!options || Object.keys(options).some((k) => !['action', 'input', 'onProgress'].includes(k)))
          return fail('INVALID_INPUT')
        try {
          ch.port1.postMessage({ action: options.action, input: options.input })
          pending = { resolve, reject, onProgress: options.onProgress }
        } catch {
          fail('INVALID_INPUT')
        }
      })
    },
  })
  window.LivePage = Object.freeze({ ...(window.LivePage || {}), agent })
  parent.postMessage({ kind: 'livepage-agent', nonce }, '*', [ch.port2])
}
async function agentDigest(value) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(bytes), (x) => x.toString(16).padStart(2, '0')).join('')
}
function connectAgent(ctx, frame, version, dir, bar) {
  const client = agentClients.get(ctx)
  if (!client || !crypto.subtle || !version.html.includes('livepage-agent')) return
  let m
  try {
    const t = document.createElement('template')
    t.innerHTML = version.html
    const nodes = t.content.querySelectorAll('[id="livepage-agent"]')
    agentAssert(nodes.length === 1 && nodes[0].matches('script[type="application/json"]'))
    m = agentManifest(nodes[0].textContent)
  } catch {
    return
  }
  const keyPromise = agentDigest(JSON.stringify([dir, version.name, version.html]))
  const nonce = crypto.randomUUID()
  const labels = {
    creating: '正在创建独立会话',
    queued: '已提交，等待执行',
    running: '正在分析',
    tool: '正在使用工具',
    checking: '正在核对结果',
    'input-required': '请打开会话处理审批或追问',
    done: '分析完成',
    FAILED: '执行失败',
    NEEDS_REVIEW: '请打开会话核对执行情况',
    CANCELLED: '已停止',
    UNAVAILABLE: '当前环境不支持此任务',
    DENIED: '没有访问权限',
  }
  let port,
    dialog,
    disposed = false,
    busy = false,
    job,
    detach
  const workspaces = () => ctx.workspaces.list.getSnapshot().items || []
  function render() {
    if (disposed || !job) return
    const j = job
    bar.hidden = false
    const msg = document.createElement('span')
    msg.className = 'banner-msg'
    msg.textContent =
      'Agent · ' +
      (j.running && j.stopping ? '正在停止' : labels[j.phase]) +
      (j.rejected ? ' · 有工具请求被拒绝' : '') +
      (j.running && j.stopFailed ? ' · 请在会话中停止' : '')
    bar.replaceChildren(msg)
    function button(label, fn) {
      const b = document.createElement('button')
      b.className = 'btn-outline btn-xs'
      b.textContent = label
      b.onclick = fn
      bar.append(b)
    }
    if (j.sessionId) button('打开会话', () => ctx.uiWorkspace.openSession(j.sessionId))
    if (j.running && j.canStop && !j.stopping && !j.stopFailed) button('停止', () => client.stop(j))
    if (!j.running) button('关闭', () => (bar.hidden = true))
  }
  keyPromise.then((key) => {
    if (disposed) return
    job = client.jobs.get(key)
    if (job) {
      if (job.running) job.notify = render
      render()
    }
  })
  function confirmTask(message, previous) {
    return new Promise((resolve) => {
      const d = (dialog = document.createElement('dialog'))
      d.style.cssText =
        'width:min(570px,85vw);padding:24px;border:1px solid #8996a655;border-radius:16px;color:CanvasText;background:Canvas;font:14px/1.6 system-ui'
      d.innerHTML =
        '<strong></strong><p></p><label>工作区<select style="display:block;width:100%;padding:6px"></select></label><h4>完整发送内容</h4><pre style="max-height:30vh;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;background:#8881;padding:12px;user-select:text"></pre><p>新建普通会话，内容会保存在 DSH，可能消耗模型额度、调用工具或修改工作区。审批和追问请在会话中处理。请仅向可信活页返回结果。</p><footer style="display:flex;gap:10px;justify-content:end"></footer>'
      d.querySelector('strong').textContent = m.title
      d.querySelector('p').textContent = '结果将交给 ' + version.name
      d.querySelector('pre').textContent = message
      const select = d.querySelector('select')
      const list = workspaces().filter((w) => w.path)
      for (const w of list) select.add(new Option(w.path, w.workspaceId))
      if (!list.length) select.add(new Option('请先在 DSH 创建工作区', ''))
      if (previous) select.value = previous.workspaceId
      let answer
      function button(label, action) {
        const b = document.createElement('button')
        b.textContent = label
        b.className = 'btn-outline'
        b.onclick = (e) => {
          if (!e.isTrusted) return
          const w = list.find((w) => w.workspaceId === select.value)
          if (action && w && workspaces().some((x) => x.workspaceId === w.workspaceId && x.path === w.path))
            answer = { action, w }
          d.close()
        }
        d.querySelector('footer').append(b)
        return b
      }
      button('取消')
      const restore = previous && button('取回上次结果', 'restore')
      const send = button('确认发送', 'send')
      select.onchange = () => {
        send.disabled = !select.value
        if (restore) restore.disabled = select.value !== previous.workspaceId || !select.value
      }
      select.onchange()
      d.onclose = () => {
        d.remove()
        dialog = null
        resolve(answer)
      }
      bar.after(d)
      d.showModal()
    })
  }
  function send(data) {
    if (!disposed) port.postMessage(data)
  }
  async function request({ data }) {
    if (disposed) return
    if (busy) return send({ code: 'BUSY' })
    if (!frame.getClientRects().length || document.hidden || !navigator.userActivation?.isActive)
      return send({ code: 'USER_DECLINED' })
    busy = true
    try {
      const message = agentMessage(m, data)
      const [key, digest] = await Promise.all([keyPromise, agentDigest(message)])
      if (disposed) return
      const prev = client.jobs.get(key)
      if (prev?.running) throw agentError('BUSY')
      const previous =
        prev?.digest === digest && ['done', 'NEEDS_REVIEW'].includes(prev.phase) && prev.address ? prev : null
      const answer = await confirmTask(message, previous)
      if (disposed) return
      if (!answer) throw agentError('USER_DECLINED')
      if (answer.action === 'restore') {
        const result = await client.recover(previous).catch((e) => {
          throw e.agentCode ? e : agentError('NEEDS_REVIEW')
        })
        if (!result.text) throw agentError('NEEDS_REVIEW')
        previous.phase = 'done'
        previous.rejected = result.rejected
        render()
        send({ text: result.text })
        return
      }
      await new Promise((resolve) => {
        detach = resolve
        job = client.start(key, answer.w.workspaceId, digest, message, (result) => {
          render()
          if (job.running) send({ phase: job.phase })
          else {
            send(result ? { text: result.text } : { code: job.phase })
            resolve()
          }
        })
        render()
        send({ phase: job.phase })
      })
    } catch (e) {
      send({ code: e.agentCode || 'INVALID_INPUT' })
    } finally {
      busy = false
    }
  }
  function ready(e) {
    if (
      e.source !== frame.contentWindow ||
      e.data?.kind !== 'livepage-agent' ||
      e.data.nonce !== nonce ||
      e.ports.length !== 1
    )
      return
    window.removeEventListener('message', ready)
    port = e.ports[0]
    port.onmessage = request
  }
  window.addEventListener('message', ready)
  return {
    script: '<script>(' + agentSdk.toString() + ')(' + JSON.stringify(nonce) + ')<\/script>',
    close() {
      disposed = true
      detach?.()
      window.removeEventListener('message', ready)
      port?.close()
      dialog?.close()
      if (job?.running) job.notify = () => {}
      bar.replaceChildren()
      bar.hidden = true
    },
  }
}
