// Client lifetime. Keep identifiers and status only. Re-read results from DSH on recovery.
const agentClients = new WeakMap()
function agentValue(r) {
  if (!r?.ok)
    throw agentError(/denied|forbidden|unauthorized/i.test(r?.error?.code) ? 'DENIED' : 'NEEDS_REVIEW')
  return r.value
}
function agentTurn(events, id) {
  const starts = events.filter((e) => e.type === 'turn/start')
  const users = events.filter(
    (e) => e.type === 'user/message' && ['user', 'retry'].includes(e.data.source?.kind),
  )
  if (starts.length > 1 || users.length > 1 || users.some((e) => e.data.source.rpcId !== id))
    throw agentError('NEEDS_REVIEW')
  const start = starts[0],
    user = users[0]
  if (!user || !start) return {}
  const end = events.find((e) => e.type === 'turn/end')
  if (start.seq >= user.seq || (end && (end.seq <= user.seq || end.data.turn !== start.data.turn)))
    throw agentError('NEEDS_REVIEW')
  if (!end) return { active: true }
  if (end.data.reason.kind !== 'completed')
    throw agentError(end.data.reason.kind === 'aborted' ? 'CANCELLED' : 'FAILED')
  const answer = events.findLast(
    (e) =>
      e.type === 'assistant/message' &&
      e.seq > user.seq &&
      e.seq < end.seq &&
      e.data.turn === start.data.turn,
  )
  const blocks = answer?.data.message.content || []
  const text = blocks
    .filter((b) => b.type === 'text')
    .map((b) => b.text)
    .join('')
  if (blocks.some((b) => b.type === 'tool-call') || !text.trim() || agentSize(text) > 32768)
    throw agentError('NEEDS_REVIEW')
  return {
    text,
    rejected: events.some((e) => e.type === 'approval/decided' && e.data.outcome === 'rejected'),
  }
}
function initAgent(ctx) {
  const access = ctx.get?.('remoteAccess'),
    api = ctx.remote?.session
  if (!access?.source || !api) return
  try {
    if (!['follow', 'prompt', 'wait', 'events', 'state'].every((m) => typeof api[m] === 'function')) return
  } catch {
    return
  }
  const jobs = new Map(),
    life = new AbortController()
  ctx.effect(
    () => () => {
      life.abort()
      jobs.clear()
      agentClients.delete(ctx)
    },
    'livepage.agent',
  )
  const allowed = (j, m) => access.source('session', j.sessionId, 'session/' + m).getSnapshot() === true
  function check(j) {
    life.signal.throwIfAborted()
    if (!['follow', 'prompt', 'wait', 'events', 'state'].every((m) => allowed(j, m)))
      throw agentError('DENIED')
  }
  async function inspect(j, signal) {
    let beforeSeq,
      throughSeq,
      events = []
    for (let i = 0; i < 32; i++) {
      check(j)
      const page = agentValue(
        await api.events(
          beforeSeq == null ? { address: j.address } : { address: j.address, beforeSeq, throughSeq },
          signal,
        ),
      )
      const part = page.records.map((r) => r.event)
      throughSeq ??= part.at(-1)?.seq
      beforeSeq = part[0]?.seq
      events = part.filter((e) => e.seq > j.cursor).concat(events)
      if (!page.hasMore || beforeSeq <= j.cursor + 1) {
        check(j)
        return agentTurn(events, j.requestId)
      }
    }
    throw agentError('NEEDS_REVIEW')
  }
  async function stop(j) {
    if (!j.running || !j.canStop || j.stopping) return
    j.stopping = true
    j.notify()
    try {
      const sig = AbortSignal.any([life.signal, AbortSignal.timeout(6000)])
      const state = agentValue(await api.state({ sessionId: j.sessionId }, sig))
      if (
        !state.running ||
        state.queue?.length ||
        !(await inspect(j, sig)).active ||
        !j.running ||
        !allowed(j, 'cancel')
      )
        throw Error()
      if (!agentValue(await api.cancel({ sessionId: j.sessionId })).accepted) throw Error()
    } catch {
      j.stopping = false
      j.stopFailed = true
      j.notify()
    }
  }
  async function execute(j, message) {
    const ac = new AbortController(),
      sig = AbortSignal.any([life.signal, ac.signal, AbortSignal.timeout(30 * 60000)])
    const update = (phase) => {
      if (j.phase !== phase) {
        j.phase = phase
        j.notify()
      }
    }
    try {
      const sessionId = (j.sessionId = await ctx.sessions.create({ workspaceId: j.workspaceId }))
      check(j)
      const address = (j.address = { kind: 'session', sessionId })
      const stream = api.follow({ address }, sig)[Symbol.asyncIterator]()
      const frame = (await stream.next()).value
      if (frame?.type !== 'snapshot' || !Number.isSafeInteger(frame.cursor)) throw agentError('UNAVAILABLE')
      j.cursor = frame.cursor
      let seq = j.cursor
      // wait + durable history remain authoritative if the progress stream disconnects.
      void (async () => {
        for (;;) {
          const { value: f, done } = await stream.next()
          if (done || sig.aborted) return
          if (f.type !== 'event' || f.event.seq <= seq) continue
          const e = f.event
          seq = e.seq
          check(j)
          if (e.type === 'user/message' && e.data.source?.rpcId === j.requestId) {
            j.canStop = allowed(j, 'cancel') && typeof api.cancel === 'function'
            update('running')
          }
          if (e.type === 'tool/call') update('tool')
          if (e.type === 'tool/result') update('running')
          if (e.type === 'turn/end') {
            j.canStop = false
            update('checking')
          }
        }
      })().catch(() => {})
      check(j)
      update('queued')
      const receipt = agentValue(
        await api.prompt(
          { sessionId, requestId: j.requestId, mode: 'queue', content: [{ type: 'text', text: message }] },
          sig,
        ),
      )
      if (!receipt.accepted) throw agentError('NEEDS_REVIEW')
      for (;;) {
        sig.throwIfAborted()
        check(j)
        const r = await api.wait({ sessionId, afterSeq: j.cursor, timeoutMs: 1800 }, sig)
        if (!r.ok && r.error?.code === 'session/wait-timeout') continue
        const w = agentValue(r)
        if (w.reason === 'timeout') {
          if (j.phase === 'input-required') update('running')
          continue
        }
        if (w.reason === 'input-required') update('input-required')
        else {
          const result = await inspect(j, sig)
          if (result.text) return result
        }
        await new Promise((resolve) => setTimeout(resolve, 400))
      }
    } finally {
      ac.abort()
    }
  }
  function start(key, workspaceId, digest, message, notify) {
    if (jobs.get(key)?.running) throw agentError('BUSY')
    if (jobs.size >= 24) {
      const old = [...jobs].find(([, v]) => !v.running)
      if (!old) throw agentError('BUSY')
      jobs.delete(old[0])
    }
    const j = {
      running: true,
      workspaceId,
      digest,
      phase: 'creating',
      requestId: crypto.randomUUID(),
      notify,
    }
    jobs.set(key, j)
    execute(j, message).then(
      (result) => {
        j.running = false
        j.phase = 'done'
        j.rejected = result.rejected
        j.notify(result)
        j.notify = () => {}
      },
      (err) => {
        j.running = false
        j.phase = err.agentCode || 'NEEDS_REVIEW'
        j.notify()
        j.notify = () => {}
      },
    )
    return j
  }
  agentClients.set(ctx, {
    jobs,
    start,
    stop,
    recover: (j) => inspect(j, AbortSignal.any([life.signal, AbortSignal.timeout(12000)])),
  })
}
