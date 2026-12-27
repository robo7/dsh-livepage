const assert = require('node:assert/strict')
const fs = require('node:fs')
const { agentManifest, agentMessage, agentTurn } = new Function(
  fs.readFileSync('skill/agent-contract.mjs', 'utf8').replace('export { agentManifest, agentMessage }', '') +
    '\n' +
    ['jobs', 'bridge'].map((n) => fs.readFileSync('src/client/agent-' + n + '.js', 'utf8')).join('\n') +
    '\nreturn {agentManifest,agentMessage,agentTurn}',
)()
const raw = fs
  .readFileSync('examples/华南区经营分析.v1.livepage.html', 'utf8')
  .match(/<script id="livepage-agent" type="application\/json">([\s\S]*?)<\/script>/)[1]
const m = agentManifest(raw)
const row = { name: '测试', netSales: 1, target: 2, grossSales: 2, refund: 1 }
const req = { action: m.id, input: { period: '2026-12', scope: '全部', stores: [row] } }
assert.deepEqual(JSON.parse(agentMessage(m, req).split('\n').at(-1)), req.input)
for (const key of ['v', '__proto__', 'constructor', '\\u0076'])
  assert.throws(() => agentManifest(raw.replace('{', '{"' + key + '":1,')))
for (const r of [
  { ...req, prompt: 'hello' },
  { ...req, action: 'other' },
  ...[
    { sessionId: 'x' },
    { stores: Array(101).fill(row) },
    { stores: [{ ...row, netSales: NaN }] },
    { scope: '测'.repeat(12000) },
    { stores: [{ ...row, tool: true }] },
  ].map((x) => ({ ...req, input: { ...req.input, ...x } })),
])
  assert.throws(() => agentMessage(m, r), /INVALID_INPUT/)
const start = { type: 'turn/start', seq: 3, data: { turn: 1 } },
  user = { type: 'user/message', seq: 4, data: { source: { kind: 'user', rpcId: 'a' } } }
const answer = {
  type: 'assistant/message',
  seq: 5,
  data: { turn: 1, message: { content: [{ type: 'text', text: 'abc' }] } },
}
const end = { type: 'turn/end', seq: 6, data: { turn: 1, reason: { kind: 'completed' } } }
const events = [start, user, answer, end]
assert.equal(agentTurn(events, 'a').text, 'abc')
assert.equal(agentTurn(events.slice(0, 3), 'a').active, true)
assert.throws(() => agentTurn(events, 'b'), /NEEDS_REVIEW/)
assert.throws(() => agentTurn([...events, user], 'a'), /NEEDS_REVIEW/)
assert.throws(() => agentTurn([...events, start], 'a'), /NEEDS_REVIEW/)
end.data.reason.kind = 'aborted'
assert.throws(() => agentTurn(events, 'a'), /CANCELLED/)
console.log('OK agent contract, bounds, request ownership and abort with partial output')
