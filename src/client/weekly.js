// Parent-owned UI. Session data and drafts never cross the preview iframe boundary.
// Keep active/unconsumed generation jobs at module scope so switching tabs,
// returning to the library, or unmounting the LivePage panel never interrupts them.
const weeklyJobs = new Map()
const weeklyListeners = new Set()
function notifyWeeklyJobs(job) {
  for (const fn of [...weeklyListeners]) fn(job)
}
function readDraftStorage(draftKey) {
  try {
    return JSON.parse(localStorage.getItem(draftKey))
  } catch {
    return null
  }
}
function writeDraftStorage(draftKey, draft) {
  try {
    localStorage.setItem(draftKey, JSON.stringify(draft))
    return true
  } catch {
    return false
  }
}
function stripRefs(list) {
  return list.map(({ refs, ...v }) => v)
}

function weeklyPanel({
  ctx,
  $,
  $$,
  on,
  esc,
  icon,
  apiUrl,
  copyText,
  notify,
  readStore,
  writeStore,
  storage,
  signal,
  onOpenWeekly,
  onSavedLivepage,
}) {
  const panel = $('#weekly')
  const tabs = $('#weekly-tabs')
  let start,
    monthly = false,
    projectList = [],
    withinLimit,
    items = [],
    plan = '',
    brief = false
  const iso = (d) =>
    [d.getFullYear(), ...[d.getMonth() + 1, d.getDate()].map((v) => String(v).padStart(2, '0'))].join('-')
  const plus = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
  const monday = (d) => plus(d, -((d.getDay() + 6) % 7))
  const unit = (isMonthly = monthly) => (isMonthly ? '月' : '周')
  const current = (isMonthly = monthly) => {
    const today = new Date()
    return isMonthly ? new Date(today.getFullYear(), today.getMonth(), 1) : monday(today)
  }
  const offset = (n, d = start, isMonthly = monthly) =>
    isMonthly ? new Date(d.getFullYear(), d.getMonth() + n, 1) : plus(d, 7 * n)
  const key = (d = start, isMonthly = monthly) =>
    storage + (isMonthly ? 'monthly-draft:' : 'weekly-draft:') + iso(d)
  const range = () => iso(start) + ' 至 ' + iso(plus(offset(1), -1))
  const period = (isMonthly = monthly) => (isMonthly ? { period: 'month' } : {})
  const label = (path) => path?.split(/[\\/]/).filter(Boolean).at(-1) || '未标明项目'
  const currentJob = () => (start ? weeklyJobs.get(key()) : null)
  function latestPendingJob() {
    let running = null,
      finished = null
    for (const job of weeklyJobs.values()) {
      if (job.storage !== storage) continue
      if (job.state === 'running') {
        if (!running || job.updatedAt > running.updatedAt) running = job
      } else if (!job.applied) {
        if (!finished || job.updatedAt > finished.updatedAt) finished = job
      }
    }
    return running || finished
  }
  function syncTabBadge() {
    const btn = $('#weekly-open')
    if (!btn) return
    const pending = latestPendingJob()
    btn.dataset.badge = !pending ? '' : pending.state === 'running' ? 'running' : pending.state === 'done' ? 'done' : 'error'
  }
  function close() {
    panel.dataset.dirty = ''
    panel.replaceChildren()
    projectList = []
    items = []
    plan = ''
    start = null
    monthly = false
    show(false)
    tabs.hidden = true
    syncTabBadge()
  }
  function show(open) {
    $('#page').hidden = open
    panel.hidden = !open
    for (const id of ['share', 'source-toggle', 'run', 'more-btn']) $('#' + id).hidden = open
    $('#weekly-open').classList.toggle('active', open)
    $('#stats-open').classList.toggle('active', !open)
    if (open && !start) {
      const pending = latestPendingJob()
      if (pending) {
        monthly = pending.monthly
        load(pending.start)
      } else {
        load(current())
      }
    } else if (open && start) {
      const job = currentJob()
      if (job) {
        if (job.state === 'running') applyRunningUi(job)
        else consumeJob(job, false)
      }
    }
    syncTabBadge()
  }
  function focus(target) {
    if (!start && target?.start) {
      monthly = !!target.monthly
      load(target.start)
    }
    show(true)
    if (target?.start && (+start !== +target.start || monthly !== !!target.monthly)) {
      switchPeriod(target.start, !!target.monthly)
    }
  }
  on('#stats-open', () => show(false))
  on('#weekly-open', () => show(true))
  function projects() {
    const workspaces = ctx.workspaces.list.getSnapshot()
    const archived = new Set(workspaces.archivedSessionIds || [])
    const byId = ctx.sessions.list.getSnapshot().byId || {}
    const map = new Map()
    for (const [id, row] of Object.entries(byId)) {
      if (archived.has(id) || row.origin === 'subagent') continue
      const path = row.cwd || row.header?.cwd || ''
      if (!map.has(path)) map.set(path, { path, ids: [], selected: false })
      map.get(path).ids.push(id)
    }
    return [...map.values()]
  }
  function applyRunningUi(job) {
    const running = job?.state === 'running'
    const fields = $('#wk-fields')
    if (!fields) return
    fields.disabled = running
    $('#wk-cancel').hidden = !running
    if (job?.status) $('#wk-status').textContent = job.status
    controls()
  }
  function consumeJob(job, fromLiveEvent = false) {
    if (!job || job.applied) return
    const statusEl = $('#wk-status')
    const savedEl = $('#wk-saved')
    if (job.state === 'done') {
      const prevItems = fromLiveEvent ? items.slice() : job.prevItems || []
      const week = start
      const wasMonthly = monthly
      const jobKey = job.key
      items = job.items
      job.applied = true
      job.notified = true
      weeklyJobs.delete(job.key)
      if (job.saved) {
        panel.dataset.dirty = ''
        if (savedEl) savedEl.textContent = '已自动保存'
      } else {
        changed()
      }
      draw()
      if (statusEl) statusEl.textContent = job.status
      applyRunningUi(null)
      syncTabBadge()
      if (!panel.hidden) {
        $('#wk-paper').scrollIntoView({ block: 'nearest' })
        if (fromLiveEvent && prevItems.length) {
          notify('已重新生成 ' + job.items.length + ' 项汇报', '撤销', () => {
            if (week !== start || wasMonthly !== monthly) return
            items = prevItems
            if (writeDraftStorage(jobKey, { items: stripRefs(items), plan })) {
              panel.dataset.dirty = ''
              if (savedEl) savedEl.textContent = '已恢复上一版'
            } else {
              changed()
            }
            draw()
          })
        }
      }
      return
    }
    if (job.state === 'error' || job.state === 'aborted') {
      job.applied = true
      job.notified = true
      weeklyJobs.delete(job.key)
      if (statusEl) statusEl.textContent = job.status
      applyRunningUi(null)
      syncTabBadge()
    }
  }
  function onJobUpdate(job) {
    if (signal.aborted || job.storage !== storage) return
    syncTabBadge()
    if (start && key() === job.key) {
      if (job.state === 'running') {
        applyRunningUi(job)
        return
      }
      if (!panel.hidden) {
        consumeJob(job, true)
        return
      }
    }
    if (job.state === 'done' && !job.notified) {
      job.notified = true
      notify(
        '工作' + job.unit + '报已生成' + (job.saved ? '并保存' : '') + '（' + job.items.length + ' 项）',
        '查看',
        () => onOpenWeekly?.({ start: job.start, monthly: job.monthly }),
      )
    } else if (job.state === 'error' && !job.notified) {
      job.notified = true
      notify('工作' + job.unit + '报生成未完成', '查看', () =>
        onOpenWeekly?.({ start: job.start, monthly: job.monthly }),
      )
    }
  }
  weeklyListeners.add(onJobUpdate)
  signal.addEventListener('abort', () => weeklyListeners.delete(onJobUpdate))
  queueMicrotask(() => {
    if (signal.aborted) return
    syncTabBadge()
    const pending = latestPendingJob()
    if (!pending) return
    if (pending.state === 'done' && !pending.notified) {
      pending.notified = true
      notify(
        '工作' + pending.unit + '报已生成' + (pending.saved ? '并保存' : '') + '（' + pending.items.length + ' 项）',
        '查看',
        () => onOpenWeekly?.({ start: pending.start, monthly: pending.monthly }),
      )
    } else if (pending.state === 'error' && !pending.notified) {
      pending.notified = true
      notify('工作' + pending.unit + '报生成未完成', '查看', () =>
        onOpenWeekly?.({ start: pending.start, monthly: pending.monthly }),
      )
    } else if (pending.state === 'running') {
      notify('正在后台生成工作' + pending.unit + '报…', '查看', () =>
        onOpenWeekly?.({ start: pending.start, monthly: pending.monthly }),
      )
    }
  })
  function load(d) {
    start = d
    const u = unit()
    const job = currentJob()
    projectList = projects()
    withinLimit = projectList.reduce((n, p) => n + p.ids.length, 0) <= 500
    for (const project of projectList) {
      project.selected = job?.selectedPaths ? job.selectedPaths.has(project.path) : withinLimit
    }
    const draft = readStore(key(), null)
    items = Array.isArray(draft?.items)
      ? draft.items
          .filter(
            (x) =>
              x && typeof x.work === 'string' && typeof x.gain === 'string' && typeof x.project === 'string',
          )
          .map((x) => ({ ...x, refs: [] }))
      : []
    plan = typeof draft?.plan === 'string' ? draft.plan : ''
    panel.innerHTML = `
      <div class="wk-wrap">
        <div class="wk-bar wk-top">
          <div class="wk-dates">
            <button id="wk-prev" aria-label="上一${u}">‹</button>
            <b>${range().replaceAll('-', '.').replace(' 至 ', '  —  ')}</b>
            <button id="wk-next" aria-label="下一${u}" ${d >= current() ? 'disabled' : ''}>›</button>
          </div>
          <button id="wk-now" class="btn-outline" ${+d === +current() ? 'disabled' : ''}>本${u}</button>
          <div class="seg wk-period" role="group" aria-label="汇报周期">
            <button id="wk-week" aria-pressed="${!monthly}" class="${monthly ? '' : 'active'}">按周</button>
            <button id="wk-month" aria-pressed="${monthly}" class="${monthly ? 'active' : ''}">按月</button>
          </div>
          <span class="grow"></span>
          <small id="wk-saved" title="草稿只保存在当前浏览器，原始依据不随草稿保存。"></small>
          <button id="wk-save" class="btn-outline">保存草稿</button>
          <button id="wk-save-livepage" class="btn-outline" title="将当前成稿另存为全局活页，便于归档与局域网分享">另存为活页</button>
          <button id="wk-copy" class="btn-primary">${icon('copy')}复制${u}报</button>
        </div>
        <div class="wk-grid">
          <section class="wk-source">
            <div class="wk-bar">
              <h3>${icon('folder', 19)}项目范围</h3>
              <span class="grow"></span>
              <button id="wk-toggle">${withinLimit ? '清空选择' : '全选项目'}</button>
            </div>
            <small id="wk-count"></small>
            <fieldset id="wk-fields">
              <div class="wk-projects">${
                projectList
                  .map(
                    (v, i) => `<label title="${esc(v.path)}">
                <input type="checkbox" data-project="${i}" ${v.selected ? 'checked' : ''}><i style="--color:${['#4372da', '#178674', '#9861ce', '#b86c32'][i % 4]}">${esc(Array.from(label(v.path))[0])}</i>
                <span class="clip">${esc(label(v.path))}</span><small>${v.ids.length} 个会话</small></label>`,
                  )
                  .join('') || '<p class="wk-none">暂无未归档会话，可在右侧手动补充。</p>'
              }</div>
              <button class="btn-primary" id="wk-generate"></button>
            </fieldset>
            <div class="wk-bar wk-progress"><p role="status" id="wk-status"></p><button hidden id="wk-cancel" class="btn-outline">取消</button></div>
            <div class="wk-private">${icon('info', 15)}<span>读取所选项目近期答复，由默认模型直接整理。</span></div>
          </section>
          <section class="wk-sheet">
            <div class="wk-mast">
              <svg aria-hidden="true" viewBox="0 0 420 142" preserveAspectRatio="xMaxYMax meet">
                <defs><linearGradient id="wk-sky" x1="0" x2="1" y1="0" y2="0"><stop stop-color="#9fcfff" stop-opacity="0"/><stop offset="1" stop-color="#a7d1ff" stop-opacity=".45"/></linearGradient></defs>
                <path d="M0 0H420V142H0Z" fill="url(#wk-sky)"/>
                <circle cx="342" cy="101" r="48" fill="#fff" opacity=".85"/>
                <path d="M67 142L175 96 215 108 301 72 345 98 420 54V142" fill="#c9dffa"/>
                <path d="M103 142L207 112 230 115 271 99 333 123 393 89 420 97V142" fill="#a6caf5"/>
                <path d="M180 142L295 114 319 118 420 78V142" fill="#7da8eb"/>
                <path d="M245 142L325 128 365 110 390 116 420 103V142" fill="#517fda"/>
                <path d="M26 137C95 122 172 66 140 58C105 50 153 134 248 59" fill="none" stroke="#628cd4" stroke-width="1.6" stroke-dasharray="5 5"/>
                <g transform="rotate(-9 263 48)"><path d="M211 42L318 20 261 56Z" fill="#5885eb"/><path d="M246 52L318 20 251 76Z" fill="#254fac"/><path d="M251 76L260 51 318 20Z" fill="#92baff"/><path d="M257 54L318 20 289 82Z" fill="#3564d2"/></g>
              </svg>
              <h2>工作${u}报</h2><span>${iso(start).replaceAll('-', '.')}　—　${iso(plus(offset(1), -1)).replaceAll('-', '.')}</span>
            </div>
            <div class="wk-body">
              <div class="wk-bar wk-mode">
                <small id="wk-stats"></small>
                <span class="grow"></span>
                <button id="wk-add">${icon('add')}手动补充</button>
                <div class="seg"><button id="wk-formal">正式版</button><button id="wk-brief">简洁版</button></div>
              </div>
              <article id="wk-paper"></article>
              <div id="wk-items" hidden></div>
              <div class="wk-planbox"><h3>${icon('list', 18)}下${u}计划</h3><textarea rows="1" id="wk-plan" aria-label="下${u}计划" placeholder="写下待办，每行一项…"></textarea></div>
            </div>
            <div class="wk-bar wk-end"><small>草稿仅保存在当前浏览器</small><span class="grow"></span><button id="wk-delete">${icon('trash', 14)}清除草稿</button></div>
          </section>
        </div>
      </div>`
    $('#wk-plan').value = plan
    $('#wk-plan').rows = Math.min(8, plan.split('\n').length)
    $('#wk-plan').oninput = (e) => {
      plan = e.target.value
      e.target.style.height = 'auto'
      e.target.style.height = Math.min(280, e.target.scrollHeight + 4) + 'px'
      changed()
      preview()
    }
    $('#wk-saved').textContent = draft ? '已恢复草稿' : ''
    on('#wk-week', () => !monthly || switchPeriod(null, false))
    on('#wk-month', () => monthly || switchPeriod(null, true))
    on('#wk-prev', () => switchPeriod(offset(-1)))
    on('#wk-next', () => switchPeriod(offset(1)))
    on('#wk-now', () => switchPeriod(current()))
    on('#wk-save', () => {
      if (writeStore(key(), { items: stripRefs(items), plan })) {
        $('#wk-saved').textContent = '草稿已保存'
        panel.dataset.dirty = ''
      }
    })
    on('#wk-delete', () => {
      if (!window.confirm('清除当前汇报的本地草稿和编辑内容？')) return
      const running = currentJob()
      if (running) {
        running.ac.abort()
        weeklyJobs.delete(running.key)
        syncTabBadge()
      }
      if (writeStore(key(), null)) load(start)
    })
    on('#wk-add', () => append([{ project: '', work: '', gain: '', pending: false, refs: [] }], true))
    on('#wk-copy', async () => notify((await copyText(reportText)) ? '已复制' + u + '报' : '请选中预览文字手动复制'))
    on('#wk-save-livepage', () => void saveAsLivepage())
    on('#wk-formal', () => {
      brief = false
      preview()
    })
    on('#wk-brief', () => {
      brief = true
      preview()
    })
    on('#wk-generate', () => void generate())
    on('#wk-cancel', () => currentJob()?.ac.abort())
    on('#wk-toggle', () => {
      if (currentJob()?.state === 'running') return
      const all = !projectList.some((p) => p.selected)
      for (const cb of $$('[data-project]')) cb.checked = projectList[+cb.dataset.project].selected = all
      $('#wk-status').textContent = ''
      controls()
    })
    for (const cb of $$('[data-project]'))
      cb.onchange = () => {
        projectList[+cb.dataset.project].selected = cb.checked
        $('#wk-status').textContent = ''
        controls()
      }
    panel.dataset.dirty = ''
    panel.scrollTop = 0
    controls()
    draw()
    if (job) {
      if (job.state === 'running') applyRunningUi(job)
      else consumeJob(job, false)
    }
  }
  function changed() {
    panel.dataset.dirty = 'yes'
    $('#wk-saved').textContent = '尚未保存'
  }
  function switchPeriod(d, byMonth = monthly) {
    if (panel.dataset.dirty && !window.confirm('有未保存的汇报更改，放弃更改并切换周期？')) return
    monthly = byMonth
    load(d || current())
  }
  const chosenIds = () => projectList.filter((v) => v.selected).flatMap((v) => v.ids)
  // Take one recent excerpt per project per pass before filling the remaining budget.
  function recommend(list, isMonthly) {
    const groups = new Map()
    for (const x of list) {
      x.chosen = false
      if (!groups.has(x.path)) groups.set(x.path, [])
      groups.get(x.path).push(x)
    }
    // Spread monthly picks across the month, even for a single busy project.
    if (isMonthly) {
      for (const group of groups.values()) {
        const counts = new Map()
        const ranked = group.map((record) => {
          const week = +monday(new Date(record.time))
          const rank = counts.get(week) || 0
          counts.set(week, rank + 1)
          return { record, rank }
        })
        ranked.sort((a, b) => a.rank - b.rank)
        groups.set(group[0].path, ranked.map((item) => item.record))
      }
    }
    let count = 0,
      remaining = 24000
    for (let i = 0; groups.size && count < 40; i++) {
      for (const [path, group] of groups) {
        const x = group[i]
        if (!x) {
          groups.delete(path)
          continue
        }
        const size = x.text.trim().length
        if (!size || size > remaining) continue
        x.chosen = true
        remaining -= size
        if (++count === 40) break
      }
    }
    return list.filter((x) => x.chosen)
  }
  function controls() {
    const genBtn = $('#wk-generate')
    if (!genBtn) return
    const ids = chosenIds()
    const count = projectList.filter((p) => p.selected).length
    const isNow = +start === +current()
    const running = currentJob()?.state === 'running'
    genBtn.disabled = !ids.length || ids.length > 500 || running
    genBtn.textContent = items.length
      ? '重新生成汇报'
      : '生成' + (isNow ? '本' : '该') + unit() + '汇报'
    $('#wk-toggle').textContent = count ? '清空选择' : '全选项目'
    $('#wk-toggle').hidden = !projectList.length || (!count && !withinLimit)
    $('#wk-toggle').disabled = running
    $('#wk-count').textContent = !projectList.length
      ? ''
      : ids.length > 500 || (!count && !withinLimit)
        ? '请缩小范围至 500 个会话以内'
        : (count && count === projectList.length ? '全部 ' : '') +
          count +
          ' 个项目 · ' +
          ids.length +
          ' 个会话'
  }
  async function postApi(kind, payload, ac) {
    const response = await fetch(apiUrl('/livepage-api/weekly/' + kind), {
      method: 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
      signal: ac.signal,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const data = await response.json().catch(() => null)
    if (ac.signal.aborted) throw new DOMException('Aborted', 'AbortError')
    if (!response.ok || !data?.ok)
      throw Error(data?.message || '汇报接口未就绪，请检查插件版本并重启 DSH Web。')
    return data
  }
  function generate() {
    if (currentJob()?.state === 'running') return
    const liveIds = new Set(projects().flatMap((p) => p.ids))
    const ids = chosenIds().filter((id) => liveIds.has(id))
    if (!ids.length) {
      $('#wk-status').textContent = '可用会话已变化，请重新打开汇报。'
      return
    }
    const paths = new Map(projectList.flatMap((v) => v.ids.map((id) => [id, v.path])))
    const jobStart = start
    const jobEnd = offset(1)
    const jobMonthly = monthly
    const jobPeriod = period(jobMonthly)
    const jobKey = key(jobStart, jobMonthly)
    const job = {
      key: jobKey,
      storage,
      start: jobStart,
      monthly: jobMonthly,
      unit: unit(jobMonthly),
      selectedPaths: new Set(projectList.filter((p) => p.selected).map((p) => p.path)),
      ac: new AbortController(),
      state: 'running',
      status: '正在读取所选项目会话…',
      items: null,
      prevItems: items.slice(),
      initialPlan: plan,
      saved: false,
      applied: false,
      notified: false,
      updatedAt: Date.now(),
    }
    weeklyJobs.set(jobKey, job)
    notifyWeeklyJobs(job)
    ;(async () => {
      try {
        const readData = await postApi('read', { ...jobPeriod, ids, start: +jobStart, end: +jobEnd }, job.ac)
        if (weeklyJobs.get(jobKey) !== job) return
        const records = readData.records.map((x) => ({
          ...x,
          path: paths.get(x.id),
          project: label(paths.get(x.id)),
          original: x.text,
          chosen: false,
        }))
        const chosen = recommend(records, jobMonthly)
        const notes = []
        if (chosen.length < records.length)
          notes.push('已选取 ' + chosen.length + ' / ' + records.length + ' 条近期答复')
        if (readData.failed) notes.push(readData.failed + ' 个会话读取失败')
        if (readData.omitted) notes.push('另有 ' + readData.omitted + ' 条超出上限')
        if (!chosen.length) {
          job.state = 'error'
          job.status =
            '该时段没有可用答复，可切换周期或手动补充。' +
            (readData.failed ? ' ' + readData.failed + ' 个会话读取失败。' : '')
          job.updatedAt = Date.now()
          notifyWeeklyJobs(job)
          return
        }
        if (!readData.route) {
          job.state = 'error'
          job.status = '默认模型不可用，请检查模型配置或手动补充。'
          job.updatedAt = Date.now()
          notifyWeeklyJobs(job)
          return
        }
        job.status = '正在由 ' + readData.route.provider + ' / ' + readData.route.model + ' 生成汇报…'
        job.updatedAt = Date.now()
        notifyWeeklyJobs(job)
        const genData = await postApi(
          'generate',
          {
            ...jobPeriod,
            route: readData.route,
            records: chosen.map((x) => x.text.trim().slice(0, 2500)),
            confirmed: true,
          },
          job.ac,
        )
        if (weeklyJobs.get(jobKey) !== job) return
        const generated = genData.items.map((v) => {
          const refs = v.sources.map((n) => chosen[n - 1])
          return {
            project: [...new Set(refs.map((x) => x.project))].join('、'),
            work: v.work,
            gain: v.gain,
            pending: v.pending,
            refs,
          }
        })
        const storedDraft = readDraftStorage(jobKey)
        const latestPlan =
          !signal.aborted && start && key() === jobKey
            ? plan
            : typeof storedDraft?.plan === 'string'
              ? storedDraft.plan
              : job.initialPlan || ''
        const persisted = writeDraftStorage(jobKey, { items: stripRefs(generated), plan: latestPlan })
        job.state = 'done'
        job.items = generated
        job.saved = persisted
        job.status =
          '已生成 ' +
          generated.length +
          ' 项' +
          (persisted ? '并自动保存' : '（浏览器存储不足，未能自动保存）') +
          '，请对照依据核实。' +
          (notes.length ? '（' + notes.join('，') + '）' : '')
        job.updatedAt = Date.now()
        notifyWeeklyJobs(job)
      } catch (e) {
        if (weeklyJobs.get(jobKey) !== job) return
        job.state = job.ac.signal.aborted ? 'aborted' : 'error'
        job.status = job.ac.signal.aborted ? '已取消操作。' : e.message
        job.updatedAt = Date.now()
        notifyWeeklyJobs(job)
      }
    })()
  }
  let editing = -1
  let reportText = ''
  function append(list, manual = false) {
    const index = items.length
    items.push(...list)
    changed()
    draw()
    if (manual) edit(index)
    else $('#wk-paper').scrollIntoView({ block: 'nearest' })
  }
  function edit(i) {
    editing = i
    const v = items[i],
      box = $('#wk-items')
    box.hidden = false
    box.innerHTML = `<div class="wk-bar"><b>编辑工作记录</b><span class="grow"></span><button data-remove="${i}">${icon('trash', 14)}移除</button></div>
      <div class="wk-bar"><input data-field="project" placeholder="项目名称" aria-label="项目名称" value="${esc(v.project)}">
      <label><input type="checkbox" data-field="pending" ${v.pending ? 'checked' : ''}> 待跟进</label></div>
      <textarea rows="3" placeholder="工作内容" aria-label="工作内容" data-field="work">${esc(v.work)}</textarea>
      <textarea rows="2" placeholder="实际收获（正式版展示）" aria-label="实际收获" data-field="gain">${esc(v.gain)}</textarea>
      <div class="wk-bar"><small>修改会同步到正文</small><span class="grow"></span><button class="btn-primary" id="wk-done">完成编辑</button></div>`
    on('#wk-done', draw)
    box.querySelector('[data-remove]').onclick = () => {
      const removed = items.splice(i, 1)[0],
        week = start,
        wasMonthly = monthly
      changed()
      draw()
      notify('已移除工作记录', '撤销', () => {
        if (week !== start || wasMonthly !== monthly) return
        items.splice(i, 0, removed)
        changed()
        draw()
      })
    }
    for (const input of box.querySelectorAll('[data-field]'))
      input.oninput = () => {
        v[input.dataset.field] = input.type === 'checkbox' ? input.checked : input.value
        changed()
        preview(input.type !== 'checkbox')
        if (input.type === 'checkbox') {
          input.focus({ preventScroll: true })
          box.scrollIntoView({ block: 'nearest' })
        }
      }
    preview()
    box.querySelector('[data-field=work]').focus({ preventScroll: true })
    box.scrollIntoView({ block: 'nearest' })
  }
  function draw() {
    editing = -1
    $('#wk-items').hidden = true
    $('#wk-items').replaceChildren()
    preview()
  }
  function preview(typing = false) {
    if (!typing) controls()
    $('#wk-brief').classList.toggle('active', brief)
    $('#wk-formal').classList.toggle('active', !brief)
    const lines = ['工作' + unit() + '报　' + range()]
    const paper = $('#wk-paper')
    const expanded = new Set([...paper.querySelectorAll('details[open]')].map((el) => el.dataset.ref))
    let html = ''
    const done = items.filter((v) => !v.pending && v.work.trim()).length
    const todo = items.filter((v) => v.pending && v.work.trim()).length
    $('#wk-stats').textContent = done + todo ? done + ' 项进展　' + todo + ' 项待跟进' : '尚未添加工作记录'
    for (const pending of [false, true]) {
      const rows = items.map((v, i) => ({ v, i })).filter(({ v }) => !!v.pending === pending)
      const heading = pending ? '待跟进' : '本' + unit() + '进展'
      if (rows.some(({ v }) => v.work.trim())) lines.push('', heading)
      html +=
        '<div class="wk-block ' +
        (pending ? 'pending' : '') +
        '"><h3>' +
        icon(pending ? 'history' : 'check', 18) +
        heading +
        '</h3>'
      if (!rows.length)
        html +=
          '<button class="wk-empty" data-new="' +
          Number(pending) +
          '">' +
          icon('add', 15) +
          (pending ? '添加需要跟进的事项' : '添加本' + unit() + '完成的工作') +
          '</button>'
      for (const { v, i } of rows) {
        if (v.work.trim())
          lines.push(
            (v.project ? v.project + '｜' : '') +
              v.work.trim() +
              (!brief && v.gain.trim() ? ' ' + v.gain.trim() : ''),
          )
        html += `<div class="wk-point ${i === editing ? 'editing' : ''}">
          <button class="wk-pencil" data-open="${i}" title="编辑这条记录" aria-label="编辑记录 ${i + 1}">${icon('edit', 15)}</button>
          ${v.project ? '<b>' + esc(v.project) + '</b>' : ''}<div class="wk-work">${esc(v.work.trim() || '点击右侧铅笔填写工作内容')}</div>
          ${!brief && v.gain.trim() ? '<div class="wk-gain">' + esc(v.gain.trim()) + '</div>' : ''}
          ${v.refs.length ? '<details data-ref="' + i + '" ' + (expanded.has(String(i)) ? 'open' : '') + '><summary>查看依据</summary>' + v.refs.map((x) => '<p>' + esc(x.project) + ' · ' + esc(x.id.slice(-8)) + ' #' + x.seq + '\n' + esc(x.original) + '</p>').join('') + '</details>' : ''}
        </div>`
      }
      html += '</div>'
    }
    if (plan.trim()) lines.push('', '下' + unit() + '计划', plan.trim())
    reportText = lines.join('\n')
    $('#wk-copy').disabled = lines.length === 1
    if ($('#wk-save-livepage')) $('#wk-save-livepage').disabled = lines.length === 1
    if (typing) {
      // Leave the editor in place, including caret and IME composition.
      const template = document.createElement('template')
      template.innerHTML = html
      const next = template.content.querySelector('.editing')
      const current = paper.querySelector('.editing')
      current.replaceChildren(...next.childNodes)
      current.querySelector('button').onclick = draw
      return
    }
    const editor = $('#wk-items')
    panel.querySelector('.wk-body').insertBefore(editor, panel.querySelector('.wk-planbox'))
    paper.innerHTML = html
    if (editing >= 0) paper.querySelector('.editing').after(editor)
    for (const btn of paper.querySelectorAll('[data-open]'))
      btn.onclick = () => (editing === +btn.dataset.open ? draw() : edit(+btn.dataset.open))
    for (const btn of paper.querySelectorAll('[data-new]'))
      btn.onclick = () =>
        append([{ project: '', work: '', gain: '', pending: !!+btn.dataset.new, refs: [] }], true)
  }
  function buildReportHtml(baseName) {
    const u = unit(),
      title = '工作' + u + '报 · ' + range()
    const section = (heading, rows, accent) => {
      if (!rows.length) return ''
      return (
        '<section class="blk"><h2><i style="background:' +
        accent +
        '"></i>' +
        esc(heading) +
        '</h2>' +
        rows
          .map(
            (v) =>
              '<div class="pt">' +
              (v.project ? '<b>' + esc(v.project) + '</b>' : '') +
              '<p>' +
              esc(v.work.trim()) +
              '</p>' +
              (!brief && v.gain.trim() ? '<small>' + esc(v.gain.trim()) + '</small>' : '') +
              '</div>',
          )
          .join('') +
        '</section>'
      )
    }
    const doneRows = items.filter((v) => !v.pending && v.work.trim())
    const todoRows = items.filter((v) => v.pending && v.work.trim())
    const planLines = plan
      .split(/\r?\n/)
      .map((x) => x.trim())
      .filter(Boolean)
    return (
      '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<meta name="livepage-category" content="工作汇报"><title>' +
      esc(title) +
      '</title><style>' +
      ':root{--bg:#f4f7f9;--card:#fff;--ink:#132433;--sub:#4a5f72;--muted:#6c8092;--line:#dce5ec;--c:#067b68}' +
      '@media(prefers-color-scheme:dark){:root{--bg:#10151c;--card:#171e27;--ink:#ecf2f8;--sub:#a5b5c6;--muted:#7d8fa2;--line:#283443;--c:#20b496}}' +
      '*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:14.5px/1.68 "PingFang SC","Microsoft YaHei",sans-serif;padding:28px 16px 48px}' +
      '.doc{max-width:780px;margin:0 auto;background:var(--card);border:1px solid var(--line);border-radius:16px;overflow:hidden}' +
      'header{padding:26px 32px;border-bottom:1px solid var(--line);background:linear-gradient(120deg,var(--card),rgba(6,123,104,.08))}' +
      'h1{margin:0;font-size:24px;letter-spacing:-.4px}header p{margin:6px 0 0;color:var(--muted);font-size:13px}' +
      'main{padding:8px 32px 28px}.blk{padding:18px 0;border-bottom:1px solid var(--line)}.blk:last-child{border-bottom:0}' +
      'h2{margin:0 0 12px;font-size:16px;display:flex;align-items:center;gap:8px}h2 i{width:8px;height:8px;border-radius:3px;display:inline-block}' +
      '.pt{padding:8px 0}.pt b{display:block;font-size:13.5px;color:var(--c);margin-bottom:2px}.pt p{margin:0}.pt small{display:block;margin-top:3px;color:var(--sub);font-size:13px}' +
      'ul{margin:0;padding-left:20px}li{margin:5px 0}footer{padding:14px 32px;border-top:1px solid var(--line);font-size:12px;color:var(--muted)}' +
      '</style></head><body><article class="doc"><header><h1>工作' +
      u +
      '报</h1><p>' +
      esc(range()) +
      ' · ' +
      (brief ? '简洁版' : '正式版') +
      '</p></header><main>' +
      section('本' + u + '进展', doneRows, '#067b68') +
      section('待跟进', todoRows, '#c27816') +
      (planLines.length
        ? '<section class="blk"><h2><i style="background:#036c9c"></i>下' +
          u +
          '计划</h2><ul>' +
          planLines.map((l) => '<li>' + esc(l) + '</li>').join('') +
          '</ul></section>'
        : '') +
      '</main><footer>由工作汇报手动另存 · ' +
      esc(baseName) +
      '</footer></article></body></html>'
    )
  }
  async function saveAsLivepage() {
    const baseName = monthly ? '工作月报_' + iso(start).slice(0, 7) : '工作周报_' + iso(start)
    if (
      !window.confirm(
        '将当前成稿另存为全局活页「' +
          baseName +
          '」？\n仅保存已整理的汇报正文，不包含原始会话摘录；同名活页会自动递增版本号。',
      )
    )
      return
    const btn = $('#wk-save-livepage')
    btn.disabled = true
    btn.textContent = '正在保存…'
    try {
      const r = await fetch(apiUrl('/livepage-api/weekly/save'), {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: baseName, html: buildReportHtml(baseName) }),
        signal,
      })
      let data = null
      try {
        data = await r.json()
      } catch {}
      if (!r.ok || !data?.ok) throw Error(data?.message || '保存为活页失败，请确认已加载新版 DSH 宿主')
      if (typeof onSavedLivepage === 'function') onSavedLivepage(baseName, data.version)
      else notify('已另存为活页「' + baseName + '」V' + (data.version || 1))
    } catch (e) {
      if (!signal.aborted) notify(e.message || '另存为活页失败')
    } finally {
      if (btn?.isConnected) {
        btn.disabled = false
        btn.textContent = '另存为活页'
      }
    }
  }
  return {
    close,
    focus,
    open(enabled) {
      close()
      tabs.hidden = !enabled
    },
  }
}
