const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict')
const { chromium } = require('../../helpers/playwright-loader.cjs').loadPlaywright()
const dir = path.resolve(process.argv[2])
const url = fs
  .readFileSync(path.join(dir, 'web.log'), 'utf8')
  .match(/http:\/\/127\.0\.0\.1:\d+\/\?token=[^\s]+/)[0]
const token = fs.readFileSync(path.join(dir, 'work/fixture.txt'), 'utf8').trim()
const clean = (t) => t.replace(/(token=)[^\s]+/g, '$1[redacted]').replaceAll(token, '<fixture>')
;(async () => {
  const b = await chromium.launch({ channel: 'chrome' })
  const p = await b.newPage({ viewport: { width: 1380, height: 900 }, locale: 'zh-CN' })

  p.setDefaultTimeout(11000)
  const errors = []
  p.on('pageerror', (e) => errors.push(clean(e.stack || e.message).slice(0, 520)))
  p.on('console', (m) => {
    if (m.type() === 'error') console.log(clean(m.text()).slice(0, 140))
  })
  try {
    await p.goto(url)
    const panel = p.getByText('活页', { exact: true }).first()
    await panel.waitFor()
    await p.waitForTimeout(500)
    if (await p.getByText('预览版说明', { exact: true }).count())
      await p.getByText('继续', { exact: true }).last().click()
    await panel.click()
    await p.getByText('华南区经营分析', { exact: true }).first().click()
    const f = p.frameLocator('iframe#page')
    const load = async (month) => {
      await f
        .locator('#book')
        .setInputFiles(path.resolve(__dirname, '../../../examples/华南区经营明细-' + month + '月.xlsx'))
      await f
        .locator('#filename')
        .filter({ hasText: month + '月.xlsx' })
        .waitFor()
      console.log(month, await f.locator('.metrics').innerText(), await f.locator('#status').innerText())
    }
    const review = async () => {
      await p.waitForTimeout(400)
      await f.locator('#run').click()
      const d = p.locator('dialog[open]').filter({ hasText: '完整发送内容' })
      await d.waitFor()
      await d.locator('select').selectOption({ label: path.join(dir, 'work') })
      return d
    }
    const send = async () => {
      const d = await review()
      const payload = JSON.parse((await d.locator('pre').textContent()).split('\n').at(-1))
      console.log(payload.period, payload.scope, payload.stores.length)
      await d.getByText('确认发送').click()
      return payload
    }
    const expectText = async (t) => {
      await f.locator('#answer').filter({ hasText: t }).waitFor()
      console.log(await f.locator('#answer').innerText())
    }
    await load(11)
    await (await review()).getByText('取消', { exact: true }).click()
    await f.getByText('已取消发送').waitFor()
    await send()
    await expectText('4065900')
    await load(12)
    const input = await send()
    assert(input.stores.some((x) => x.netSales === 999900 && x.target === 1050000))
    await expectText('4500300')
    await f.locator('[data-a=filter-miss]').click()
    assert.equal((await send()).stores.length, 2)
    await expectText('1656600')
    const d = await review()
    await d.getByText('取回上次结果').click()
    await f.getByText('2026-12 · 未达标门店 · AI 分析').waitFor()
    await send()
    await p.locator('#agent-bar').getByText('停止', { exact: true }).waitFor()
    await p.waitForTimeout(400)
    await p.locator('#agent-bar').getByText('停止', { exact: true }).click()
    await f.getByText('已停止', { exact: true }).waitFor()
    await send()
    await p.locator('#agent-bar').getByText('停止', { exact: true }).waitFor()
    await f.locator('[data-a=filter-all]').click()
    await f.locator('[data-a=filter-all].chosen').waitFor()
    await f.getByText('数据或筛选已更换', { exact: false }).waitFor()
    assert.equal(await f.locator('#answer').innerText(), '')
    await f.locator('[data-a=filter-high]').click()
    await send()
    await p
      .locator('#agent-bar')
      .getByText(/打开会话处理审批/)
      .waitFor()
    await p.locator('#agent-bar').getByText('打开会话', { exact: true }).click()
    await p.getByText('LP P0 test only. Return a constant.', { exact: true }).waitFor()
    await p.getByText('lp_test_gate').filter({ visible: true }).first().waitFor()
    await p.getByText('拒绝', { exact: true }).last().click()
    await p.getByText('LP_GATE_REJECTED', { exact: true }).last().waitFor()
    await panel.click()
    if (!(await p.locator('#viewer').isVisible()))
      await p.getByText('华南区经营分析', { exact: true }).first().click()
    await p
      .locator('#agent-bar')
      .getByText(/有工具请求被拒绝/)
      .waitFor()
    await load(12)
    await f.locator('[data-a=filter-high]').click()
    await (await review()).getByText('取回上次结果').click()
    await expectText('LP_GATE_REJECTED')
    assert.deepEqual(errors, [])
    console.log('PASS sales')
  } catch (e) {
    console.log(clean(e.message).slice(0, 330))
    console.log(clean(await p.locator('body').innerText()).slice(-350))
    console.log(await p.locator('#agent-bar').allTextContents())
    console.log(
      await p
        .frameLocator('iframe#page')
        .locator('#status')
        .allTextContents()
        .catch(() => []),
    )
    process.exitCode = 1
  } finally {
    await b.close()
  }
})()
