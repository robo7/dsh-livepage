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
      window.fetch = async (url, init) => {
        let payload = { ok: true, entries: [], shares: [], networks: [], dir: '/tmp/test' }
        if (url.includes('/weekly/')) {
          window.requests.push(JSON.parse(init.body))
          payload = url.endsWith('/read')
            ? {
                ok: true,
                route: { provider: 'demo', model: 'example' },
                records: ['第一条依据', '未选择的材料'].map((text, i) => ({
                  id: 'id1',
                  seq: i,
                  time: Date.now(),
                  text,
                })),
              }
            : { ok: true, items: [{ work: '完成检查', pending: false, gain: '便于后续核对', sources: [1] }] }
        }
        return new Response(JSON.stringify(payload))
      }
      mount(document.querySelector('#app'), {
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
    assert(await p.isEnabled('#wk-read'))
    assert(await p.isHidden('#share'))
    assert.deepEqual(await p.evaluate(() => requests), [])
    await p.click('#wk-read')
    assert.equal(await p.locator('[data-pick]:checked').count(), 2)
    assert.match(await p.innerText('#wk-confirm'), /demo \/ example/)
    assert.equal(await p.evaluate(() => requests.length), 1)
    await p.click('#wk-send')
    await p.locator('.wk-point').waitFor()
    assert.deepEqual(await p.evaluate(() => requests[0].ids), ['id1', 'id2'])
    assert.deepEqual(await p.evaluate(() => requests[1].records), ['第一条依据', '未选择的材料'])
    assert(await p.isDisabled('#wk-send'))
    p.once('dialog', (dialog) => dialog.accept())
    await p.click('#wk-prev')
    await p.click('#wk-now')
    await p.evaluate(() => { window.requests = [] })
    await p.click('#wk-projects summary')
    await p.uncheck('[data-project="1"]')
    await p.click('#wk-read')
    await p.click('#wk-reset')
    assert(await p.isDisabled('#wk-send'))
    await p.click('#wk-reset')
    await p.uncheck('[data-pick="1"]')
    await p.locator('.wk-entry summary').first().click()
    await p.fill('[data-edit="0"]', '最终核对后的内容')
    await p.click('#wk-confirm summary')
    assert.match(await p.innerText('#wk-confirm'), /最终核对后的内容/)
    assert(!(await p.innerText('#wk-confirm')).includes('未选择'))
    assert.equal(await p.evaluate(() => requests.length), 1)
    await p.click('#wk-send')
    await p.locator('.wk-point').waitFor()
    const requests = await p.evaluate(() => window.requests)
    assert.deepEqual(requests[0].ids, ['id1'])
    assert.deepEqual(requests[1], {
      confirmed: true,
      route: { provider: 'demo', model: 'example' },
      records: ['最终核对后的内容'],
    })
    assert.match(await p.innerText('#wk-paper'), /便于后续核对/)
    await p.click('#wk-brief')
    assert(!(await p.innerText('#wk-paper')).includes('便于后续核对'))
    await p.fill('#wk-plan', '安排回归测试')
    await p.click('#wk-save')
    assert(!(await p.evaluate(() => JSON.stringify(localStorage))).includes('第一条依据'))
    await p.click('#wk-prev')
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
    assert(await p.isEnabled('#wk-read'))
    assert.match(await p.innerText('#wk-paper'), /待验证的变更/)
    assert.equal(await p.innerText('#weekly-open'), '工作汇报')
    await p.click('#wk-month')
    assert.equal(await p.innerText('.wk-mast h2'), '工作月报')
    assert.equal(await p.innerText('#wk-read'), '整理本月会话')
    assert.equal(await p.inputValue('#wk-plan'), '')
    assert.match(await p.innerText('.wk-dates'), /2024.02.29/)
    assert(await p.isDisabled('#wk-next'))
    await p.click('#wk-prev')
    await p.click('#wk-prev')
    assert.match(await p.innerText('.wk-dates'), /2023.12.31/)
    await p.click('#wk-now')
    await p.click('#wk-read')
    const query = await p.evaluate(() => window.requests.at(-1))
    assert.equal(query.period, 'month')
    assert.equal(query.start, +new Date(2024, 1, 1))
    assert.equal(query.end, +new Date(2024, 2, 1))
    await p.click('#wk-send')
    await p.locator('.wk-point').waitFor()
    assert.equal(await p.evaluate(() => window.requests.at(-1).period), 'month')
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
    await p.evaluate(() => {
      window.fetch = async () => new Response(JSON.stringify({
        ok: true, route: { provider: 'demo', model: 'example' },
        records: Array.from({length: 46}, (_, i) => ({
          id: i === 45 ? 'id2' : 'id1', seq: i, time: Date.now() - i, text: '字'.repeat(window.size),
        })),
      }))
      window.size = 2400
    })
    await p.click('#wk-read')
    assert.equal(await p.locator('[data-pick]:checked').count(), 10)
    assert(await p.isChecked('[data-pick="45"]'))
    await p.check('[data-pick="10"]')
    assert(await p.isDisabled('#wk-send'))
    await p.evaluate(() => { window.size = 1 })
    await p.click('#wk-projects summary')
    await p.click('#wk-read')
    assert.equal(await p.locator('[data-pick]:checked').count(), 40)
    assert(await p.isChecked('[data-pick="45"]'))
    await p.check('[data-pick="40"]')
    assert(await p.isDisabled('#wk-send'))
    assert.deepEqual(errors, [])
    console.log('OK old guide preference migration, weekly consent, editing, drafts and isolation')
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
