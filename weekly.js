// Parent-owned UI. Session data and drafts never cross the preview iframe boundary.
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
  onSavedLivepage,
}) {
  const panel = $('#weekly')
  const tabs = $('#weekly-tabs')
  let start,
    monthly = false,
    active,
    projectList = [],
    records = [],
    withinLimit,
    route,
    items = [],
    plan = '',
    brief = false
  const iso = (d) =>
    [d.getFullYear(), ...[d.getMonth() + 1, d.getDate()].map((v) => String(v).padStart(2, '0'))].join('-')
  const plus = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
  const monday = (d) => plus(d, -((d.getDay() + 6) % 7))
  const unit = () => monthly ? '月' : '周'
  const current = () => {
    const today = new Date()
    return monthly ? new Date(today.getFullYear(), today.getMonth(), 1) : monday(today)
  }
  const offset = (n) => monthly
    ? new Date(start.getFullYear(), start.getMonth() + n, 1)
    : plus(start, 7 * n)
  const key = () => storage + (monthly ? 'monthly-draft:' : 'weekly-draft:') + iso(start)
  const range = () => iso(start) + ' 至 ' + iso(plus(offset(1), -1))
  const period = () => monthly ? { period: 'month' } : {}
  const label = (path) => path?.split(/[\\/]/).filter(Boolean).at(-1) || '未标明项目'
  const selected = () => records.filter((v) => v.chosen)
  function clearRead() {
    active?.abort()
    active = null
    records = []
    route = null
  }
  function close() {
    clearRead()
    panel.dataset.dirty = ''
    panel.replaceChildren()
    projectList = []
    items = []
    plan = ''
    start = null
    monthly = false
    show(false)
    tabs.hidden = true
  }
  function show(open) {
    $('#page').hidden = open
    panel.hidden = !open
    for (const id of ['share', 'source-toggle', 'run', 'more-btn']) $('#' + id).hidden = open
    $('#weekly-open').classList.toggle('active', open)
    $('#stats-open').classList.toggle('active', !open)
    if (open && !start) load(current())
  }
  on('#stats-open', () => show(false))
  on('#weekly-open', () => show(true))
  signal.addEventListener('abort', clearRead)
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
  function load(d) {
    clearRead()
    start = d
    const u = unit()
    projectList = projects()
    withinLimit = projectList.reduce((n, p) => n + p.ids.length, 0) <= 500
    for (const project of projectList) project.selected = withinLimit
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
            <div class="wk-bar"><h3>${icon('folder', 19)}汇报素材</h3><span class="grow"></span><button id="wk-add">${icon('add')}手动补充</button></div>
            <fieldset id="wk-fields">
              <details ${withinLimit ? '' : 'open'} id="wk-projects"><summary>项目范围 <small id="wk-count"></small></summary>
                <button id="wk-toggle">${withinLimit ? '清空选择' : '全选项目'}</button>
                <div class="wk-projects">${
                  projectList
                    .map(
                      (v, i) => `<label title="${esc(v.path)}">
                <input type="checkbox" data-project="${i}" ${v.selected ? 'checked' : ''}><i style="--color:${['#4372da', '#178674', '#9861ce', '#b86c32'][i % 4]}">${esc(Array.from(label(v.path))[0])}</i>
                <span class="clip">${esc(label(v.path))}</span><small>${v.ids.length} 个会话</small></label>`,
                    )
                    .join('') || '<p>暂无未归档会话，可手动补充。</p>'
                }</div>
              </details>
              <button class="btn-outline" id="wk-read">整理本${u}会话</button>
              <div id="wk-picks" class="wk-bar" hidden><small id="wk-selected"></small><span class="grow"></span><button id="wk-reset"></button></div>
              <div id="wk-material"></div>
              <div id="wk-submit" hidden>
                <div id="wk-confirm"></div>
                <div class="wk-bar"><button class="btn-outline" id="wk-local">直接添加</button><button class="btn-primary" id="wk-send">确认发送并生成</button></div>
              </div>
            </fieldset>
            <div class="wk-bar"><p role="status" id="wk-status"></p><button hidden id="wk-cancel" class="btn-outline">取消</button></div>
            <div class="wk-private">${icon('info', 15)}<span>本地整理所选项目的最终答复，确认前不会发给模型。</span></div>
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
              <div class="wk-bar wk-mode"><small id="wk-stats"></small><span class="grow"></span><div class="seg"><button id="wk-formal">正式版</button><button id="wk-brief">简洁版</button></div></div>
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
      if (writeStore(key(), { items: items.map(({ refs, ...v }) => v), plan })) {
        $('#wk-saved').textContent = '草稿已保存'
        panel.dataset.dirty = ''
      }
    })
    on('#wk-delete', () => {
      if (!window.confirm('清除当前汇报的本地草稿和编辑内容？')) return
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
    on('#wk-local', () =>
      append(
        selected().map((x) => ({ project: x.project, work: x.text, gain: '', pending: false, refs: [x] })),
      ),
    )
    $('#wk-projects').ontoggle = () => {
      $('#wk-read').hidden = !!records.length && !$('#wk-projects').open
    }
    on('#wk-read', () => void read())
    on('#wk-send', generate)
    on('#wk-cancel', () => active?.abort())
    on('#wk-reset', () => {
      if (selected().length) {
        for (const x of records) x.chosen = false
      } else recommend()
      for (const cb of $$('[data-pick]')) cb.checked = records[+cb.dataset.pick].chosen
      controls()
    })
    function resetScope() {
      clearRead()
      $('#wk-material').replaceChildren()
      $('#wk-status').textContent = ''
      $('#wk-confirm').replaceChildren()
      controls()
    }
    on('#wk-toggle', () => {
      const all = !projectList.some((p) => p.selected)
      for (const cb of $$('[data-project]')) cb.checked = projectList[+cb.dataset.project].selected = all
      resetScope()
    })
    for (const cb of $$('[data-project]'))
      cb.onchange = () => {
        projectList[+cb.dataset.project].selected = cb.checked
        resetScope()
      }
    panel.dataset.dirty = ''
    panel.scrollTop = 0
    controls()
    draw()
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
  function recommend() {
    const groups = new Map()
    for (const x of records) {
      x.chosen = false
      if (!groups.has(x.path)) groups.set(x.path, [])
      groups.get(x.path).push(x)
    }
    // Spread monthly picks across the month, even for a single busy project.
    if (monthly) {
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
    let count = 0, remaining = 24000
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
  }
  function controls() {
    const ids = chosenIds()
    const count = projectList.filter((p) => p.selected).length
    const texts = selected().map((x) => x.text.trim())
    const n = texts.length
    const invalid = texts.some((t) => !t) || n > 40 || texts.join('').length > 24000
    $('#wk-read').disabled = !ids.length || ids.length > 500
    $('#wk-read').hidden = !!records.length && !$('#wk-projects').open
    $('#wk-read').textContent = records.length ? '重新整理会话' :
      '整理' + (+start === +current() ? '本' : '该') + unit() + '会话'
    $('#wk-toggle').textContent = count ? '清空选择' : '全选项目'
    $('#wk-toggle').hidden = !projectList.length || (!count && !withinLimit)
    $('#wk-count').textContent = ids.length > 500 || (!count && !withinLimit)
      ? '请缩小范围至 500 个会话以内'
      : (count && count === projectList.length ? '全部 ' : '') + count + ' 个项目 · ' + ids.length + ' 个会话'
    $('#wk-selected').textContent = '已选 ' + n + ' / ' + records.length + ' 条'
    $('#wk-reset').textContent = n ? '清空选择' : '自动选取'
    $('#wk-submit').hidden = $('#wk-picks').hidden = !records.length
    $('#wk-local').disabled = !n || texts.some((t) => !t)
    $('#wk-send').hidden = !route
    $('#wk-send').disabled = !n || invalid
    $('#wk-confirm').innerHTML = !route ? '' : invalid
      ? '<p>请选择 1–40 条非空材料，共不超过 24,000 字。</p>'
      : '<p>将向 DSH 默认模型 <b>' + esc(route.provider) + ' / ' + esc(route.model) +
        '</b> 发送所选摘录及整理指令，可能产生费用。请移除敏感信息。</p>' +
        (n ? '<details><summary>查看发送全文（' + texts.join('').length + ' 字）</summary>' +
          texts.map((v, i) => '<p class="wk-proof">[' + (i + 1) + '] ' + esc(v) + '</p>').join('') + '</details>' : '')
  }
  async function request(kind, payload, success) {
    const ac = (active = new AbortController())
    $('#wk-fields').disabled = true
    $('#wk-cancel').hidden = false
    $('#wk-status').textContent =
      kind === 'read' ? '正在本地读取会话…' : '正在生成汇报，取消无法撤回已提交的内容。'
    try {
      const response = await fetch(apiUrl('/livepage-api/weekly/' + kind), {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        signal: ac.signal,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await response.json().catch(() => null)
      if (ac.signal.aborted || active !== ac) return
      if (!response.ok || !data?.ok)
        throw Error(data?.message || '汇报接口未就绪，请检查插件版本并重启 DSH Web。')
      success(data)
    } catch (e) {
      if (active === ac) $('#wk-status').textContent = ac.signal.aborted ? '已取消操作。' : e.message
    } finally {
      if (active === ac) {
        active = null
        $('#wk-fields').disabled = false
        $('#wk-cancel').hidden = true
      }
    }
  }
  async function read() {
    const current = new Set(projects().flatMap((p) => p.ids))
    const ids = chosenIds().filter((id) => current.has(id))
    if (!ids.length) {
      $('#wk-status').textContent = '可用会话已变化，请重新打开汇报。'
      return
    }
    const paths = new Map(projectList.flatMap((v) => v.ids.map((id) => [id, v.path])))
    clearRead()
    controls()
    $('#wk-material').replaceChildren()
    $('#wk-confirm').replaceChildren()
    await request('read', { ...period(), ids, start: +start, end: +offset(1) }, (data) => {
      route = data.route
      records = data.records.map((x) => ({
        ...x,
        path: paths.get(x.id),
        project: label(paths.get(x.id)),
        original: x.text,
        chosen: false,
      }))
      recommend()
      $('#wk-projects').open = !records.length
      $('#wk-material').scrollTop = 0
      $('#wk-status').textContent =
        (!records.length ? '该时段没有可用答复，可切换周期或手动补充。' :
          selected().length < records.length ? (monthly ? '已按项目和周次选取部分答复，可调整。' : '已优先选取各项目较新的答复，可调整。') : '') +
        (data.failed ? data.failed + ' 个会话读取失败。' : '') +
        (data.omitted ? '另有 ' + data.omitted + ' 条超出上限，请缩小范围。' : '') +
        (!route ? '默认模型不可用，可手动整理。' : '')
      $('#wk-material').innerHTML = records
        .map(
          (x, i) => `
        <div class="wk-entry"><label><input type="checkbox" data-pick="${i}" ${x.chosen ? 'checked' : ''}> <b>${esc(x.project)}</b> · ${esc(new Date(x.time).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }))}</label>
        <span class="wk-snippet">${esc(x.text)}</span><details><summary>编辑摘录 · ${esc(x.id.slice(-8))} #${x.seq}</summary><p>${esc(x.original)}</p>
        <textarea aria-label="摘录 ${i + 1}" rows="3" maxlength="2500" data-edit="${i}">${esc(x.text)}</textarea></details></div>`,
        )
        .join('')
      for (const cb of $$('[data-pick]'))
        cb.onchange = () => {
          records[+cb.dataset.pick].chosen = cb.checked
          controls()
        }
      for (const input of $$('[data-edit]'))
        input.oninput = () => {
          records[+input.dataset.edit].text = input.value
          input.closest('.wk-entry').querySelector('.wk-snippet').textContent = input.value
          controls()
        }
      controls()
    })
  }
  function generate() {
    const chosen = selected().map((x) => ({ ...x }))
    const texts = chosen.map((x) => x.text.trim())
    if (!route || !texts.length || $('#wk-send').disabled || active) return
    request('generate', { ...period(), route, records: texts, confirmed: true }, (data) => {
      append(
        data.items.map((v) => {
          const refs = v.sources.map((n) => chosen[n - 1])
          return {
            project: [...new Set(refs.map((x) => x.project))].join('、'),
            work: v.work,
            gain: v.gain,
            pending: v.pending,
            refs,
          }
        }),
      )
      $('#wk-status').textContent = '已追加 ' + data.items.length + ' 项。请对照依据核实进展和收获。'
      for (const x of records) x.chosen = false
      for (const cb of $$('[data-pick]')) cb.checked = false
      controls()
    })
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
        week = start
      changed()
      draw()
      notify('已移除工作记录', '撤销', () => {
        if (week !== start) return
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
    $('#wk-send').textContent = items.length ? '确认发送并追加' : '确认发送并生成'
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
    const baseName = (monthly ? '工作月报_' + iso(start).slice(0, 7) : '工作周报_' + iso(start))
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
    open(enabled) {
      close()
      tabs.hidden = !enabled
    },
  }
}
