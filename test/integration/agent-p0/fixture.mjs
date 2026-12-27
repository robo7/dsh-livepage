// Only mounted with --patch in the disposable test profile. No sessionController calls.
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { LlmAdapter } from '@deepseek-ai/dsh-llm'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { setTimeout as delay } from 'node:timers/promises'

export const name = 'livepage-p0-fixture'
export const inject = ['llm', 'tools', 'approval', 'workspaceController']
class Fixture extends LlmAdapter {
  reviews = 0
  async listModels() {
    return [{ provider: 'lpprobe', id: 'fixture', name: 'LivePage P0 fixture' }]
  }
  async *stream({ signal, tools, messages }) {
    const body = JSON.stringify(messages)
    if (tools?.length && existsSync(new URL('./flow.mjs', import.meta.url))) {
      const { respond } = await import('./flow.mjs')
      return yield* respond(messages)
    }
    const sales = tools?.length && body.includes('活页任务 salesReview')
    const scenario = sales
      ? body.includes('退款率超过5%的门店')
        ? 'deny'
        : 'read'
      : tools?.length && body.match(/LP_CASE_(read|slow|reload|allow|deny|ask)/)?.[1]
    const tool = { read: 'read', allow: 'lp_test_gate', deny: 'lp_test_gate', ask: 'ask_user_question' }[
      scenario
    ]
    if (tool && !body.includes('lp-fixture-call')) {
      const args =
        scenario === 'ask'
          ? {
              questions: [
                {
                  id: 'color',
                  question: 'LP P0 选择测试颜色',
                  options: [{ label: 'Blue' }, { label: 'Green' }],
                },
              ],
            }
          : scenario === 'read'
            ? { file_path: 'fixture.txt' }
            : {}
      const block = { type: 'tool-call', id: 'lp-fixture-call', name: tool, arguments: JSON.stringify(args) }
      yield { type: 'block-start', index: 0, blockType: 'tool-call' }
      yield { type: 'tool-call-delta', index: 0, id: block.id, name: tool, argumentsDelta: block.arguments }
      yield { type: 'block-end', index: 0, block }
      yield { type: 'finish', reason: { kind: 'tool-calls' } }
      return
    }
    let text = 'LP test'
    if (scenario === 'read') text = body.match(/LP_REAL_FILE_[0-9a-f]+/)?.[0] || 'NO_FILE'
    if (sales && text.startsWith('LP_REAL_FILE_')) {
      const entries = [
        ...body.replaceAll(String.fromCharCode(92), '').matchAll(/"netSales":(\d+),"target":(\d+)/g),
      ]
      text =
        '测试模型 · 净额 ' +
        entries.reduce((s, x) => s + Number(x[1]), 0) +
        ' · 未达标 ' +
        entries.filter((x) => Number(x[1]) < Number(x[2])).length +
        ' 家'
      await delay(++this.reviews === 4 ? 10000 : this.reviews === 5 ? 3500 : 1300, null, { signal })
    }
    if (scenario === 'ask') text = /selected.{1,15}Blue/.test(body) ? 'ANSWER_BLUE' : 'NO_ANSWER'
    if (scenario === 'allow' || scenario === 'deny') text = body.match(/LP_GATE_[A-Z]+/)?.[0] || 'NO_DECISION'
    if (scenario === 'reload') text = 'RESUMED'
    if (scenario === 'slow') text = 'PARTIAL_ONLY'
    yield { type: 'block-start', index: 0, blockType: 'text' }
    yield { type: 'text-delta', index: 0, text }
    await delay(scenario === 'slow' ? 20000 : scenario === 'reload' ? 4000 : 270, null, { signal })
    yield { type: 'block-end', index: 0, block: { type: 'text', text } }
    yield { type: 'finish', reason: { kind: 'stop' } }
  }
}
export async function apply(ctx) {
  await ctx.workspaceController.create({ path: fileURLToPath(new URL('./work', import.meta.url)) })
  ctx.llm.registerAdapter(['lpprobe'], new Fixture())
  ctx.tools.register(
    defineTool({
      name: 'lp_test_gate',
      description: 'LivePage P0 test only. Return a constant, no file or network operations.',
      parameters: {},
      output: { schema: { type: 'string' }, render: (_, text) => [{ type: 'text', text }] },
      async execute(_, exec) {
        const decision = await ctx.approval.request({
          agent: exec.agent,
          signal: exec.signal,
          callId: exec.callId,
          toolName: exec.name,
          reason: 'LP P0 test only. Return a constant.',
        })
        if (decision === 'allowed-once') return 'LP_GATE_ALLOWED'
        if (decision === 'rejected') return 'LP_GATE_REJECTED'
        return 'LP_GATE_UNAVAILABLE'
      },
    }),
  )
}
