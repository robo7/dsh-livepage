const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict')
const { chromium } = require('../../helpers/playwright-loader.cjs').loadPlaywright()
const dir = path.resolve(process.argv[2]),
  cases = ['read', 'slow', 'allow', 'deny', 'ask', 'reload']
const url = fs
  .readFileSync(path.join(dir, 'web.log'), 'utf8')
  .match(/http:\/\/127\.0\.0\.1:\d+\/\?token=[^\s]+/)[0]
const token = fs.readFileSync(path.join(dir, 'work/fixture.txt'), 'utf8').trim()
const clean = (t) => t.replace(/(token=)[^\s]+/g, '$1[redacted]').replaceAll(token, '<fixture>')
;(async () => {
  const b = await chromium.launch({ channel: 'chrome' })
  const p = await b.newPage({ viewport: { width: 1380, height: 900 }, locale: 'zh-CN' })
  p.setDefaultTimeout(6500)
  const events = []
  p.on('pageerror', (e) => console.log('PAGE', clean(e.message).slice(0, 190)))
  p.on('console', (m) => {
    const t = m.text()
    if (t.startsWith('[LP-P0]')) {
      const row = JSON.parse(t.slice(7))
      events.push(row)
      if (row[0] !== 'event' && row[0] !== 'stream') console.log(clean(JSON.stringify(row)))
    } else if (m.type() === 'error' && /livepage|remote|error/i.test(t))
      console.log('web', clean(t).slice(0, 180))
  })
  const panel = async () => {
    if (!(await p.locator('[data-lp-test=read]').isVisible()))
      await p.getByText('活页', { exact: true }).first().click()
  }
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
  try {
    await p.goto(url)
    await p.getByText('活页', { exact: true }).first().waitFor()
    await sleep(450)
    if (await p.getByText('预览版说明', { exact: true }).count())
      await p.getByText('继续', { exact: true }).last().click()
    await panel()

    for (const name of cases) {
      events.length = 0
      await panel()
      await p.locator('[data-lp-test=' + name + ']').click()
      let answered = false,
        refreshed = false
      for (let i = 0; i < 100; i++) {
        await sleep(150)
        if (events.some((x) => x[0] === 'done')) break
        if (
          name === 'reload' &&
          !refreshed &&
          events.some((x) => x[0] === 'stream' && x[1] === 'chunk') &&
          events.some((x) => x[0] === 'accepted')
        ) {
          refreshed = true
          await p.reload()
          await panel()
          await p.locator('[data-lp-test=resume]').click()
        }
        if (!answered && events.some((x) => x[0] === 'pending')) {
          await sleep(800)
          answered = true
          if (name === 'ask') {
            await p.getByText('LP P0 选择测试颜色', { exact: true }).waitFor()
            await p.getByText('Blue', { exact: true }).last().click()
            const submit = p.getByText('提交', { exact: true }).last()
            if (await submit.isVisible()) await submit.click()
          } else {
            assert(['allow', 'deny'].includes(name))
            await p.getByText('LP P0 test only. Return a constant.', { exact: true }).waitFor()
            await p.getByText('lp_test_gate', { exact: false }).filter({ visible: true }).first().waitFor()
            await p
              .getByText(name === 'allow' ? '允许一次' : '拒绝', { exact: true })
              .last()
              .click()
          }
        }
      }

      fs.writeFileSync(path.join(dir, name + '.json'), clean(JSON.stringify(events, null, 2)))
      const has = (tag, val) => events.some((x) => x[0] === tag && (val === undefined || x[1] === val))
      const durable = events.filter((x) => x[0] === 'event').map((x) => x[2])
      assert(has('access', true))
      if (name === 'reload') {
        assert(refreshed && has('done', 'resume') && !has('failed'))
        assert.equal(events.filter((x) => x[0] === 'accepted').length, 1)
        assert.deepEqual(
          events.find((x) => x[0] === 'recovered'),
          ['recovered', 'idle', 'RESUMED', 1, 1],
        )
        console.log('PASS', name)
        continue
      }
      assert(
        has('accepted', true) &&
          has('snapshot') &&
          has('done', name) &&
          !has('failed') &&
          !has('streamError'),
      )
      assert(has('stream', 'chunk') && durable.includes('turn/start') && durable.includes('turn/end'))
      const expected = {
        read: token,
        slow: '',
        ask: 'ANSWER_BLUE',
        allow: 'LP_GATE_ALLOWED',
        deny: 'LP_GATE_REJECTED',
      }
      assert.deepEqual(events.find((x) => x[0] === 'settled').slice(1, 7), [
        'idle',
        name === 'slow' ? 'aborted' : 'completed',
        expected[name],
        1,
        1,
        false,
      ])
      if (name === 'slow') assert(has('timeout', true) && has('cancel', true))
      else assert(durable.includes('tool/call') && durable.includes('tool/result'))
      if (name === 'read') assert(has('retry', true))
      if (['allow', 'deny', 'ask'].includes(name)) {
        assert(
          events.some((x) => x[0] === 'pending' && x[1].includes(name === 'ask' ? 'question' : 'approval')),
        )
        if (name !== 'ask') {
          assert(durable.includes('approval/asked') && durable.includes('approval/decided'))
          assert.equal(
            events.find((x) => x[2] === 'approval/decided')[3],
            name === 'allow' ? 'allowed-once' : 'rejected',
          )
        }
      }
      console.log('PASS', name)
    }
  } catch (e) {
    console.log('UI', clean(await p.locator('body').innerText()).slice(0, 460))
    throw e
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(clean(e.message).slice(0, 600))
  process.exitCode = 1
})
