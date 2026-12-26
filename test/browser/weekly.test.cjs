const { chromium } = require('../helpers/playwright-loader.cjs').loadPlaywright()
const assert = require('node:assert/strict'),
  fs = require('node:fs')
;(async () => {
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    p.setDefaultTimeout(4500)
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    const code = fs.readFileSync(__dirname + '/../../client.js', 'utf8')
    await p.route('http://localhost/', (r) =>
      r.fulfill({ contentType: 'text/html', body: '<div id="app" style="height:870px"></div>' }),
    )
    await p.goto('http://localhost/')
    await p.clock.setFixedTime(new Date(2024, 1, 29, 12))
    await p.addScriptTag({
      content: code.slice(code.indexOf('const sampleHTML='), code.lastIndexOf('return {inject:')),
    })
    await p.evaluate(() => {
      const prefix = 'livepage:v1:' + location.origin + ':'
      const legacy = 'LivePage使用指南'
      localStorage.setItem(
        prefix + 'global',
        JSON.stringify([{ base: legacy, example: true, local: true, title: '活页使用指南', html: 'old' }]),
      )
      localStorage.setItem(prefix + 'prefs', JSON.stringify({ ['global/local/' + legacy]: { star: true } }))
      localStorage.setItem(
        prefix + 'categories:global',
        JSON.stringify({
          groups: [{ id: 'user', name: '常用模板', color: '#16a085', words: '' }],
          links: { ['i:' + legacy]: { id: 'user', manual: true, version: 1 } },
        }),
      )
      const list = (data) => ({ list: { getSnapshot: () => data, subscribe: () => () => {} } })
      window.requests = []
      window.genWork = '完成检查'
      window.fetch = async (url, init) => {
        let payload = { ok: true, entries: [], shares: [], networks: [], dir: '/tmp/test' }
        if (url.includes('/weekly/')) {
          const req = JSON.parse(init.body)
          window.requests.push({ url, body: req })
          payload = url.endsWith('/read')
            ? {
                ok: true,
                route: { provider: 'demo', model: 'example' },
                records: ['第一条依据', '第二条依据'].map((text, i) => ({
                  id: req.ids[0],
                  seq: i,
                  time: Date.now() - i * 1000,
                  text,
                })),
              }
            : { ok: true, items: [{ work: window.genWork, pending: false, gain: '便于后续核对', sources: [1] }] }
        }
        return new Response(JSON.stringify(payload))
      }
      window.remountPanel = () => {
        window.unmountPanel?.()
        window.unmountPanel = mount(document.querySelector('#app'), {
          workspaces: list({ items: [], archivedSessionIds: ['id3'] }),
          sessions: list({
            phase: 'ready',
            byId: {
              id1: { cwd: '/project/应用一' },
              id2: { cwd: '/project/应用二' },
              id3: { cwd: '/project/归档' },
              id4: { cwd: '/project/子任务', origin: 'subagent' },
            },
          }),
        })
      }
      window.remountPanel()
    })
    const guide = p.locator('.card.starred').filter({ hasText: '活页灵感中心' })
    await guide.waitFor()
    assert.match(await guide.locator('.adjust').innerText(), /常用模板/)
    assert.equal(await p.locator('.card').count(), 2)
    const open = async () => {
      await p.locator('.card-title', { hasText: '工作统计' }).click()
      await p.click('#weekly-open')
    }
    await open()
    assert.equal(await p.locator('[data-project]').count(), 2)
    assert(await p.locator('[data-project="0"]').isVisible())
    assert(await p.isEnabled('#wk-generate'))
    assert.equal(await p.innerText('#wk-generate'), '生成本周汇报')
    assert(await p.isHidden('#share'))
    assert.deepEqual(await p.evaluate(() => requests), [])
    await p.click('#wk-generate')
    await p.locator('.wk-point').waitFor()
    assert.equal(await p.innerText('#wk-generate'), '重新生成汇报')
    assert.deepEqual(await p.evaluate(() => requests[0].body.ids), ['id1', 'id2'])
    assert.deepEqual(await p.evaluate(() => requests[1].body), {
      confirmed: true,
      route: { provider: 'demo', model: 'example' },
      records: ['第一条依据', '第二条依据'],
    })
    assert.match(await p.innerText('#wk-paper'), /完成检查/)
    assert.match(await p.innerText('#wk-paper'), /便于后续核对/)
    assert.match(await p.innerText('#wk-paper'), /查看依据/)

    // Narrow project scope and regenerate directly; previous items can be undone via toast.
    await p.evaluate(() => {
      window.requests = []
      window.genWork = '仅应用一进展'
    })
    await p.fill('#wk-plan', '安排回归测试')
    await p.uncheck('[data-project="1"]')
    await p.click('#wk-generate')
    await p.locator('.wk-work', { hasText: '仅应用一进展' }).waitFor()
    assert.deepEqual(await p.evaluate(() => requests[0].body.ids), ['id1'])
    assert.equal(await p.inputValue('#wk-plan'), '安排回归测试')
    await p.locator('#toast-action', { hasText: '撤销' }).click()
    await p.locator('.wk-work', { hasText: '完成检查' }).waitFor()
    const undoneDraft = await p.evaluate(() => {
      const k = Object.keys(localStorage).find((x) => x.includes('weekly-draft:'))
      return JSON.parse(localStorage.getItem(k))
    })
    assert.equal(undoneDraft.items[0].work, '完成检查')
    assert.equal(undoneDraft.plan, '安排回归测试')

    // Toggle all / none disables generate button cleanly.
    await p.click('#wk-toggle')
    assert(await p.isDisabled('#wk-generate'))
    await p.click('#wk-toggle')
    assert(await p.isEnabled('#wk-generate'))

    // Brief / formal switch, draft save (no raw excerpt stored), week navigation & manual edits.
    await p.click('#wk-brief')
    assert(!(await p.innerText('#wk-paper')).includes('便于后续核对'))
    await p.click('#wk-save')
    assert(!(await p.evaluate(() => JSON.stringify(localStorage))).includes('第一条依据'))
    await p.click('#wk-prev')
    assert.equal(await p.innerText('#wk-generate'), '生成该周汇报')
    assert.equal(await p.inputValue('#wk-plan'), '')
    await p.click('#wk-next')
    assert.equal(await p.inputValue('#wk-plan'), '安排回归测试')
    await p.click('#wk-add')
    await p.locator('[data-field=work]').last().fill('待验证的变更')
    await p.locator('[data-field=pending]').last().check()
    assert.match(await p.innerText('.pending .wk-work'), /待验证的变更/)
    await p.click('#wk-done')
    await p.click('[data-open="0"]')
    await p.fill('[data-field="work"]', '检查完成')
    assert(await p.locator('[data-field="work"]').evaluate((el) => el.getRootNode().activeElement === el))
    await p.click('#wk-done')
    assert.equal(await p.innerText('.wk-block:not(.pending) .wk-work'), '检查完成')
    await p.click('#wk-save')
    await p.click('#narrow')
    assert(await p.locator('#weekly').evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
    await p.click('#wide')
    await p.click('#stats-open')
    assert(await p.isVisible('#share'))
    await p.click('#back')
    await open()
    assert(await p.isEnabled('#wk-generate'))
    assert.match(await p.innerText('#wk-paper'), /待验证的变更/)
    assert.equal(await p.innerText('#weekly-open'), '工作汇报')

    // Monthly mode direct generation and draft isolation.
    await p.click('#wk-month')
    assert.equal(await p.innerText('.wk-mast h2'), '工作月报')
    assert.equal(await p.innerText('#wk-generate'), '生成本月汇报')
    assert.equal(await p.inputValue('#wk-plan'), '')
    assert.match(await p.innerText('.wk-dates'), /2024.02.29/)
    assert(await p.isDisabled('#wk-next'))
    await p.click('#wk-prev')
    await p.click('#wk-prev')
    assert.match(await p.innerText('.wk-dates'), /2023.12.31/)
    await p.click('#wk-now')
    await p.evaluate(() => {
      window.requests = []
      window.genWork = '月度汇总'
    })
    await p.click('#wk-generate')
    await p.locator('.wk-work', { hasText: '月度汇总' }).waitFor()
    const [monthRead, monthGen] = await p.evaluate(() => window.requests)
    assert.equal(monthRead.body.period, 'month')
    assert.equal(monthRead.body.start, +new Date(2024, 1, 1))
    assert.equal(monthRead.body.end, +new Date(2024, 2, 1))
    assert.equal(monthGen.body.period, 'month')
    assert.match(await p.innerText('#wk-paper'), /本月进展/)
    assert.equal(await p.innerText('.wk-planbox h3'), '下月计划')
    await p.fill('#wk-plan', '月度回顾')
    p.once('dialog', (d) => d.dismiss())
    await p.click('#wk-week')
    assert.equal(await p.inputValue('#wk-plan'), '月度回顾')
    await p.click('#wk-save')
    await p.click('#wk-week')
    assert.equal(await p.inputValue('#wk-plan'), '安排回归测试')
    await p.click('#wk-month')
    assert.equal(await p.inputValue('#wk-plan'), '月度回顾')
    await p.click('#wk-week')

    // Auto-selection budget enforcement (24,000 chars / 40 records, balanced per project).
    await p.evaluate(() => {
      window.requests = []
      window.size = 2400
      window.fetch = async (url, init) => {
        const body = JSON.parse(init.body)
        window.requests.push({ url, body })
        if (url.endsWith('/read')) {
          return new Response(
            JSON.stringify({
              ok: true,
              route: { provider: 'demo', model: 'example' },
              records: Array.from({ length: 46 }, (_, i) => ({
                id: i === 45 ? 'id2' : 'id1',
                seq: i,
                time: Date.now() - i,
                text: (i === 45 ? '二' : '字').repeat(window.size),
              })),
            }),
          )
        }
        return new Response(
          JSON.stringify({
            ok: true,
            items: [{ work: '预算内生成', pending: false, gain: '', sources: [1] }],
          }),
        )
      }
    })
    await p.click('#wk-generate')
    await p.locator('.wk-work', { hasText: '预算内生成' }).waitFor()
    const charCapRecords = await p.evaluate(() => window.requests.at(-1).body.records)
    assert.equal(charCapRecords.length, 10)
    assert(charCapRecords.some((t) => t.startsWith('二')))

    await p.evaluate(() => {
      window.requests = []
      window.size = 1
    })
    await p.click('#wk-generate')
    await p.waitForFunction(() => window.requests.length === 2)
    const countCapRecords = await p.evaluate(() => window.requests.at(-1).body.records)
    assert.equal(countCapRecords.length, 40)
    assert(countCapRecords.some((t) => t === '二'))

    // Unavailable default model should report status without wiping current report.
    await p.evaluate(() => {
      window.fetch = async () =>
        new Response(
          JSON.stringify({
            ok: true,
            route: null,
            records: [{ id: 'id1', seq: 1, time: Date.now(), text: '一条记录' }],
          }),
        )
    })
    await p.click('#wk-generate')
    await p.locator('#wk-status', { hasText: '默认模型不可用' }).waitFor()
    assert.match(await p.innerText('#wk-paper'), /预算内生成/)

    // Helper for controllable async generation that respects AbortSignal.
    await p.evaluate(() => {
      window.abortedCount = 0
      window.setupDeferredGen = (workText) => {
        let resolveGen
        window.releaseGen = () => resolveGen()
        window.fetch = (url, init) => {
          if (url.endsWith('/read')) {
            return Promise.resolve(
              new Response(
                JSON.stringify({
                  ok: true,
                  route: { provider: 'demo', model: 'example' },
                  records: [{ id: 'id1', seq: 9, time: Date.now(), text: '后台依据' }],
                }),
              ),
            )
          }
          if (url.endsWith('/generate')) {
            return new Promise((resolve, reject) => {
              const onAbort = () => {
                window.abortedCount++
                reject(new DOMException('Aborted', 'AbortError'))
              }
              if (init?.signal?.aborted) return onAbort()
              init?.signal?.addEventListener('abort', onAbort, { once: true })
              resolveGen = () => {
                init?.signal?.removeEventListener('abort', onAbort)
                resolve(
                  new Response(
                    JSON.stringify({
                      ok: true,
                      items: [{ work: workText, pending: false, gain: '后台完成', sources: [1] }],
                    }),
                  ),
                )
              }
            })
          }
          return Promise.resolve(
            new Response(JSON.stringify({ ok: true, entries: [], shares: [], networks: [], dir: '/tmp/test' })),
          )
        }
      }
    })

    // 1) Returning to LivePage library while generating must NOT interrupt generation.
    await p.click('#wk-save')
    await p.evaluate(() => window.setupDeferredGen('返回列表后后台完成'))
    await p.click('#wk-generate')
    await p.locator('#wk-cancel').waitFor()
    await p.click('#back')
    assert(await p.locator('#lib').isVisible())
    assert.equal(await p.evaluate(() => window.abortedCount), 0)
    await p.evaluate(() => window.releaseGen())
    await p.locator('#toast-action', { hasText: '查看' }).waitFor()
    await p.locator('#toast-action', { hasText: '查看' }).click()
    await p.locator('.wk-work', { hasText: '返回列表后后台完成' }).waitFor()
    assert.match(await p.innerText('#wk-paper'), /查看依据/)

    // 2) Switching to stats tab while generating must NOT interrupt generation,
    //    and unmounting before viewing must NOT lose the generated report or its refs.
    await p.evaluate(() => window.setupDeferredGen('切回统计后后台完成'))
    await p.click('#wk-generate')
    await p.locator('#wk-cancel').waitFor()
    await p.click('#stats-open')
    assert(await p.locator('#weekly').isHidden())
    await p.evaluate(() => window.releaseGen())
    await p.locator('#toast-action', { hasText: '查看' }).waitFor()
    // Verify auto-persisted to localStorage without clicking Save and without raw excerpts.
    const autoSaved = await p.evaluate(() => {
      const k = Object.keys(localStorage).find((x) => x.includes('weekly-draft:'))
      return { raw: localStorage.getItem(k), parsed: JSON.parse(localStorage.getItem(k)) }
    })
    assert.equal(autoSaved.parsed.items[0].work, '切回统计后后台完成')
    assert.equal(autoSaved.parsed.plan, '安排回归测试')
    assert(!autoSaved.raw.includes('后台依据'))
    assert.equal(await p.locator('#weekly-open').getAttribute('data-badge'), 'done')
    // Simulate leaving to Chat while still on stats tab, then returning manually without clicking toast.
    await p.evaluate(() => {
      window.unmountPanel()
      window.remountPanel()
    })
    await open()
    await p.locator('.wk-work', { hasText: '切回统计后后台完成' }).waitFor()
    assert.match(await p.innerText('#wk-paper'), /查看依据/)
    assert.equal(await p.innerText('#wk-saved'), '已自动保存')
    assert.equal(await p.locator('#weekly').evaluate((el) => el.dataset.dirty), '')

    // 3) Switching period while generating must NOT interrupt generation.
    await p.evaluate(() => window.setupDeferredGen('切换周期后后台完成'))
    await p.click('#wk-generate')
    await p.locator('#wk-cancel').waitFor()
    await p.click('#wk-prev')
    assert(await p.isEnabled('#wk-generate'))
    await p.evaluate(() => window.releaseGen())
    await p.locator('#toast-action', { hasText: '查看' }).waitFor()
    await p.click('#wk-now')
    await p.locator('.wk-work', { hasText: '切换周期后后台完成' }).waitFor()

    // 4) Unmounting and remounting the LivePage sidebar panel (e.g. switching to Chat) must NOT interrupt generation,
    //    and a simulated full reload (clearing in-memory weeklyJobs) still preserves the landed draft.
    await p.evaluate(() => window.setupDeferredGen('切走侧栏后后台完成'))
    await p.click('#wk-generate')
    await p.locator('#wk-cancel').waitFor()
    await p.evaluate(() => window.unmountPanel())
    assert.equal(await p.evaluate(() => window.abortedCount), 0)
    await p.evaluate(() => window.releaseGen())
    await p.waitForFunction(() => {
      const k = Object.keys(localStorage).find((x) => x.includes('weekly-draft:'))
      return k && localStorage.getItem(k).includes('切走侧栏后后台完成')
    })
    await p.evaluate(() => window.remountPanel())
    await p.locator('#toast-action', { hasText: '查看' }).waitFor()
    await p.locator('#toast-action', { hasText: '查看' }).click()
    await p.locator('.wk-work', { hasText: '切走侧栏后后台完成' }).waitFor()
    // Simulate full browser reload: unmount without clicking Save, clear in-memory jobs, remount and open.
    await p.evaluate(() => {
      window.unmountPanel()
      weeklyJobs.clear()
      window.remountPanel()
    })
    await open()
    await p.locator('.wk-work', { hasText: '切走侧栏后后台完成' }).waitFor()
    assert.equal(await p.inputValue('#wk-plan'), '安排回归测试')

    // 5) Explicit cancel button still aborts the in-flight request cleanly.
    await p.evaluate(() => window.setupDeferredGen('不应出现'))
    await p.click('#wk-generate')
    await p.locator('#wk-cancel').waitFor()
    await p.click('#wk-cancel')
    await p.locator('#wk-status', { hasText: '已取消操作。' }).waitFor()
    assert.equal(await p.evaluate(() => window.abortedCount), 1)

    // 6) Mounting in dark mode must not crash with TDZ before initialization.
    await p.evaluate(() => {
      document.documentElement.classList.add('dark')
      window.remountPanel()
    })
    await p.locator('.card-title', { hasText: '工作统计' }).waitFor()
    assert(await p.locator('#app').evaluate((el) => el.hasAttribute('data-night')))
    await p.evaluate(() => document.documentElement.classList.remove('dark'))

    assert.deepEqual(errors, [])
    console.log('OK old guide preference migration, direct & background weekly generation, editing, drafts and isolation')
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
