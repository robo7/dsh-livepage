import { readFileSync } from 'node:fs'
import { workbookReply } from './sales-fixture.mjs'
// Deterministic model for the disposable profile only. Never execute a command
// from a message. The DSH runtime owns native tool execution and permissions.
import { fileURLToPath } from 'node:url'
import path from 'node:path'
const root = fileURLToPath(new URL('.', import.meta.url))
if (!/^lp-agent-web-[a-zA-Z0-9]+$/.test(path.basename(root)) || !/^[/\w.\-]+$/.test(root))
  throw Error('unexpected profile')
const dir = root + 'home/.dsh',
  skill = dir + '/profiles/web/node_modules/dsh-livepage/skill/'
const cli = '"' + process.execPath + '" ' + skill
function* call(id, name, args) {
  const block = { type: 'tool-call', id, name, arguments: JSON.stringify(args) }
  yield { type: 'block-start', index: 0, blockType: 'tool-call' }
  yield { type: 'tool-call-delta', index: 0, id, name, argumentsDelta: block.arguments }
  yield { type: 'block-end', index: 0, block }
  yield { type: 'finish', reason: { kind: 'tool-calls' } }
}
function* reply(text) {
  yield { type: 'block-start', index: 0, blockType: 'text' }
  yield { type: 'text-delta', index: 0, text }
  yield { type: 'block-end', index: 0, block: { type: 'text', text } }
  yield { type: 'finish', reason: { kind: 'stop' } }
}
export function* respond(messages) {
  const body = JSON.stringify(messages).replaceAll('\\', '')
  const bash = (id, command) =>
    call(id, 'bash', {
      command,
      description: {
        'lp-november': '统计十一月门店净额和目标缺口',
        'lp-draft': '按本轮规则生成经营分析草稿',
        'lp-check': '核对草稿及任务声明',
        'lp-inspect': '核对经营分析当前版本',
        'lp-save': '保存经营分析新版本',
      }[id],
    })
  if (body.includes('活页任务 handoffBrief')) {
    const owner = body.match(/"owner":"([^"]+)"/)?.[1]
    const note = body.match(/"note":"([^"]+)"/)?.[1]
    return yield* reply(owner && note ? '请' + owner + '跟进' + note : '缺少交接信息')
  }
  if (body.includes('请把交接记录整理成一句行动建议')) {
    if (!body.includes('将刚才的方法做成活页')) return yield* reply('请小林跟进试运行')
    if (!body.includes('请小林跟进试运行')) return yield* reply('缺少上轮结果')
    if (!body.includes('从已完成的对话生成活页')) {
      if (body.includes('lp-skill')) return yield* reply('未加载生成技能')
      return yield* call('lp-skill', 'skill', { name: 'livepage' })
    }
    if (!body.includes('lp-draft')) {
      const content = `<!doctype html><html lang="zh-CN"><title>交接助手</title>
      <script type="application/json" id="livepage-agent">{"v":1,"id":"handoffBrief","title":"整理交接","instruction":"仅依据本次负责人和交接记录，整理成一句行动建议。","inputs":{"owner":"text","note":"text"},"output":"text"}</script>
      <h1>交接助手</h1><label>负责人<input id="owner"></label><label>交接记录<textarea id="note"></textarea></label><button id="run">整理交接</button><pre id="answer"></pre>
      <script>
        const run=document.querySelector('#run'),output=document.querySelector('#answer')
        let revision=0
        document.oninput=()=>{revision++;output.textContent=''}
        run.disabled=!window.LivePage?.agent?.run
        run.onclick=async()=>{
          const current=revision,input={owner:document.querySelector('#owner').value,note:document.querySelector('#note').value}
          run.disabled=true
          try{
            const result=await LivePage.agent.run({action:'handoffBrief',input})
            if(current===revision)output.textContent=result.text
          }catch(e){if(current===revision)output.textContent=e.code}
          finally{run.disabled=false}
        }
      </script></html>`
      return yield* call('lp-draft', 'write', { file_path: 'handoff.tmp', content })
    }
    if (!body.includes('lp-input'))
      return yield* call('lp-input', 'write', {
        file_path: 'sample.json',
        content: JSON.stringify({ action: 'handoffBrief', input: { owner: '甲', note: '示例' } }),
      })
    if (!body.includes('lp-check'))
      return yield* bash('lp-check', cli + 'manage.mjs check handoff.tmp sample.json')
    if (!body.includes('"requestValid":true')) return yield* reply('请求校验失败')
    if (!body.includes('lp-save'))
      return yield* bash('lp-save', cli + 'manage.mjs create 交接助手 handoff.tmp')
    return yield* reply(body.includes('"version":1') ? '已创建交接助手' : '写入失败')
  }
  if (body.includes('活页任务 salesReview')) {
    const rows = [
      ...body.matchAll(/"name":"([^"]+)","netSales":(\d+),"target":(\d+),"refund":(\d+),"grossSales":(\d+)/g),
    ]
    const percent = Number(body.match(/严格大于(\d+)%/)?.[1])
    if (!rows.length || !body.includes('2026-12') || !percent) return yield* reply('缺少本月数据')
    const priority = body.includes('优先按退款率从高到低') ? '退款优先' : '缺口优先'
    const alerts = rows.filter((x) => Number(x[4]) * 100 > percent * Number(x[5])).map((x) => x[1])
    const worst = rows.toSorted((a, b) => b[3] - b[2] - (a[3] - a[2]))[0]
    const top = rows.toSorted((a, b) => b[4] / b[5] - a[4] / a[5])[0]
    const detail =
      priority === '退款优先'
        ? top[1] +
          '退款率 ' +
          ((100 * top[4]) / top[5]).toFixed(1) +
          '%，建议核查该店退款订单集中在哪些商品。'
        : worst[1] + '距目标还差 ' + (worst[3] - worst[2]) + ' 元，建议对照每日目标核查缺口。'
    return yield* reply(
      priority +
        ' · 净额 ' +
        rows.reduce((s, x) => s + Number(x[2]), 0) +
        ' · 超过' +
        percent +
        '% ' +
        alerts.join('、') +
        '\n' +
        detail,
    )
  }
  const edit = body.includes('改为按退款率降序，预警线调到')
  const create = body.includes('把刚才的分析做成活页，命名华南区经营分析')
  if (!create && !edit) {
    if (!body.includes('分析工作区的 11.xlsx')) return yield* reply('等待经营数据')
    if (!body.includes('lp-november')) return yield* bash('lp-november', '/usr/bin/python3 -I summary.py')
    const totals = body.match(/NOV_NET (\d+) MISSED (\d+)/)
    const rate = body.match(/按达成率降序，退款率超过 (\d+)% 预警。/)?.[1]
    return yield* reply(
      totals && rate
        ? '11 月净销售额 ' +
            totals[1] +
            ' 元，未达标 ' +
            totals[2] +
            ' 家。按达成率降序，退款率超过 ' +
            rate +
            '% 预警。'
        : '读取失败',
    )
  }
  if (create && !/11 月净销售额 \d+ 元，未达标 \d+ 家。/.test(body)) return yield* reply('缺少前一轮分析')
  if (!body.includes('从已完成的对话生成活页')) {
    if (body.includes('lp-skill')) return yield* reply('未加载生成技能')
    return yield* call('lp-skill', 'skill', { name: 'livepage' })
  }
  if (edit && !body.includes('lp-inspect'))
    return yield* bash('lp-inspect', cli + 'manage.mjs inspect 华南区经营分析')
  if (edit && (!body.includes('revision') || !body.includes('华南区经营分析.v1.livepage.html')))
    return yield* reply('缺少基线')
  const pct = body.match(edit ? /预警线调到 (\d+)%/ : /按达成率降序，退款率超过 (\d+)% 预警。/)?.[1]
  if (!pct) return yield* reply('缺少预警规则')
  const draft = edit ? 'next.tmp' : 'first.tmp'
  if (!body.includes('lp-draft')) {
    const source = readFileSync(
      edit ? dir + '/livepages/华南区经营分析.v1.livepage.html' : root + 'workbook-fixture.html',
      'utf8',
    )
    return yield* call('lp-draft', 'write', {
      file_path: draft,
      content: workbookReply(source, edit, Number(pct)),
    })
  }
  if (!body.includes('lp-check')) return yield* bash('lp-check', cli + 'manage.mjs check ' + draft)
  if (!body.includes('"valid":true')) return yield* reply('校验未通过')
  if (!body.includes('lp-save'))
    return yield* bash(
      'lp-save',
      cli + 'manage.mjs ' + (edit ? 'update' : 'create') + ' 华南区经营分析 ' + draft + (edit ? ' 1' : ''),
    )
  const v = edit ? 2 : 1
  if (!body.includes('"version":' + v)) return yield* reply('保存失败')
  return yield* reply('经营分析已保存 V' + v)
}
