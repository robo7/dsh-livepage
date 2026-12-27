// Inlined only into the disposable LivePage Client bundle, inside its module factory.
function installProbe(ctx) {
  const controller = new AbortController()
  const signal = controller.signal
  const api = ctx.remote.session
  const entries = []
  let busy = false,
    status
  function log(...fields) {
    entries.push(fields)
    if (status) status.textContent = JSON.stringify(entries)
    console.info('[LP-P0]', JSON.stringify(fields))
  }
  ctx.effect(() => () => controller.abort(), 'livepage.p0')
  function unwrap(r) {
    if (!r.ok) throw Error(r.error?.code || 'REMOTE_FAILED')
    return r.value
  }
  function checkAccess(sessionId) {
    for (const method of ['prompt', 'follow', 'events', 'state', 'wait', 'cancel']) {
      if (!ctx.remoteAccess.source('session', sessionId, 'session/' + method).getSnapshot())
        throw Error('DENIED ' + method)
    }
    log('access', true)
  }
  async function recover() {
    const { sessionId, requestId } = JSON.parse(sessionStorage.getItem('lp-p0-restore'))
    checkAccess(sessionId)
    const address = { kind: 'session', sessionId }
    const w = unwrap(await api.wait({ sessionId, timeoutMs: 12000 }, signal))
    const events = unwrap(await api.events({ address }, signal)).records.map((r) => r.event)
    const inputs = events.filter((e) => e.type === 'user/message' && e.data.source?.rpcId === requestId)
    const turns = events.filter((e) => e.type === 'turn/start')
    const end = events.find((e) => e.type === 'turn/end' && e.seq > inputs[0]?.seq)
    if (
      turns.length !== 1 ||
      inputs.length !== 1 ||
      end?.data.reason.kind !== 'completed' ||
      turns[0].data.turn !== end.data.turn
    )
      throw Error('AMBIGUOUS_RECOVERY')
    const text = events.findLast((e) => e.type === 'assistant/message' && e.data.turn === end.data.turn)?.data
      .message.content[0]?.text
    log('recovered', w.reason, text, turns.length, inputs.length)
    sessionStorage.removeItem('lp-p0-restore')
  }
  async function run(kind) {
    if (kind === 'resume') return recover()
    const ac = new AbortController()
    const sig = AbortSignal.any([signal, ac.signal, AbortSignal.timeout(65000)])
    try {
      const { workspace } = unwrap(await ctx.remote.workspace.create({ path: __TEST_WORK__ }))
      if (workspace.path !== __TEST_WORK__) throw Error('Unexpected workspace')
      const { workspaceId } = workspace
      const sessionId = await ctx.sessions.create({ workspaceId })
      checkAccess(sessionId)
      log('created', kind)
      const address = { kind: 'session', sessionId }
      const requestId = crypto.randomUUID()
      const stream = api.follow({ address, assistantStream: true }, sig)[Symbol.asyncIterator]()
      const frame = (await stream.next()).value
      if (frame?.type !== 'snapshot') throw Error('NO_SNAPSHOT')
      log('snapshot', frame.cursor)
      const consume = (async () => {
        for (;;) {
          const { value: f, done } = await stream.next()
          if (done) return
          if (f.type === 'event')
            log('event', f.event.seq, f.event.type, f.event.data.reason?.kind ?? f.event.data.outcome)
          if (f.type === 'assistant-stream') log('stream', f.frame.type)
        }
      })().catch((e) => {
        if (!sig.aborted) log('streamError', e.message)
      })
      const req = {
        sessionId,
        requestId,
        mode: 'queue',
        content: [{ type: 'text', text: 'LP_CASE_' + kind }],
      }
      log('accepted', unwrap(await api.prompt(req, sig)).accepted)
      if (kind === 'reload') sessionStorage.setItem('lp-p0-restore', JSON.stringify({ sessionId, requestId }))
      if (kind === 'read') log('retry', unwrap(await api.prompt(req, sig)).accepted)
      let stopped = false,
        pending = false
      for (;;) {
        sig.throwIfAborted()
        const res = await api.wait(
          { sessionId, afterSeq: frame.cursor, timeoutMs: kind === 'slow' ? 600 : 1400 },
          sig,
        )
        if (!res.ok && res.error?.code === 'session/wait-timeout') continue
        const w = unwrap(res)
        if (w.reason === 'input-required') {
          if (!pending) {
            pending = true
            log('pending', w.state.pendingInput)
            ctx.uiWorkspace.openSession(sessionId)
          }
          await new Promise((r) => setTimeout(r, 300))
          continue
        }
        if (w.reason === 'timeout') {
          if (kind === 'slow' && !stopped && w.state.running) {
            stopped = true
            log('timeout', true)
            log('cancel', unwrap(await api.cancel({ sessionId })).accepted)
          }
          continue
        }
        const hist = unwrap(await api.events({ address }, sig))
        const events = hist.records.map((r) => r.event).filter((e) => e.seq > frame.cursor)
        const inputs = events.filter((e) => e.type === 'user/message' && e.data.source?.rpcId === requestId)
        const turns = events.filter((e) => e.type === 'turn/start')
        const end = events.find((e) => e.type === 'turn/end' && e.seq > inputs[0]?.seq)
        if (!end) {
          await new Promise((r) => setTimeout(r, 180))
          continue
        }
        if (
          hist.hasMore ||
          inputs.length !== 1 ||
          turns.length !== 1 ||
          turns[0].seq >= inputs[0].seq ||
          turns[0].data.turn !== end.data.turn
        )
          throw Error('AMBIGUOUS_TURN')
        const answer = events
          .filter(
            (e) =>
              e.type === 'assistant/message' &&
              e.seq > inputs[0].seq &&
              e.seq < end.seq &&
              e.data.turn === end.data.turn,
          )
          .at(-1)
        const content = answer?.data.message.content || []
        const text =
          end.data.reason.kind === 'completed' && !content.some((b) => b.type === 'tool-call')
            ? content
                .filter((b) => b.type === 'text')
                .map((b) => b.text)
                .join('')
            : ''
        const state = unwrap(await api.state({ sessionId }, sig))
        log(
          'settled',
          w.reason,
          end.data.reason.kind,
          text,
          inputs.length,
          turns.length,
          state.running,
          w.output.records.length,
        )
        break
      }
      await new Promise((r) => setTimeout(r, 250))
      ac.abort()
      await consume
    } finally {
      ac.abort()
    }
  }
  return (el) => {
    const controls = document.createElement('section')
    controls.style.cssText =
      'position:absolute;top:55px;right:16px;z-index:20;background:white;color:black;padding:12px;border:1px solid #ccd;max-width:52%;font:13px monospace'
    controls.textContent = 'LivePage P0 · '
    for (const name of ['read', 'slow', 'ask', 'allow', 'deny', 'reload', 'resume']) {
      const button = document.createElement('button')
      button.dataset.lpTest = name
      button.textContent = name
      button.style.cssText = 'padding:7px;color:black;background:#edfbf5;border:1px solid #aaa;cursor:pointer'
      button.onclick = async () => {
        if (busy) return
        busy = true
        try {
          await run(name)
        } catch (e) {
          log('failed', e.message)
        } finally {
          busy = false
          log('done', name)
        }
      }
      controls.append(button)
    }
    status = document.createElement('div')
    status.style.cssText = 'max-height:160px;overflow:auto;overflow-wrap:anywhere'
    status.textContent = JSON.stringify(entries)
    controls.append(status)
    el.shadowRoot.append(controls)
    return () => {
      status = null
      controls.remove()
    }
  }
}
