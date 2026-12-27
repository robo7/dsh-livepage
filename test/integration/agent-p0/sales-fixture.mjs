// Deterministic model output for workbook regression only. Never shipped.
export function workbookReply(html, edit, percent) {
  const rule = /const rule = \{ net: true, sort: '(?:rate|ref)', refund: [\d.]+ \}/g
  const block = /<script id="livepage-agent" type="application\/json">([\s\S]*?)<\/script>/
  const raw = html.match(block)?.[1]
  if (!raw || html.match(rule)?.length !== 1) throw Error('该版本不是标准经营模板，请在原文上修改')
  const m = JSON.parse(raw)
  const priority = edit
    ? '优先按退款率从高到低列出预警门店，再分析销售缺口'
    : '按销售缺口列出未达标门店，再说明退款预警'
  m.instruction =
    '只分析本次筛选范围，不推算全区。' +
    priority +
    '。退款率为退款额除以销售额，严格大于' +
    percent +
    '%才预警。金额单位为元。给出数字依据和核查建议，区分事实和假设，不执行外部操作。'
  const sort = edit ? 'ref' : 'rate'
  return html
    .replace(rule, "const rule = { net: true, sort: '" + sort + "', refund: " + percent + ' }')
    .replace(block, (tag) => tag.replace(raw, () => '\n' + JSON.stringify(m, null, 2) + '\n'))
    .replace(/'退款率超过[\d.]+%的门店'/g, "'退款率超过' + rule.refund + '%的门店'")
}
