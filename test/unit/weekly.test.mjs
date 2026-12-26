import { strict as assert } from 'node:assert'
import { Readable } from 'node:stream'
import { registerWeeklyRoutes } from '../../server/weekly.mjs'
const routes = new Map(),
  read = [],
  calls = []
let model = 'demo',
  finish = 'stop',
  refs = [1]
const turn = (seq, time, text, kind = 'completed') => [
  {
    type: 'assistant/message',
    seq,
    time,
    data: {
      turn: seq,
      message: {
        content: [
          { type: 'reasoning', text: 'hidden' },
          { type: 'text', text },
        ],
      },
    },
  },
  { type: 'turn/end', seq: seq + 1, time, data: { turn: seq, reason: { kind } } },
]
const services = {
  sessionQuery: {
    listSessions: async () =>
      ['alpha', 'beta', 'child', 'broken'].map((id) => ({
        header: { id, createdAt: 0, origin: id === 'child' ? 'subagent' : undefined },
      })),
    readSession: async (id) => {
      read.push(id)
      if (id === 'broken') throw Error('internal details')
      return {
        inheritedEventCount: 2,
        events: [
          ...turn(0, 100, 'forked'),
          ...turn(2, 99, 'old'),
          ...turn(4, 100, 'failed', 'error'),
          { type: 'user/message', seq: 6, time: 130, data: { content: [{ type: 'text', text: 'prompt' }] } },
          {
            type: 'assistant/message',
            seq: 7,
            time: 140,
            data: { turn: 8, message: { content: [{ type: 'text', text: 'intermediate' }] } },
          },
          ...turn(8, 150, '完成检查 api_key=test-secret https://local.invalid ```hidden```'),
          ...turn(10, 200, 'later'),
          ...turn(12, 160, 'partial').slice(0, 1),
        ],
      }
    },
  },
  agentDefaultModel: { currentSelection: () => ({ provider: 'test', model }) },
  llm: {
    prepareCall: async (config) => ({
      config,
      async *stream(opts) {
        calls.push(opts)
        yield { type: 'reasoning-delta', text: 'hidden' }
        yield {
          type: 'text-delta',
          text: JSON.stringify({
            items: [{ sources: refs, work: '已整理', gain: '便于核对', pending: false }],
          }),
        }
        yield { type: 'finish', reason: { kind: finish } }
      },
    }),
  },
}
registerWeeklyRoutes({
  connection: { requestRejection: (req) => (req.headers.authorization === 'demo' ? undefined : 401) },
  webServer: { register: (r) => routes.set(r.path, r.handler) },
  effect: (f) => f(),
  get: (k) => services[k],
})
const modernRoutes = new Map()
registerWeeklyRoutes({
  connection: {},
  webServer: { register: (r) => modernRoutes.set(r.path, r.handler) },
  effect: (f) => f(),
  get: (k) => services[k],
})
async function post(action, payload, status = 200, headers = {}, method = 'POST', peer) {
  const req = Readable.from([JSON.stringify(payload)])
  req.method = method
  req.headers = {
    host: 'localhost',
    origin: 'http://localhost',
    'content-type': 'application/json',
    authorization: 'demo',
    ...headers,
  }
  const res = {
    setHeader() {},
    end(text) {
      this.body = JSON.parse(text)
    },
  }
  const handlers = peer ? modernRoutes : routes
  await handlers.get('/livepage-api/weekly/' + action)(req, res, peer)
  assert.equal(res.statusCode, status, JSON.stringify(res.body))
  return res.body
}
const input = { ids: ['alpha', 'alpha', 'child', 'missing', 'broken'], start: 100, end: 200 }
await post('read', input, 403, { origin: 'null' })
await post('read', input, 401, { authorization: '' })
await post('read', input, 405, {}, 'GET')
await post('read', { ...input, end: 9e8 }, 400)
assert.deepEqual(read, [])
const { records, route, failed } = await post('read', input)
assert.equal(records.length, 1)
assert.equal(failed, 1)
assert.equal(records[0].text, '完成检查 [省略凭据] [省略链接或路径] [省略代码块]')
assert.deepEqual(read, ['alpha', 'broken'])
assert.equal(calls.length, 0)
const gen = { records: ['仅选中的修改内容'], route, confirmed: true }
await post('generate', gen, 403, { origin: 'http://other.invalid' })
await post('generate', { ...gen, confirmed: false }, 400)
model = 'changed'
await post('generate', gen, 409)
assert.equal(calls.length, 0)
model = 'demo'
const report = await post('generate', gen)
assert.equal(report.items[0].work, '已整理')
assert.equal(calls[0].tools, undefined)
assert.deepEqual(JSON.parse(calls[0].messages[0].content[0].text), [{ id: 1, text: '仅选中的修改内容' }])
assert.match(calls[0].system, /工作周报/)
const month = { ...input, period: 'month', start: Date.UTC(2024, 0, 1), end: Date.UTC(2024, 1, 1) }
await post('read', month)
await post('read', { ...month, end: Date.UTC(2024, 1, 2) }, 400)
await post('read', { ...month, period: 'week' }, 400)
await post('generate', { ...gen, period: 'month' })
assert.match(calls[1].system, /工作月报/)
await post('generate', { ...gen, period: 'year' }, 400)
// Modern WebServer supplies its owner after admission, independently of HTTP headers.
const peer = { principal: { kind: 'owner' }, signal: new AbortController().signal }
const modern = await post('read', input, 200, { authorization: '' }, 'POST', peer)
assert.deepEqual(modern.records, records)
await post('generate', gen, 403, {}, 'POST', { ...peer, principal: { kind: 'guest' } })
await post('generate', { ...gen, confirmed: false }, 400, {}, 'POST', peer)
assert.equal(calls.length, 2)
const generated = await post('generate', gen, 200, { authorization: '' }, 'POST', peer)
assert.deepEqual(generated, report)
assert.equal(calls.length, 3)
refs = [2]
await post('generate', gen, 502)
finish = 'error'
await post('generate', gen, 502)
console.log(
  'OK weekly scope, dates, redaction, authentication, selected-only generation and evidence validation',
)
