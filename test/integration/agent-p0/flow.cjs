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
    const welcome=p.getByText('继续',{exact:true}).last()
    await welcome.waitFor({state:'visible',timeout:5000}).catch(()=>{})
    if(await welcome.isVisible())await welcome.click()
    await panel.waitFor()
    const snap = async (key) => {
      await p.waitForTimeout(300)
      await p.screenshot({ path: path.join(dir, key + '.png') })
    }
    const pages = path.join(dir, 'home/.dsh/livepages')
    const version = (n) => path.join(pages, '华南区经营分析.v' + n + '.livepage.html')
    assert(!fs.existsSync(version(1)))
    const editor = p.locator('[contenteditable=true]:visible').last()
    async function say(text, expected, append = false) {
      await editor.waitFor()
      if (append) {
        await p.waitForFunction(() =>
          Array.from(document.querySelectorAll('[contenteditable=true]')).some((e) =>
            e.innerText.includes('修改要求'),
          ),
        )
        assert((await editor.innerText()).includes('华南区经营分析.v1.livepage.html'))
      }
      await editor.click()
      if (append) {
        for (let i = 0; i < 12; i++) await p.keyboard.press('ArrowDown')
        await p.keyboard.press('End')
      }
      await p.keyboard.insertText(text)
      await p.waitForTimeout(350)
      if (append) assert((await editor.innerText()).trim().endsWith('修改要求：' + text))
      await p.keyboard.press('Enter')
      await p.getByText(expected, { exact: false }).last().waitFor({ timeout: 19000 })
      console.log('chat', expected)
      await p.waitForTimeout(550)
    }
    await say(
      '分析工作区的 11.xlsx，按销售额减退款额计算净额，按达成率降序，退款率超过 5% 预警。',
      '11 月净销售额 4065900 元，未达标 3 家。',
    )
    assert(!fs.existsSync(version(1)))
    await say(
      '把刚才的分析做成活页，命名华南区经营分析，支持每月换 Excel 并调用 Agent 做深度分析。',
      '经营分析已保存 V1',
    )
    await snap('01-create')
    const original = fs.readFileSync(version(1), 'utf8')
    assert(!original.includes('4065900'))
    async function open() {
      await panel.click()
      await p.getByText('华南区经营分析', { exact: true }).first().click()
    }
    await open()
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
    await load(12)
    const a = await send()
    assert.equal(a.period, '2026-12')
    assert.equal(a.stores.length, 5)
    await expectText('缺口优先 · 净额 4500300 · 超过5%')
    await expectText('距目标还差 50100 元')
    await snap('02-v1')
    await p.locator('#edit').click()
    await say('改为按退款率降序，预警线调到 7%，AI 优先分析高退款门店。', '经营分析已保存 V2', true)
    await snap('03-edit')
    assert.equal(fs.readFileSync(version(1), 'utf8'), original)
    assert(fs.readFileSync(version(2), 'utf8').includes('严格大于7%'))
    await open()
    await load(12)
    await f.getByText('按退款率排序').waitFor()
    const b = await send()
    assert.equal(b.stores[0].name, '深圳南山店')
    await expectText('退款优先 · 净额 4500300 · 超过7% 深圳南山店')
    assert(!(await f.locator('#answer').innerText()).includes('厦门思明店'))
    await expectText('退款率 8.4%')
    await snap('04-v2')
    await f.locator('[data-a=filter-high]').click()
    const high = await review()
    const input = JSON.parse((await high.locator('pre').textContent()).split('\n').at(-1))
    assert.equal(input.scope, '退款率超过7%的门店')
    assert.equal(input.stores.length, 1)
    await snap('05-confirm')
    await high.getByText('取消', { exact: true }).click()
    await p.getByText('新会话', { exact: true }).first().click()
    await say('请把交接记录整理成一句行动建议，负责人小林，事项试运行。', '请小林跟进试运行')
    await say('将刚才的方法做成活页，叫交接助手，可替换负责人和交接记录。', '已创建交接助手')
    await panel.click()
    await p.getByText('交接助手', { exact: true }).first().click()
    for (const [owner, note] of [
      ['小王', '周五验收'],
      ['小陈', '下周培训'],
    ]) {
      await f.locator('#owner').fill(owner)
      await f.locator('#note').fill(note)
      const d = await review()
      const data = JSON.parse((await d.locator('pre').textContent()).split('\n').at(-1))
      assert.deepEqual(data, { owner, note })
      await d.getByText('确认发送').click()
      await expectText('请' + owner + '跟进' + note)
    }
    await snap('06-handoff')
    assert.deepEqual(errors, [])
    console.log('PASS conversation → V1 → new workbook → native edit → V2')
  } catch (e) {
    console.log(clean(e.message).slice(0, 330))
    console.log(clean(await p.locator('body').innerText()).slice(-600))
    console.log(await p.locator('#agent-bar').allTextContents())
    if (await p.locator('iframe#page').isVisible())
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
