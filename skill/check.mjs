import { agentManifest, agentMessage } from './agent-contract.mjs'

// Authoring check for the documented script form. The viewer independently
// checks the browser-parsed DOM before connecting its sandbox port.
export function checkAgent(html, sample) {
  const blocks = []
  for (const [, attrs = '', body] of html.matchAll(
    /<!--[\s\S]*?-->|<script\b((?:"[^"]*"|'[^']*'|[^'">])*)>([\s\S]*?)<\/script\s*>/gi,
  )) {
    if (!/\sid\s*=\s*(?:"livepage-agent"|'livepage-agent'|livepage-agent(?=\s|$))/i.test(attrs)) continue
    if (!/\stype\s*=\s*(?:"application\/json"|'application\/json'|application\/json(?=\s|$))/i.test(attrs))
      throw Error('livepage-agent 必须使用 application/json')
    blocks.push(body)
  }
  if (blocks.length > 1) throw Error('每个版本只支持一个 livepage-agent 声明')
  if (!blocks.length) {
    if (/<script\b[^>]*\bid\s*=\s*["']?livepage-agent\b/i.test(html))
      throw Error('请检查 livepage-agent 标签是否完整')
    if (sample !== undefined) throw Error('草稿缺少 livepage-agent 声明')
    return null
  }
  let m
  try {
    m = agentManifest(blocks[0])
  } catch {
    throw Error('livepage-agent 声明无效，请检查 JSON、重复字段、v、id、title、instruction、inputs 和 output')
  }
  if (sample !== undefined) {
    try {
      agentMessage(m, JSON.parse(sample))
    } catch {
      throw Error('样例请求与任务声明不匹配，请检查 action、input、字段类型和大小限制')
    }
  }
  return {
    action: m.id,
    fields: Object.keys(m.inputs),
    output: m.output,
    ...(sample === undefined ? {} : { requestValid: true }),
  }
}
