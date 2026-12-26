window.__ModuleLoader__.load({id:'dsh-livepage',factory:require=>{
const R=require('react'), h=R.createElement
function Panel({mountPanel}){
 const node=R.useRef(null)
 R.useEffect(()=>mountPanel(node.current),[mountPanel])
 return h('div',{ref:node,style:{height:'100%',width:'100%',overflow:'auto',minHeight:0}})
}
// Use the same green as the LivePage brand mark and honor the host sidebar's requested icon size.
const Icon=({size=18}={})=>h('svg',{viewBox:'0 0 192 192',width:size,height:size,fill:'#00BF94','aria-hidden':true},
  h('path',{d:'M12 51Q47 54 65 78Q47 124 45 178Q36 149 12 138Z M48 182C66 73 108 25 178 10V107C121 108 76 138 48 182Z M51 183Q100 150 149 148L142 180Q93 171 51 183Z'}))
function apply(ctx){
 const mountPanel=el=>mount(el,ctx)
 ctx.slots.inject('main',()=>ctx.slots.register({name:'main',key:'livepage',inject:()=>({mountPanel})},Panel))
 ctx.slots.inject('sidebar.panellist',()=>ctx.slots.register({name:'sidebar.panellist',id:'livepage',order:15,label:()=> '活页'},Icon))
}
// Match DSH's new-conversation workspace policy, but create a fresh Session so
// choosing LivePage cannot overwrite a user's existing blank-session draft.
async function livepageWorkspace(ctx,requested,signal){
 const ws=ctx.workspaces.list,ss=ctx.sessions.list
 const ready=()=>{
  const w=ws.getSnapshot(),s=ss.getSnapshot()
  return (w.phase===undefined||w.phase==='ready')&&(s.phase===undefined||s.phase==='ready')?{w,s}:null
 }
 signal.throwIfAborted()
 let state=ready()
 if(!state)state=await new Promise((resolve,reject)=>{
  const stops=[];let settled=false,timer
  const finish=(error,value)=>{if(settled)return;settled=true;clearTimeout(timer);signal.removeEventListener('abort',abort);for(const stop of stops)stop();error?reject(error):resolve(value)}
  const inspect=()=>{const value=ready();if(value)finish(null,value)}
  const abort=()=>finish(signal.reason||Error('操作已取消'))
  timer=setTimeout(()=>finish(Error('工作区正在加载，请稍后重试')),5000)
  signal.addEventListener('abort',abort,{once:true})
  stops.push(ws.subscribe(inspect),ss.subscribe(inspect))
  if(signal.aborted)abort();else inspect()
 })
 signal.throwIfAborted()
 const {w,s}=state,items=w.items||[],byId=s.byId||{}
 if(requested){if(items.some(x=>x.workspaceId===requested))return requested;throw Error('所选工作区不存在')}
 const current=items.find(x=>x.sessionIds.some(id=>(byId[id]?.retainedBy?.mainView||0)>0))
 if(current)return current.workspaceId
 // The native DSH fallback is most recently used, with registry order for ties.
 let recent,latest=-Infinity
 for(const item of items){
  let time=-Infinity
  for(const id of item.sessionIds){const v=byId[id]?.updatedAt;if(Number.isFinite(v))time=Math.max(time,v)}
  if(time===-Infinity){const v=Date.parse(item.createdAt);if(Number.isFinite(v))time=v}
  if(!recent||time>latest){recent=item;latest=time}
 }
 if(recent)return recent.workspaceId
 // Use only the first-use initializer; never invent a directory or ungrouped session.
 if(typeof ctx.workspaces.initializeDefault==='function'&&(s.ids||Object.keys(byId)).length===0){
  const initialized=await ctx.workspaces.initializeDefault(signal)
  signal.throwIfAborted()
  if(initialized?.workspaceId)return initialized.workspaceId
 }
 throw Error('请先在 DSH 选择或创建工作区')
}
async function newChat(ctx,workspaceId,prompt,signal){
 const target=await livepageWorkspace(ctx,workspaceId,signal)
 signal.throwIfAborted()
 const id=await ctx.sessions.create({workspaceId:target})
 signal.throwIfAborted()
 return ctx.sessions.using(id,{source:'controllerOperation',signal},async ref=>{
 const catalog=await ctx.remote.skills.list({sessionId:id},signal)
 signal.throwIfAborted()
 if(!catalog.ok||!Array.isArray(catalog.value?.skills)||!catalog.value.skills.some(s=>s.name==='livepage'&&s.invocation?.userInvocable!==false))throw Error('当前会话未找到可用的 /livepage')

 const input=ctx.conversation.input
 if(typeof input.requestDraftInitialization!=='function'){
   const composer=input.for(ref.binding.ctx)
   if(composer.state.getSnapshot().draft)throw Error('新会话已有草稿，已保留')
   composer.setDraft(prompt)
   ctx.uiWorkspace.openSession(id)
   return
 }
 const state=ctx.conversation.input.requestDraftInitialization(ref.binding,{prompt,whenDraftExists:'keep'})
 if(state!=='applied')throw Error('未能预填技能，已保留原草稿')
 ctx.uiWorkspace.openSession(id)
 })
}

const sampleHTML="\u003c!doctype html>\n\u003chtml lang=\"zh-CN\">\n\u003chead>\n\u003cmeta charset=\"utf-8\">\n\u003cmeta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n\u003ctitle>工作统计\u003c/title>\n\u003cscript id=\"livepage\" type=\"application/json\">{\"v\":1,\"source\":\"sessions\",\"projection\":\"livepageLines\",\"daily\":true,\"days\":30,\"fields\":[\"added\",\"modified\",\"deleted\",\"docAdded\",\"docModified\",\"files\",\"sessions\",\"skipped\"]}\u003c/script>\n\u003cstyle>\n  :root {\n    --bg: #f4f6fa;\n    --surface: #ffffff;\n    --surface-sub: #f8fafc;\n    --ink: #0f172a;\n    --ink-2: #334155;\n    --muted: #64748b;\n    --faint: #cbd5e1;\n    --line: #e2e8f0;\n    --line-strong: #cbd5e1;\n    --added: #0e9f76;\n    --added-soft: #e6f7f1;\n    --modified: #2563eb;\n    --modified-soft: #eaf1ff;\n    --deleted: #e05246;\n    --deleted-soft: #fdeeed;\n    --doc-added: #0891b2;\n    --doc-added-soft: #e6f6fa;\n    --doc-mod: #7c3aed;\n    --doc-mod-soft: #f2ecfe;\n    --files: #d97706;\n    --files-soft: #fef4e6;\n    --sessions: #334155;\n    --sessions-soft: #eef2f6;\n    --radius: 14px;\n    --sans: -apple-system, BlinkMacSystemFont, \"PingFang SC\", \"Hiragino Sans GB\", \"Microsoft YaHei\", system-ui, sans-serif;\n    --mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;\n  }\n  html[data-theme=\"dark\"] {\n    --bg: #10151c;\n    --surface: #171e27;\n    --surface-sub: #1e2733;\n    --ink: #ecf2f8;\n    --ink-2: #a9b9ca;\n    --muted: #7f91a5;\n    --faint: #334254;\n    --line: #283443;\n    --line-strong: #39485b;\n    --added: #20b496;\n    --added-soft: rgba(32, 180, 150, .16);\n    --modified: #5893ff;\n    --modified-soft: rgba(88, 147, 255, .16);\n    --deleted: #f2746b;\n    --deleted-soft: rgba(242, 116, 107, .16);\n    --doc-added: #38bde0;\n    --doc-added-soft: rgba(56, 189, 224, .16);\n    --doc-mod: #a682ff;\n    --doc-mod-soft: rgba(166, 130, 255, .16);\n    --files: #f0ab48;\n    --files-soft: rgba(240, 171, 72, .16);\n    --sessions: #9bb0c4;\n    --sessions-soft: rgba(155, 176, 196, .16);\n  }\n  html[data-theme=\"dark\"] .seg { background: #1f2936; }\n  html[data-theme=\"dark\"] .delta.up { color: #38d3b3; }\n  html[data-theme=\"dark\"] .delta.down { color: #f68c83; }\n  * { box-sizing: border-box; }\n  html, body { margin: 0; padding: 0; }\n  body {\n    background: var(--bg);\n    color: var(--ink);\n    font: 14px/1.55 var(--sans);\n    -webkit-font-smoothing: antialiased;\n  }\n  main {\n    max-width: 1120px;\n    margin: 0 auto;\n    padding: 24px 24px 32px;\n    display: flex;\n    flex-direction: column;\n    gap: 16px;\n  }\n\n  /* Header Command Bar */\n  .topbar {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 14px;\n    flex-wrap: wrap;\n  }\n  .title-group {\n    display: flex;\n    align-items: center;\n    gap: 10px;\n    position: relative;\n  }\n  h1 {\n    margin: 0;\n    font-size: 24px;\n    font-weight: 700;\n    letter-spacing: -.025em;\n    line-height: 1.2;\n  }\n  .scope-pill {\n    display: inline-flex;\n    align-items: center;\n    gap: 6px;\n    padding: 3px 10px;\n    border-radius: 999px;\n    background: var(--surface);\n    border: 1px solid var(--line);\n    color: var(--ink-2);\n    font-size: 12px;\n    font-weight: 500;\n  }\n  .scope-pill i {\n    width: 6px;\n    height: 6px;\n    border-radius: 50%;\n    background: var(--added);\n    display: block;\n  }\n  .info-btn {\n    width: 22px;\n    height: 22px;\n    border-radius: 50%;\n    border: 1px solid var(--line-strong);\n    background: var(--surface);\n    color: var(--muted);\n    font: 600 12px/1 var(--mono);\n    display: grid;\n    place-items: center;\n    cursor: pointer;\n    padding: 0;\n    transition: border-color .15s, color .15s, background-color .15s;\n  }\n  .info-btn:hover, .info-btn[aria-expanded=\"true\"] {\n    border-color: var(--ink);\n    color: var(--ink);\n    background: var(--surface-sub);\n  }\n  .info-pop {\n    position: absolute;\n    top: calc(100% + 10px);\n    left: 0;\n    z-index: 40;\n    width: min(360px, calc(100vw - 32px));\n    background: var(--surface);\n    border: 1px solid var(--line-strong);\n    border-radius: 12px;\n    padding: 14px 16px;\n    box-shadow: 0 16px 36px -12px rgba(15, 23, 42, .18);\n    font-size: 12.5px;\n    line-height: 1.65;\n    color: var(--ink-2);\n  }\n  .info-pop[hidden] { display: none; }\n  .info-pop dl {\n    margin: 0;\n    display: grid;\n    grid-template-columns: auto 1fr;\n    gap: 6px 12px;\n  }\n  .info-pop dt { font-weight: 600; color: var(--ink); white-space: nowrap; }\n  .info-pop dd { margin: 0; }\n\n  .controls {\n    display: flex;\n    align-items: center;\n    gap: 8px;\n    flex-wrap: wrap;\n  }\n  .seg {\n    display: inline-flex;\n    background: #e9eef5;\n    padding: 3px;\n    border-radius: 10px;\n    gap: 2px;\n  }\n  .seg button {\n    border: 0;\n    background: transparent;\n    color: var(--ink-2);\n    font: 500 12.5px/1 var(--sans);\n    padding: 7px 11px;\n    border-radius: 7px;\n    cursor: pointer;\n    transition: background-color .14s, color .14s, box-shadow .14s;\n    white-space: nowrap;\n  }\n  .seg button:hover { color: var(--ink); }\n  .seg button.on {\n    background: var(--surface);\n    color: var(--ink);\n    font-weight: 600;\n    box-shadow: 0 1px 3px rgba(15, 23, 42, .1);\n  }\n  .act-btn {\n    border: 1px solid var(--line-strong);\n    background: var(--surface);\n    color: var(--ink-2);\n    font: 500 12.5px/1 var(--sans);\n    padding: 8px 12px;\n    border-radius: 9px;\n    cursor: pointer;\n    display: inline-flex;\n    align-items: center;\n    gap: 5px;\n    transition: border-color .14s, color .14s, background-color .14s;\n    white-space: nowrap;\n  }\n  .act-btn:hover { border-color: var(--ink); color: var(--ink); }\n  .act-btn.on { background: var(--ink); color: #fff; border-color: var(--ink); }\n  .act-btn svg { width: 13px; height: 13px; flex: none; }\n\n  /* KPI Tier 1: Primary 3 Line Metrics */\n  .kpi-primary {\n    display: grid;\n    grid-template-columns: repeat(3, minmax(0, 1fr));\n    gap: 12px;\n  }\n  .kpi-card {\n    background: var(--surface);\n    border: 1px solid var(--line);\n    border-radius: var(--radius);\n    padding: 16px 18px 14px;\n    display: flex;\n    flex-direction: column;\n    gap: 8px;\n    cursor: pointer;\n    text-align: left;\n    position: relative;\n    transition: border-color .16s, box-shadow .16s, transform .16s;\n  }\n  .kpi-card:hover {\n    border-color: var(--line-strong);\n    box-shadow: 0 6px 18px -10px rgba(15, 23, 42, .14);\n  }\n  .kpi-card.focus {\n    border-color: var(--c);\n    box-shadow: 0 0 0 1px var(--c), 0 8px 20px -12px rgba(15, 23, 42, .18);\n  }\n  .kpi-head {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 8px;\n  }\n  .kpi-label {\n    display: inline-flex;\n    align-items: center;\n    gap: 7px;\n    font-size: 13px;\n    font-weight: 600;\n    color: var(--ink-2);\n  }\n  .dot {\n    width: 8px;\n    height: 8px;\n    border-radius: 3px;\n    background: var(--c);\n    flex: none;\n  }\n  .delta {\n    font: 600 11.5px/1 var(--mono);\n    font-variant-numeric: tabular-nums;\n    padding: 3px 7px;\n    border-radius: 999px;\n    background: var(--surface-sub);\n    color: var(--muted);\n  }\n  .delta.up { background: var(--added-soft); color: #0b7a5a; }\n  .delta.down { background: var(--deleted-soft); color: #c43d32; }\n  .kpi-mid {\n    display: flex;\n    align-items: flex-end;\n    justify-content: space-between;\n    gap: 12px;\n  }\n  .kpi-val-wrap {\n    display: flex;\n    align-items: baseline;\n    gap: 5px;\n    min-width: 0;\n  }\n  .kpi-card b {\n    font-size: clamp(26px, 3.2vw, 34px);\n    font-weight: 700;\n    line-height: 1.08;\n    letter-spacing: -.03em;\n    font-variant-numeric: tabular-nums;\n    color: var(--ink);\n  }\n  .kpi-unit {\n    font-size: 12px;\n    color: var(--muted);\n    font-weight: 500;\n  }\n  .spark {\n    width: 86px;\n    height: 28px;\n    flex: none;\n    overflow: visible;\n  }\n  .kpi-foot {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 8px;\n    font-size: 12px;\n    color: var(--muted);\n    font-variant-numeric: tabular-nums;\n    border-top: 1px solid #f1f5f9;\n    padding-top: 8px;\n  }\n  .kpi-foot strong {\n    font-weight: 600;\n    color: var(--ink-2);\n  }\n\n  /* KPI Tier 2: Secondary 4 Metrics Strip (Docs, Files, Sessions) */\n  .kpi-secondary {\n    display: grid;\n    grid-template-columns: repeat(4, minmax(0, 1fr));\n    background: var(--surface);\n    border: 1px solid var(--line);\n    border-radius: var(--radius);\n    overflow: hidden;\n  }\n  .mini-kpi {\n    padding: 13px 16px;\n    border: 0;\n    border-right: 1px solid var(--line);\n    background: transparent;\n    text-align: left;\n    cursor: pointer;\n    display: flex;\n    flex-direction: column;\n    gap: 5px;\n    transition: background-color .14s;\n  }\n  .mini-kpi:last-child { border-right: 0; }\n  .mini-kpi:hover { background: var(--surface-sub); }\n  .mini-kpi.focus { background: var(--soft); }\n  .mini-top {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 6px;\n    font-size: 12.5px;\n    color: var(--ink-2);\n    font-weight: 600;\n  }\n  .mini-top span {\n    display: inline-flex;\n    align-items: center;\n    gap: 6px;\n  }\n  .mini-tag {\n    font: 500 11px/1 var(--mono);\n    font-variant-numeric: tabular-nums;\n    color: var(--muted);\n    background: var(--surface-sub);\n    padding: 3px 6px;\n    border-radius: 6px;\n  }\n  .mini-val {\n    display: flex;\n    align-items: baseline;\n    gap: 5px;\n  }\n  .mini-kpi b {\n    font-size: 22px;\n    font-weight: 700;\n    line-height: 1.15;\n    letter-spacing: -.025em;\n    font-variant-numeric: tabular-nums;\n    color: var(--ink);\n  }\n\n  /* Main Analytics Row: Chart + Composition/Rhythm */\n  .stage-grid {\n    display: grid;\n    grid-template-columns: minmax(0, 1.85fr) minmax(276px, 1fr);\n    gap: 14px;\n    align-items: stretch;\n  }\n  .panel {\n    background: var(--surface);\n    border: 1px solid var(--line);\n    border-radius: var(--radius);\n    padding: 18px 20px;\n    display: flex;\n    flex-direction: column;\n    gap: 14px;\n    min-width: 0;\n  }\n  .panel-head {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 10px;\n    flex-wrap: wrap;\n  }\n  h2 {\n    margin: 0;\n    font-size: 15px;\n    font-weight: 700;\n    letter-spacing: -.015em;\n    color: var(--ink);\n  }\n  .legend-row {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 10px;\n    flex-wrap: wrap;\n    font-size: 12px;\n    color: var(--muted);\n  }\n  .legends {\n    display: flex;\n    align-items: center;\n    gap: 8px;\n    flex-wrap: wrap;\n  }\n  .leg-chip {\n    display: inline-flex;\n    align-items: center;\n    gap: 5px;\n    padding: 3px 8px;\n    border-radius: 6px;\n    border: 1px solid transparent;\n    background: transparent;\n    color: var(--ink-2);\n    font: 500 12px/1.2 var(--sans);\n    cursor: pointer;\n    transition: opacity .15s, background-color .15s, border-color .15s;\n  }\n  .leg-chip:hover { background: var(--surface-sub); }\n  .leg-chip.off { opacity: .36; text-decoration: line-through; }\n  .leg-chip .swatch {\n    width: 8px;\n    height: 8px;\n    border-radius: 2.5px;\n    background: var(--c);\n  }\n  .leg-chip .line-swatch {\n    width: 12px;\n    height: 2.5px;\n    border-radius: 2px;\n    background: var(--c);\n  }\n  .chart-wrap {\n    position: relative;\n    width: 100%;\n    min-height: 236px;\n    flex: 1;\n    display: flex;\n    flex-direction: column;\n  }\n  #chart-svg {\n    width: 100%;\n    height: 256px;\n    display: block;\n    user-select: none;\n  }\n  .chart-tip {\n    position: absolute;\n    top: 8px;\n    left: 8px;\n    z-index: 20;\n    pointer-events: none;\n    background: rgba(15, 23, 42, .95);\n    color: #f8fafc;\n    border-radius: 10px;\n    padding: 10px 12px;\n    font-size: 12px;\n    min-width: 196px;\n    box-shadow: 0 12px 28px -8px rgba(15, 23, 42, .35);\n    transition: opacity .1s ease;\n  }\n  .chart-tip[hidden] { display: none; }\n  .tip-date {\n    font: 600 12px/1.2 var(--mono);\n    color: #94a3b8;\n    margin-bottom: 7px;\n    display: flex;\n    justify-content: space-between;\n    gap: 12px;\n  }\n  .tip-grid {\n    display: grid;\n    grid-template-columns: repeat(2, minmax(0, 1fr));\n    gap: 4px 14px;\n  }\n  .tip-item {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 8px;\n  }\n  .tip-k {\n    display: inline-flex;\n    align-items: center;\n    gap: 5px;\n    color: #cbd5e1;\n  }\n  .tip-k i {\n    width: 6px;\n    height: 6px;\n    border-radius: 2px;\n    background: var(--c);\n    display: block;\n  }\n  .tip-item b {\n    font-family: var(--mono);\n    font-weight: 600;\n    font-variant-numeric: tabular-nums;\n    color: #ffffff;\n  }\n\n  /* Right Insight Panel: Structure & Rhythm */\n  .insight-block {\n    display: flex;\n    flex-direction: column;\n    gap: 8px;\n  }\n  .insight-sub {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    font-size: 12.5px;\n    color: var(--ink-2);\n    font-weight: 600;\n  }\n  .insight-sub span:last-child {\n    font-family: var(--mono);\n    font-variant-numeric: tabular-nums;\n    color: var(--muted);\n    font-weight: 600;\n  }\n  .ratio-bar {\n    height: 10px;\n    border-radius: 999px;\n    background: #eef2f6;\n    overflow: hidden;\n    display: flex;\n    gap: 2px;\n  }\n  .ratio-bar span {\n    height: 100%;\n    border-radius: 999px;\n    transition: width .28s ease;\n  }\n  .ratio-legend {\n    display: flex;\n    justify-content: space-between;\n    gap: 8px;\n    font-size: 12px;\n    color: var(--muted);\n    font-variant-numeric: tabular-nums;\n  }\n  .ratio-legend span {\n    display: inline-flex;\n    align-items: center;\n    gap: 5px;\n  }\n  .ratio-legend i {\n    width: 7px;\n    height: 7px;\n    border-radius: 2px;\n    background: var(--c);\n    display: block;\n  }\n  .divider {\n    height: 1px;\n    background: #f1f5f9;\n  }\n  .heat-grid {\n    display: grid;\n    grid-template-columns: repeat(10, minmax(0, 1fr));\n    gap: 5px;\n  }\n  .heat-grid.compact {\n    grid-template-columns: repeat(7, minmax(0, 1fr));\n  }\n  .heat-cell {\n    aspect-ratio: 1;\n    border-radius: 6px;\n    border: 1px solid transparent;\n    background: #eef2f6;\n    cursor: pointer;\n    position: relative;\n    transition: transform .12s, border-color .12s;\n    padding: 0;\n  }\n  .heat-cell:hover { transform: scale(1.08); border-color: var(--ink); }\n  .heat-cell.lv1 { background: #c7f0e2; }\n  .heat-cell.lv2 { background: #6fd8b9; }\n  .heat-cell.lv3 { background: #19b086; }\n  .heat-cell.lv4 { background: #0a7356; }\n  .heat-cell.sel {\n    border-color: var(--ink);\n    box-shadow: 0 0 0 2px rgba(15, 23, 42, .22);\n  }\n  .heat-scale {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    font-size: 11.5px;\n    color: var(--muted);\n  }\n  .scale-dots {\n    display: inline-flex;\n    align-items: center;\n    gap: 3px;\n  }\n  .scale-dots i {\n    width: 9px;\n    height: 9px;\n    border-radius: 2.5px;\n    display: block;\n  }\n  .highlights {\n    display: grid;\n    grid-template-columns: repeat(2, minmax(0, 1fr));\n    gap: 8px;\n    margin-top: auto;\n  }\n  .hl-box {\n    background: var(--surface-sub);\n    border: 1px solid #eef2f6;\n    border-radius: 10px;\n    padding: 9px 11px;\n    display: flex;\n    flex-direction: column;\n    gap: 2px;\n  }\n  .hl-box span { font-size: 11.5px; color: var(--muted); }\n  .hl-box strong {\n    font-size: 13.5px;\n    font-weight: 700;\n    color: var(--ink);\n    font-variant-numeric: tabular-nums;\n  }\n\n  /* Empty State (1 sentence + 1 action button) */\n  .empty-state {\n    background: var(--surface);\n    border: 1px dashed var(--line-strong);\n    border-radius: var(--radius);\n    padding: 44px 20px;\n    text-align: center;\n    display: flex;\n    flex-direction: column;\n    align-items: center;\n    gap: 14px;\n  }\n  .empty-state[hidden] { display: none; }\n  .empty-state p {\n    margin: 0;\n    font-size: 14px;\n    color: var(--ink-2);\n  }\n  .empty-state button {\n    border: 1px solid var(--ink);\n    background: var(--ink);\n    color: #fff;\n    font: 600 13px/1 var(--sans);\n    padding: 9px 16px;\n    border-radius: 9px;\n    cursor: pointer;\n  }\n  .empty-state button:hover { opacity: .9; }\n\n  /* Full 8-Dimension Daily Breakdown Table */\n  .table-panel {\n    background: var(--surface);\n    border: 1px solid var(--line);\n    border-radius: var(--radius);\n    overflow: hidden;\n  }\n  .table-head {\n    padding: 15px 20px;\n    border-bottom: 1px solid var(--line);\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 10px;\n    flex-wrap: wrap;\n  }\n  .table-left {\n    display: flex;\n    align-items: center;\n    gap: 10px;\n    flex-wrap: wrap;\n  }\n  .pin-chip {\n    display: inline-flex;\n    align-items: center;\n    gap: 6px;\n    padding: 3px 9px;\n    border-radius: 999px;\n    background: var(--ink);\n    color: #fff;\n    font: 500 12px/1.2 var(--mono);\n    border: 0;\n    cursor: pointer;\n  }\n  .pin-chip[hidden] { display: none; }\n  .table-tools {\n    display: flex;\n    align-items: center;\n    gap: 8px;\n    flex-wrap: wrap;\n  }\n  .table-scroll {\n    width: 100%;\n    overflow-x: auto;\n  }\n  table {\n    width: 100%;\n    border-collapse: collapse;\n    font-size: 13px;\n    font-variant-numeric: tabular-nums;\n    min-width: 720px;\n  }\n  thead th {\n    background: var(--surface-sub);\n    color: var(--ink-2);\n    font-weight: 600;\n    font-size: 12px;\n    padding: 10px 14px;\n    border-bottom: 1px solid var(--line);\n    text-align: right;\n    white-space: nowrap;\n    cursor: pointer;\n    user-select: none;\n    transition: color .12s, background-color .12s;\n  }\n  thead th:first-child {\n    text-align: left;\n    padding-left: 20px;\n    position: sticky;\n    left: 0;\n    z-index: 2;\n    background: var(--surface-sub);\n  }\n  thead th:last-child { padding-right: 20px; }\n  thead th:hover { color: var(--ink); background: #eff3f8; }\n  thead th .th-inner {\n    display: inline-flex;\n    align-items: center;\n    gap: 5px;\n  }\n  thead th .th-dot {\n    width: 7px;\n    height: 7px;\n    border-radius: 2px;\n    background: var(--c);\n  }\n  thead th .sort-mark {\n    font-size: 10px;\n    color: var(--muted);\n    opacity: .55;\n  }\n  thead th.sorted .sort-mark {\n    color: var(--ink);\n    opacity: 1;\n  }\n  tbody tr {\n    border-bottom: 1px solid #f1f5f9;\n    cursor: pointer;\n    transition: background-color .1s;\n  }\n  tbody tr:hover { background: #f8fafc; }\n  tbody tr.selected { background: #eef4ff; }\n  tbody tr.selected td:first-child { background: #eef4ff; }\n  tbody tr:hover td:first-child { background: #f8fafc; }\n  tbody tr.idle td { color: var(--muted); }\n  tbody td {\n    padding: 10px 14px;\n    text-align: right;\n    color: var(--ink);\n    white-space: nowrap;\n  }\n  tbody td:first-child {\n    text-align: left;\n    padding-left: 20px;\n    font-family: var(--mono);\n    font-weight: 600;\n    font-size: 12.5px;\n    position: sticky;\n    left: 0;\n    background: var(--surface);\n    z-index: 1;\n  }\n  tbody td:last-child { padding-right: 20px; }\n  .date-cell {\n    display: inline-flex;\n    align-items: center;\n    gap: 7px;\n  }\n  .wk {\n    font-family: var(--sans);\n    font-weight: 500;\n    font-size: 11.5px;\n    color: var(--muted);\n  }\n  .today-badge {\n    font-family: var(--sans);\n    font-size: 10.5px;\n    font-weight: 600;\n    padding: 1px 6px;\n    border-radius: 999px;\n    background: var(--modified-soft);\n    color: var(--modified);\n  }\n  .peak-dot {\n    width: 6px;\n    height: 6px;\n    border-radius: 50%;\n    background: var(--files);\n    display: inline-block;\n  }\n  .num-cell {\n    display: inline-flex;\n    flex-direction: column;\n    align-items: flex-end;\n    gap: 3px;\n    min-width: 52px;\n  }\n  .num-cell.zero { color: var(--faint); font-weight: 400; }\n  .num-bar {\n    width: 48px;\n    height: 3px;\n    border-radius: 999px;\n    background: #f1f5f9;\n    overflow: hidden;\n    display: block;\n  }\n  .num-bar i {\n    display: block;\n    height: 100%;\n    border-radius: 999px;\n    background: var(--c);\n    margin-left: auto;\n  }\n  tfoot tr {\n    background: var(--surface-sub);\n    border-top: 1px solid var(--line);\n    font-weight: 700;\n  }\n  tfoot tr.avg-row {\n    background: #fbfcfe;\n    border-top: 1px solid #f1f5f9;\n    font-weight: 500;\n    color: var(--muted);\n  }\n  tfoot td {\n    padding: 10px 14px;\n    text-align: right;\n    white-space: nowrap;\n  }\n  tfoot td:first-child {\n    text-align: left;\n    padding-left: 20px;\n    position: sticky;\n    left: 0;\n    background: inherit;\n    z-index: 1;\n  }\n  tfoot td:last-child { padding-right: 20px; }\n\n  /* Single Footer */\n  footer {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 10px 18px;\n    flex-wrap: wrap;\n    padding-top: 4px;\n    font-size: 12px;\n    color: var(--muted);\n  }\n  footer .foot-left {\n    display: flex;\n    align-items: center;\n    gap: 8px;\n    flex-wrap: wrap;\n  }\n  .demo-tag {\n    display: inline-flex;\n    padding: 1px 7px;\n    border-radius: 999px;\n    background: var(--files-soft);\n    color: #9a5204;\n    font-weight: 600;\n    font-size: 11px;\n  }\n  .demo-tag[hidden] { display: none; }\n\n  @media (max-width: 920px) {\n    .stage-grid { grid-template-columns: 1fr; }\n    .kpi-secondary { grid-template-columns: repeat(2, minmax(0, 1fr)); }\n    .mini-kpi:nth-child(2) { border-right: 0; }\n    .mini-kpi:nth-child(1), .mini-kpi:nth-child(2) { border-bottom: 1px solid var(--line); }\n  }\n  @media (max-width: 640px) {\n    main { padding: 16px 14px 24px; gap: 12px; }\n    .kpi-primary { grid-template-columns: 1fr; }\n    .panel { padding: 14px; }\n    .table-head { padding: 12px 14px; }\n    thead th:first-child, tbody td:first-child, tfoot td:first-child { padding-left: 14px; }\n    thead th:last-child, tbody td:last-child, tfoot td:last-child { padding-right: 14px; }\n  }\n\u003c/style>\n\u003c/head>\n\u003cbody>\n\u003cmain>\n  \u003cheader class=\"topbar\">\n    \u003cdiv class=\"title-group\">\n      \u003ch1>工作统计\u003c/h1>\n      \u003cbutton type=\"button\" class=\"info-btn\" id=\"info-btn\" aria-label=\"查看统计口径\" aria-expanded=\"false\">i\u003c/button>\n      \u003cspan class=\"scope-pill\">\u003ci>\u003c/i>\u003cspan id=\"scope-text\">全部未归档会话\u003c/span>\u003c/span>\n      \u003cdiv class=\"info-pop\" id=\"info-pop\" hidden>\n        \u003cdl>\n          \u003cdt>新增 / 改写 / 删除\u003c/dt>\n          \u003cdd>文本文件编辑的行级变化，连续删增配对计为改写。\u003c/dd>\n          \u003cdt>文档新增 / 文档改写\u003c/dt>\n          \u003cdd>文档类文件（Markdown、TXT、RST、Doc 等）对应的新增与改写行数。\u003c/dd>\n          \u003cdt>文件数 / 会话数\u003c/dt>\n          \u003cdd>按自然日统计的涉及文件数与活跃未归档会话数。\u003c/dd>\n        \u003c/dl>\n      \u003c/div>\n    \u003c/div>\n\n    \u003cdiv class=\"controls\">\n      \u003cdiv class=\"seg\" id=\"range-seg\" role=\"tablist\" aria-label=\"统计周期\">\n        \u003cbutton type=\"button\" data-range=\"1\">今天\u003c/button>\n        \u003cbutton type=\"button\" data-range=\"3\">3 天\u003c/button>\n        \u003cbutton type=\"button\" data-range=\"7\" class=\"on\">7 天\u003c/button>\n        \u003cbutton type=\"button\" data-range=\"14\">14 天\u003c/button>\n        \u003cbutton type=\"button\" data-range=\"30\">30 天\u003c/button>\n      \u003c/div>\n      \u003cbutton type=\"button\" class=\"act-btn\" id=\"export-csv\">\n        \u003csvg viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\u003cpath d=\"M8 2.5v7.5m0 0-3-3m3 3 3-3M2.5 11.5v1.3a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-1.3\"/>\u003c/svg>\n        \u003cspan>导出 CSV\u003c/span>\n      \u003c/button>\n    \u003c/div>\n  \u003c/header>\n\n  \u003csection class=\"kpi-primary\" aria-label=\"核心变更指标\">\n    \u003carticle class=\"kpi-card\" data-metric=\"added\" style=\"--c:var(--added)\">\n      \u003cdiv class=\"kpi-head\">\n        \u003cspan class=\"kpi-label\">\u003ci class=\"dot\">\u003c/i>新增\u003c/span>\n        \u003cspan class=\"delta\" id=\"delta-added\">—\u003c/span>\n      \u003c/div>\n      \u003cdiv class=\"kpi-mid\">\n        \u003cdiv class=\"kpi-val-wrap\">\u003cb id=\"val-added\">—\u003c/b>\u003cspan class=\"kpi-unit\">行\u003c/span>\u003c/div>\n        \u003csvg class=\"spark\" id=\"spark-added\" viewBox=\"0 0 86 28\" aria-hidden=\"true\">\u003c/svg>\n      \u003c/div>\n      \u003cdiv class=\"kpi-foot\">\u003cspan id=\"sub-added-l\">净增 —\u003c/span>\u003cstrong id=\"sub-added-r\">日均 —\u003c/strong>\u003c/div>\n    \u003c/article>\n\n    \u003carticle class=\"kpi-card\" data-metric=\"modified\" style=\"--c:var(--modified)\">\n      \u003cdiv class=\"kpi-head\">\n        \u003cspan class=\"kpi-label\">\u003ci class=\"dot\">\u003c/i>改写\u003c/span>\n        \u003cspan class=\"delta\" id=\"delta-modified\">—\u003c/span>\n      \u003c/div>\n      \u003cdiv class=\"kpi-mid\">\n        \u003cdiv class=\"kpi-val-wrap\">\u003cb id=\"val-modified\">—\u003c/b>\u003cspan class=\"kpi-unit\">行\u003c/span>\u003c/div>\n        \u003csvg class=\"spark\" id=\"spark-modified\" viewBox=\"0 0 86 28\" aria-hidden=\"true\">\u003c/svg>\n      \u003c/div>\n      \u003cdiv class=\"kpi-foot\">\u003cspan id=\"sub-modified-l\">占变更 —\u003c/span>\u003cstrong id=\"sub-modified-r\">日均 —\u003c/strong>\u003c/div>\n    \u003c/article>\n\n    \u003carticle class=\"kpi-card\" data-metric=\"deleted\" style=\"--c:var(--deleted)\">\n      \u003cdiv class=\"kpi-head\">\n        \u003cspan class=\"kpi-label\">\u003ci class=\"dot\">\u003c/i>删除\u003c/span>\n        \u003cspan class=\"delta\" id=\"delta-deleted\">—\u003c/span>\n      \u003c/div>\n      \u003cdiv class=\"kpi-mid\">\n        \u003cdiv class=\"kpi-val-wrap\">\u003cb id=\"val-deleted\">—\u003c/b>\u003cspan class=\"kpi-unit\">行\u003c/span>\u003c/div>\n        \u003csvg class=\"spark\" id=\"spark-deleted\" viewBox=\"0 0 86 28\" aria-hidden=\"true\">\u003c/svg>\n      \u003c/div>\n      \u003cdiv class=\"kpi-foot\">\u003cspan id=\"sub-deleted-l\">占变更 —\u003c/span>\u003cstrong id=\"sub-deleted-r\">日均 —\u003c/strong>\u003c/div>\n    \u003c/article>\n  \u003c/section>\n\n  \u003csection class=\"kpi-secondary\" aria-label=\"文档与覆盖指标\">\n    \u003cbutton type=\"button\" class=\"mini-kpi\" data-jump=\"docs\" style=\"--c:var(--doc-added);--soft:var(--doc-added-soft)\">\n      \u003cdiv class=\"mini-top\">\u003cspan>\u003ci class=\"dot\">\u003c/i>文档新增\u003c/span>\u003cspan class=\"mini-tag\" id=\"tag-docAdded\">—\u003c/span>\u003c/div>\n      \u003cdiv class=\"mini-val\">\u003cb id=\"val-docAdded\">—\u003c/b>\u003cspan class=\"kpi-unit\">行\u003c/span>\u003c/div>\n    \u003c/button>\n    \u003cbutton type=\"button\" class=\"mini-kpi\" data-jump=\"docs\" style=\"--c:var(--doc-mod);--soft:var(--doc-mod-soft)\">\n      \u003cdiv class=\"mini-top\">\u003cspan>\u003ci class=\"dot\">\u003c/i>文档改写\u003c/span>\u003cspan class=\"mini-tag\" id=\"tag-docModified\">—\u003c/span>\u003c/div>\n      \u003cdiv class=\"mini-val\">\u003cb id=\"val-docModified\">—\u003c/b>\u003cspan class=\"kpi-unit\">行\u003c/span>\u003c/div>\n    \u003c/button>\n    \u003cbutton type=\"button\" class=\"mini-kpi\" data-jump=\"activity\" style=\"--c:var(--files);--soft:var(--files-soft)\">\n      \u003cdiv class=\"mini-top\">\u003cspan>\u003ci class=\"dot\">\u003c/i>文件数\u003c/span>\u003cspan class=\"mini-tag\" id=\"tag-files\">—\u003c/span>\u003c/div>\n      \u003cdiv class=\"mini-val\">\u003cb id=\"val-files\">—\u003c/b>\u003cspan class=\"kpi-unit\">个\u003c/span>\u003c/div>\n    \u003c/button>\n    \u003cbutton type=\"button\" class=\"mini-kpi\" data-jump=\"activity\" style=\"--c:var(--sessions);--soft:var(--sessions-soft)\">\n      \u003cdiv class=\"mini-top\">\u003cspan>\u003ci class=\"dot\">\u003c/i>会话数\u003c/span>\u003cspan class=\"mini-tag\" id=\"tag-sessions\">—\u003c/span>\u003c/div>\n      \u003cdiv class=\"mini-val\">\u003cb id=\"val-sessions\">—\u003c/b>\u003cspan class=\"kpi-unit\">次\u003c/span>\u003c/div>\n    \u003c/button>\n  \u003c/section>\n\n  \u003cdiv class=\"empty-state\" id=\"empty-state\" hidden>\n    \u003cp id=\"empty-msg\">所选周期内暂无文件编辑记录。\u003c/p>\n    \u003cbutton type=\"button\" id=\"empty-action\">查看近 30 天\u003c/button>\n  \u003c/div>\n\n  \u003csection class=\"stage-grid\" id=\"stage-grid\">\n    \u003cdiv class=\"panel\">\n      \u003cdiv class=\"panel-head\">\n        \u003ch2>每日趋势\u003c/h2>\n        \u003cdiv class=\"seg\" id=\"view-seg\" role=\"tablist\" aria-label=\"图表视图\">\n          \u003cbutton type=\"button\" data-view=\"lines\" class=\"on\">行变更\u003c/button>\n          \u003cbutton type=\"button\" data-view=\"docs\">文档产出\u003c/button>\n          \u003cbutton type=\"button\" data-view=\"activity\">文件与会话\u003c/button>\n        \u003c/div>\n      \u003c/div>\n\n      \u003cdiv class=\"legend-row\">\n        \u003cdiv class=\"legends\" id=\"chart-legends\">\u003c/div>\n        \u003cspan id=\"chart-sum\">合计 —\u003c/span>\n      \u003c/div>\n\n      \u003cdiv class=\"chart-wrap\" id=\"chart-wrap\">\n        \u003csvg id=\"chart-svg\" viewBox=\"0 0 640 256\" role=\"img\" aria-label=\"每日趋势图表\">\u003c/svg>\n        \u003cdiv class=\"chart-tip\" id=\"chart-tip\" hidden>\u003c/div>\n      \u003c/div>\n    \u003c/div>\n\n    \u003cdiv class=\"panel\">\n      \u003cdiv class=\"panel-head\">\n        \u003ch2>结构与节奏\u003c/h2>\n        \u003cspan id=\"active-ratio\" style=\"font:600 12px/1 var(--mono);color:var(--muted)\">—\u003c/span>\n      \u003c/div>\n\n      \u003cdiv class=\"insight-block\">\n        \u003cdiv class=\"insight-sub\">\u003cspan>变更构成\u003c/span>\u003cspan id=\"comp-total\">—\u003c/span>\u003c/div>\n        \u003cdiv class=\"ratio-bar\" id=\"comp-bar\">\u003c/div>\n        \u003cdiv class=\"ratio-legend\" id=\"comp-legend\">\u003c/div>\n      \u003c/div>\n\n      \u003cdiv class=\"divider\">\u003c/div>\n\n      \u003cdiv class=\"insight-block\">\n        \u003cdiv class=\"insight-sub\">\u003cspan>文档占比\u003c/span>\u003cspan id=\"doc-share-pct\">—\u003c/span>\u003c/div>\n        \u003cdiv class=\"ratio-bar\" id=\"doc-bar\">\u003c/div>\n        \u003cdiv class=\"ratio-legend\" id=\"doc-legend\">\u003c/div>\n      \u003c/div>\n\n      \u003cdiv class=\"divider\">\u003c/div>\n\n      \u003cdiv class=\"insight-block\">\n        \u003cdiv class=\"insight-sub\">\u003cspan>日活跃强度\u003c/span>\u003cspan id=\"heat-range-label\">近 7 天\u003c/span>\u003c/div>\n        \u003cdiv class=\"heat-grid compact\" id=\"heat-grid\">\u003c/div>\n        \u003cdiv class=\"heat-scale\">\n          \u003cspan>点选日期定位明细\u003c/span>\n          \u003cspan class=\"scale-dots\">少 \u003ci style=\"background:#eef2f6\">\u003c/i>\u003ci style=\"background:#c7f0e2\">\u003c/i>\u003ci style=\"background:#6fd8b9\">\u003c/i>\u003ci style=\"background:#19b086\">\u003c/i>\u003ci style=\"background:#0a7356\">\u003c/i> 多\u003c/span>\n        \u003c/div>\n      \u003c/div>\n\n      \u003cdiv class=\"highlights\">\n        \u003cdiv class=\"hl-box\">\u003cspan>峰值日\u003c/span>\u003cstrong id=\"hl-peak\">—\u003c/strong>\u003c/div>\n        \u003cdiv class=\"hl-box\">\u003cspan>单日最高文件 / 会话\u003c/span>\u003cstrong id=\"hl-max-fs\">—\u003c/strong>\u003c/div>\n      \u003c/div>\n    \u003c/div>\n  \u003c/section>\n\n  \u003csection class=\"table-panel\" id=\"table-panel\" aria-label=\"每日统计明细\">\n    \u003cdiv class=\"table-head\">\n      \u003cdiv class=\"table-left\">\n        \u003ch2>每日明细\u003c/h2>\n        \u003cbutton type=\"button\" class=\"pin-chip\" id=\"pin-chip\" hidden>\u003c/button>\n      \u003c/div>\n      \u003cdiv class=\"table-tools\">\n        \u003cbutton type=\"button\" class=\"act-btn\" id=\"active-only\">仅看活跃日\u003c/button>\n        \u003cbutton type=\"button\" class=\"act-btn\" id=\"copy-table\">复制表格\u003c/button>\n      \u003c/div>\n    \u003c/div>\n    \u003cdiv class=\"table-scroll\">\n      \u003ctable>\n        \u003cthead>\n          \u003ctr id=\"table-cols\">\n            \u003cth data-sort=\"date\" class=\"sorted\">\u003cspan class=\"th-inner\">日期\u003cspan class=\"sort-mark\">▼\u003c/span>\u003c/span>\u003c/th>\n            \u003cth data-sort=\"added\" style=\"--c:var(--added)\">\u003cspan class=\"th-inner\">\u003ci class=\"th-dot\">\u003c/i>新增\u003cspan class=\"sort-mark\">↕\u003c/span>\u003c/span>\u003c/th>\n            \u003cth data-sort=\"modified\" style=\"--c:var(--modified)\">\u003cspan class=\"th-inner\">\u003ci class=\"th-dot\">\u003c/i>改写\u003cspan class=\"sort-mark\">↕\u003c/span>\u003c/span>\u003c/th>\n            \u003cth data-sort=\"deleted\" style=\"--c:var(--deleted)\">\u003cspan class=\"th-inner\">\u003ci class=\"th-dot\">\u003c/i>删除\u003cspan class=\"sort-mark\">↕\u003c/span>\u003c/span>\u003c/th>\n            \u003cth data-sort=\"docAdded\" style=\"--c:var(--doc-added)\">\u003cspan class=\"th-inner\">\u003ci class=\"th-dot\">\u003c/i>文档新增\u003cspan class=\"sort-mark\">↕\u003c/span>\u003c/span>\u003c/th>\n            \u003cth data-sort=\"docModified\" style=\"--c:var(--doc-mod)\">\u003cspan class=\"th-inner\">\u003ci class=\"th-dot\">\u003c/i>文档改写\u003cspan class=\"sort-mark\">↕\u003c/span>\u003c/span>\u003c/th>\n            \u003cth data-sort=\"files\" style=\"--c:var(--files)\">\u003cspan class=\"th-inner\">\u003ci class=\"th-dot\">\u003c/i>文件数\u003cspan class=\"sort-mark\">↕\u003c/span>\u003c/span>\u003c/th>\n            \u003cth data-sort=\"sessions\" style=\"--c:var(--sessions)\">\u003cspan class=\"th-inner\">\u003ci class=\"th-dot\">\u003c/i>会话数\u003cspan class=\"sort-mark\">↕\u003c/span>\u003c/span>\u003c/th>\n          \u003c/tr>\n        \u003c/thead>\n        \u003ctbody id=\"table-body\">\u003c/tbody>\n        \u003ctfoot id=\"table-foot\">\u003c/tfoot>\n      \u003c/table>\n    \u003c/div>\n  \u003c/section>\n\n  \u003cfooter>\n    \u003cdiv class=\"foot-left\">\n      \u003cspan class=\"demo-tag\" id=\"demo-tag\" hidden>离线预览数据\u003c/span>\n      \u003cspan id=\"info\">正在等待文件编辑统计…\u003c/span>\n      \u003cspan>· 仅统计含差异的文本编辑，不含终端命令与外部修改\u003c/span>\n    \u003c/div>\n    \u003cspan id=\"status\">按全部会话更新\u003c/span>\n  \u003c/footer>\n\u003c/main>\n\n\u003cscript>\nconst $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)]\nconst NUM_KEYS=['added','modified','deleted','docAdded','docModified','files','sessions']\nconst COLORS={\n  added:'#0e9f76',modified:'#2563eb',deleted:'#e05246',\n  docAdded:'#0891b2',docModified:'#7c3aed',files:'#d97706',sessions:'#334155'\n}\nconst LABELS={\n  added:'新增',modified:'改写',deleted:'删除',\n  docAdded:'文档新增',docModified:'文档改写',files:'文件数',sessions:'会话数'\n}\nconst WK=['日','一','二','三','四','五','六']\n\nconst state={\n  latest:null,\n  updatedAt:null,\n  isDemo:false,\n  range:7,\n  view:'lines',\n  focusMetric:null,\n  hiddenSeries:new Set(),\n  pinnedDay:null,\n  activeOnly:false,\n  sortKey:'date',\n  sortDir:'desc',\n}\n\nconst fmt=n=>Math.round(n||0).toLocaleString('en-US')\nconst fmtCompact=n=>n>=10000?(n/10000).toFixed(1).replace(/\\.0$/,'')+'w':n>=1000?(n/1000).toFixed(1).replace(/\\.0$/,'')+'k':String(Math.round(n))\nconst pct=(a,b)=>b>0?Math.round(a*100/b)+'%':'0%'\nconst dayShort=d=>d.slice(5).replace('-','/')\nconst dayWeekday=d=>{const p=d.split('-').map(Number);return '周'+WK[new Date(p[0],p[1]-1,p[2]).getDay()]}\nconst todayKey=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}\nconst lineTotal=r=>(r.added||0)+(r.modified||0)+(r.deleted||0)\nconst anyActivity=r=>lineTotal(r)+(r.docAdded||0)+(r.docModified||0)+(r.files||0)+(r.sessions||0)>0\n\nfunction normalizeRow(raw){\n  const r={added:0,modified:0,deleted:0,docAdded:0,docModified:0,files:0,sessions:0,skipped:0}\n  if(!raw||typeof raw!=='object')return r\n  for(const k of Object.keys(r))if(Number.isFinite(raw[k]))r[k]=raw[k]\n  return r\n}\n\nfunction getAllEntries(){\n  if(!state.latest?.days)return []\n  return Object.entries(state.latest.days)\n    .sort((a,b)=>a[0].localeCompare(b[0]))\n    .map(([date,raw])=>({date,...normalizeRow(raw)}))\n}\n\nfunction getWindow(entries){\n  const cur=entries.slice(-state.range)\n  const prevEnd=Math.max(0,entries.length-state.range)\n  const prevStart=Math.max(0,prevEnd-state.range)\n  const prev=prevEnd-prevStart===state.range?entries.slice(prevStart,prevEnd):[]\n  return {cur,prev}\n}\n\nfunction sumKey(rows,k){return rows.reduce((acc,r)=>acc+(r[k]||0),0)}\n\nfunction renderSpark(svg,values,color){\n  svg.replaceChildren()\n  if(!values.length)return\n  const w=86,h=28,pad=3\n  const max=Math.max(1,...values)\n  const step=values.length>1?(w-pad*2)/(values.length-1):0\n  const pts=values.map((v,i)=>{\n    const x=values.length>1?pad+i*step:w/2\n    const y=h-pad-(v/max)*(h-pad*2)\n    return [x,y]\n  })\n  const ns='http://www.w3.org/2000/svg'\n  if(pts.length>1){\n    const area=document.createElementNS(ns,'path')\n    const d=`M ${pts[0][0].toFixed(1)} ${h} `+pts.map(p=>`L ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ')+` L ${pts[pts.length-1][0].toFixed(1)} ${h} Z`\n    area.setAttribute('d',d);area.setAttribute('fill',color);area.setAttribute('opacity','0.12')\n    const line=document.createElementNS(ns,'path')\n    line.setAttribute('d','M '+pts.map(p=>`${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' L '))\n    line.setAttribute('fill','none');line.setAttribute('stroke',color);line.setAttribute('stroke-width','1.8');line.setAttribute('stroke-linecap','round');line.setAttribute('stroke-linejoin','round')\n    svg.append(area,line)\n  }\n  const last=pts[pts.length-1]\n  const dot=document.createElementNS(ns,'circle')\n  dot.setAttribute('cx',last[0].toFixed(1));dot.setAttribute('cy',last[1].toFixed(1));dot.setAttribute('r','2.6');dot.setAttribute('fill',color)\n  svg.append(dot)\n}\n\nfunction renderDelta(el,curVal,prevVal,hasPrev){\n  el.className='delta'\n  if(!hasPrev){el.textContent='本周期';return}\n  if(prevVal===0){\n    if(curVal===0){el.textContent='持平';return}\n    el.classList.add('up');el.textContent='新增活跃';return\n  }\n  const diff=Math.round((curVal-prevVal)*100/prevVal)\n  if(diff===0){el.textContent='持平';return}\n  el.classList.add(diff>0?'up':'down')\n  el.textContent=(diff>0?'+':'')+diff+'%'\n}\n\nfunction renderKpis(cur,prev){\n  const hasPrev=prev.length===state.range&&prev.some(anyActivity)\n  const sums=Object.fromEntries(NUM_KEYS.map(k=>[k,sumKey(cur,k)]))\n  const totalLines=sums.added+sums.modified+sums.deleted\n  const daysLen=Math.max(1,cur.length)\n  const activeDays=cur.filter(anyActivity).length\n\n  $('#val-added').textContent=fmt(sums.added)\n  $('#val-modified').textContent=fmt(sums.modified)\n  $('#val-deleted').textContent=fmt(sums.deleted)\n  $('#val-docAdded').textContent=fmt(sums.docAdded)\n  $('#val-docModified').textContent=fmt(sums.docModified)\n  $('#val-files').textContent=fmt(sums.files)\n  $('#val-sessions').textContent=fmt(sums.sessions)\n\n  renderDelta($('#delta-added'),sums.added,sumKey(prev,'added'),hasPrev)\n  renderDelta($('#delta-modified'),sums.modified,sumKey(prev,'modified'),hasPrev)\n  renderDelta($('#delta-deleted'),sums.deleted,sumKey(prev,'deleted'),hasPrev)\n\n  renderSpark($('#spark-added'),cur.map(r=>r.added),COLORS.added)\n  renderSpark($('#spark-modified'),cur.map(r=>r.modified),COLORS.modified)\n  renderSpark($('#spark-deleted'),cur.map(r=>r.deleted),COLORS.deleted)\n\n  const net=sums.added-sums.deleted\n  $('#sub-added-l').textContent='净增 '+(net>0?'+':'')+fmt(net)+' 行'\n  $('#sub-added-r').textContent='日均 '+fmt(sums.added/daysLen)\n  $('#sub-modified-l').textContent='占总变更 '+pct(sums.modified,totalLines)\n  $('#sub-modified-r').textContent='日均 '+fmt(sums.modified/daysLen)\n  $('#sub-deleted-l').textContent='占总变更 '+pct(sums.deleted,totalLines)\n  $('#sub-deleted-r').textContent='日均 '+fmt(sums.deleted/daysLen)\n\n  $('#tag-docAdded').textContent=sums.added?'占新增 '+pct(sums.docAdded,sums.added):'0%'\n  $('#tag-docModified').textContent=sums.modified?'占改写 '+pct(sums.docModified,sums.modified):'0%'\n  $('#tag-files').textContent='日均 '+(sums.files/daysLen).toFixed(1).replace(/\\.0$/,'')\n  $('#tag-sessions').textContent='活跃 '+activeDays+'/'+cur.length+' 天'\n\n  $$('.kpi-card').forEach(el=>el.classList.toggle('focus',state.focusMetric===el.dataset.metric))\n  $$('.mini-kpi').forEach(el=>el.classList.toggle('focus',\n    (el.dataset.jump==='docs'&&state.view==='docs')||(el.dataset.jump==='activity'&&state.view==='activity')\n  ))\n}\n\nfunction showTooltip(row,xRatio){\n  const tip=$('#chart-tip')\n  tip.hidden=false\n  const net=row.added-row.deleted\n  tip.innerHTML=\n    `\u003cdiv class=\"tip-date\">\u003cspan>${row.date} ${dayWeekday(row.date)}\u003c/span>\u003cspan>净增 ${net>0?'+':''}${fmt(net)}\u003c/span>\u003c/div>`+\n    `\u003cdiv class=\"tip-grid\">`+\n    NUM_KEYS.map(k=>`\u003cdiv class=\"tip-item\">\u003cspan class=\"tip-k\" style=\"--c:${COLORS[k]}\">\u003ci>\u003c/i>${LABELS[k]}\u003c/span>\u003cb>${fmt(row[k])}\u003c/b>\u003c/div>`).join('')+\n    `\u003c/div>`\n  const wrap=$('#chart-wrap')\n  const wrapW=wrap.clientWidth||600\n  const tipW=tip.offsetWidth||210\n  let left=xRatio*wrapW-tipW/2\n  if(left\u003c6)left=6\n  if(left+tipW>wrapW-6)left=wrapW-tipW-6\n  tip.style.left=left+'px'\n}\n\nfunction hideTooltip(){$('#chart-tip').hidden=true}\n\nfunction renderChart(cur){\n  const svg=$('#chart-svg'),legBox=$('#chart-legends')\n  svg.replaceChildren();legBox.replaceChildren()\n  const ns='http://www.w3.org/2000/svg'\n  const mk=(tag,attrs={})=>{const el=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));return el}\n\n  let series=[]\n  if(state.view==='lines'){\n    series=['added','modified','deleted'].map(k=>({key:k,type:'bar'}))\n  }else if(state.view==='docs'){\n    series=['docAdded','docModified'].map(k=>({key:k,type:'bar'}))\n  }else{\n    series=[{key:'files',type:'bar'},{key:'sessions',type:'line'}]\n  }\n\n  for(const s of series){\n    const active=!state.hiddenSeries.has(s.key)&&(!state.focusMetric||state.view!=='lines'||state.focusMetric===s.key)\n    const btn=document.createElement('button')\n    btn.type='button'\n    btn.className='leg-chip'+(active?'':' off')\n    btn.style.setProperty('--c',COLORS[s.key])\n    btn.innerHTML=`\u003ci class=\"${s.type==='line'?'line-swatch':'swatch'}\">\u003c/i>${LABELS[s.key]}`\n    btn.onclick=()=>{\n      if(state.focusMetric&&state.view==='lines'){state.focusMetric=null}\n      if(state.hiddenSeries.has(s.key))state.hiddenSeries.delete(s.key)\n      else{\n        const visibleCount=series.filter(x=>!state.hiddenSeries.has(x.key)).length\n        if(visibleCount>1)state.hiddenSeries.add(s.key)\n      }\n      render()\n    }\n    legBox.append(btn)\n  }\n\n  const visibleSeries=series.filter(s=>!state.hiddenSeries.has(s.key)&&(!state.focusMetric||state.view!=='lines'||state.focusMetric===s.key))\n  const activeBarKeys=visibleSeries.filter(s=>s.type==='bar').map(s=>s.key)\n  const showLine=visibleSeries.some(s=>s.type==='line')\n\n  if(state.view==='lines'){\n    const t=activeBarKeys.reduce((acc,k)=>acc+sumKey(cur,k),0)\n    $('#chart-sum').textContent='所选合计 '+fmt(t)+' 行'\n  }else if(state.view==='docs'){\n    const t=activeBarKeys.reduce((acc,k)=>acc+sumKey(cur,k),0)\n    $('#chart-sum').textContent='文档增改 '+fmt(t)+' 行'\n  }else{\n    $('#chart-sum').textContent='文件 '+fmt(sumKey(cur,'files'))+' · 会话 '+fmt(sumKey(cur,'sessions'))\n  }\n\n  const wrapW=Math.max(340,Math.round($('#chart-wrap').clientWidth||640))\n  const W=wrapW,H=256,padL=40,padR=14,padT=16,padB=30\n  svg.setAttribute('viewBox',`0 0 ${W} ${H}`)\n  const plotW=W-padL-padR,plotH=H-padT-padB\n  const n=cur.length||1\n  const colW=plotW/n\n  const barW=Math.max(5,Math.min(38,colW*0.56))\n\n  const barTotals=cur.map(r=>activeBarKeys.reduce((acc,k)=>acc+(r[k]||0),0))\n  const lineVals=showLine?cur.map(r=>r.sessions||0):[]\n  const rawMax=Math.max(1,...barTotals,...lineVals)\n  const niceMax=(v=>{\n    const pow=10**Math.floor(Math.log10(v))\n    const norm=v/pow\n    const steps=[1,1.2,1.5,2,2.5,3,4,5,6,8,10]\n    const step=steps.find(s=>s>=norm)||10\n    return Math.max(4,Math.ceil(step*pow))\n  })(rawMax)\n\n  // Y gridlines\n  const ticks=4\n  for(let i=0;i\u003c=ticks;i++){\n    const ratio=i/ticks\n    const y=padT+plotH*(1-ratio)\n    const val=niceMax*ratio\n    svg.append(mk('line',{x1:padL,y1:y.toFixed(1),x2:W-padR,y2:y.toFixed(1),stroke:i===0?'#cbd5e1':'#eef2f6','stroke-width':1,'stroke-dasharray':i===0?'':'3 3'}))\n    const txt=mk('text',{x:padL-8,y:(y+3.5).toFixed(1),'text-anchor':'end',fill:'#64748b','font-size':10.5,'font-family':'ui-monospace,Menlo,monospace'})\n    txt.textContent=fmtCompact(val)\n    svg.append(txt)\n  }\n\n  // Hover guide line\n  const guide=mk('line',{x1:-10,y1:padT,x2:-10,y2:padT+plotH,stroke:'#94a3b8','stroke-width':1,'stroke-dasharray':'3 3',opacity:0})\n  svg.append(guide)\n\n  // Bars & X labels (anchor spacing to the latest date so labels never crowd)\n  const minLabelGap=48\n  const labelEvery=Math.max(1,Math.ceil(minLabelGap/colW))\n  const linePts=[]\n\n  cur.forEach((row,idx)=>{\n    const cx=padL+colW*(idx+0.5)\n    const x=cx-barW/2\n    const isPinned=state.pinnedDay===row.date\n\n    if(isPinned){\n      svg.append(mk('rect',{x:(padL+colW*idx+1).toFixed(1),y:padT,width:Math.max(2,colW-2).toFixed(1),height:plotH,rx:6,fill:'#2563eb',opacity:0.08}))\n    }\n\n    let yCursor=padT+plotH\n    activeBarKeys.forEach((k,si)=>{\n      const val=row[k]||0\n      if(!val)return\n      const h=Math.max(2,(val/niceMax)*plotH)\n      yCursor-=h\n      const isTop=si===activeBarKeys.length-1||activeBarKeys.slice(si+1).every(nk=>!(row[nk]>0))\n      const seg=mk('rect',{\n        x:x.toFixed(1),y:yCursor.toFixed(1),width:barW.toFixed(1),height:Math.max(1.5,h-(si>0?1:0)).toFixed(1),\n        rx:isTop?Math.min(4,barW/2):1,fill:COLORS[k],\n        opacity:state.pinnedDay&&!isPinned?0.45:0.94\n      })\n      svg.append(seg)\n    })\n\n    if(showLine){\n      const ly=padT+plotH-((row.sessions||0)/niceMax)*plotH\n      linePts.push([cx,ly,row])\n    }\n\n    if((n-1-idx)%labelEvery===0){\n      const lx=mk('text',{\n        x:cx.toFixed(1),y:H-10,'text-anchor':'middle',\n        fill:isPinned?'#0f172a':'#64748b','font-size':10.5,'font-weight':isPinned?700:500,\n        'font-family':'ui-monospace,Menlo,monospace'\n      })\n      lx.textContent=dayShort(row.date)\n      svg.append(lx)\n    }\n\n    // Interactive column hit area\n    const hit=mk('rect',{x:(padL+colW*idx).toFixed(1),y:padT,width:colW.toFixed(1),height:plotH+padB,fill:'transparent',style:'cursor:pointer'})\n    hit.addEventListener('mouseenter',()=>{\n      guide.setAttribute('x1',cx.toFixed(1));guide.setAttribute('x2',cx.toFixed(1));guide.setAttribute('opacity','0.7')\n      showTooltip(row,cx/W)\n    })\n    hit.addEventListener('mouseleave',()=>{\n      guide.setAttribute('opacity','0');hideTooltip()\n    })\n    hit.addEventListener('click',()=>{\n      state.pinnedDay=state.pinnedDay===row.date?null:row.date\n      render()\n    })\n    svg.append(hit)\n  })\n\n  if(showLine&&linePts.length){\n    if(linePts.length>1){\n      const path=mk('path',{\n        d:'M '+linePts.map(p=>`${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' L '),\n        fill:'none',stroke:COLORS.sessions,'stroke-width':2.2,'stroke-linecap':'round','stroke-linejoin':'round','pointer-events':'none'\n      })\n      svg.append(path)\n    }\n    linePts.forEach(([cx,cy,row])=>{\n      const dot=mk('circle',{\n        cx:cx.toFixed(1),cy:cy.toFixed(1),r:state.pinnedDay===row.date?4.8:3.4,\n        fill:'#ffffff',stroke:COLORS.sessions,'stroke-width':2,'pointer-events':'none'\n      })\n      svg.append(dot)\n    })\n  }\n}\n\nfunction renderInsights(cur){\n  const added=sumKey(cur,'added'),modified=sumKey(cur,'modified'),deleted=sumKey(cur,'deleted')\n  const totalLines=added+modified+deleted\n  const docAdded=sumKey(cur,'docAdded'),docModified=sumKey(cur,'docModified')\n  const docTotal=docAdded+docModified\n  const addModTotal=added+modified\n  const activeDays=cur.filter(anyActivity).length\n\n  $('#active-ratio').textContent=`活跃 ${activeDays}/${cur.length} 天`\n  $('#comp-total').textContent=fmt(totalLines)+' 行'\n  const compBar=$('#comp-bar'),compLeg=$('#comp-legend')\n  compBar.replaceChildren();compLeg.replaceChildren()\n  const parts=[\n    {key:'added',val:added,color:COLORS.added},\n    {key:'modified',val:modified,color:COLORS.modified},\n    {key:'deleted',val:deleted,color:COLORS.deleted},\n  ]\n  for(const p of parts){\n    const w=totalLines>0?(p.val*100/totalLines):0\n    if(w>0){\n      const seg=document.createElement('span')\n      seg.style.width=Math.max(2,w).toFixed(1)+'%'\n      seg.style.background=p.color\n      compBar.append(seg)\n    }\n    const item=document.createElement('span')\n    item.style.setProperty('--c',p.color)\n    item.innerHTML=`\u003ci>\u003c/i>${LABELS[p.key]} ${pct(p.val,totalLines)}`\n    compLeg.append(item)\n  }\n\n  $('#doc-share-pct').textContent=pct(docTotal,addModTotal)\n  const docBar=$('#doc-bar'),docLeg=$('#doc-legend')\n  docBar.replaceChildren();docLeg.replaceChildren()\n  if(addModTotal>0){\n    if(docAdded>0){const s=document.createElement('span');s.style.width=Math.max(2,docAdded*100/addModTotal).toFixed(1)+'%';s.style.background=COLORS.docAdded;docBar.append(s)}\n    if(docModified>0){const s=document.createElement('span');s.style.width=Math.max(2,docModified*100/addModTotal).toFixed(1)+'%';s.style.background=COLORS.docModified;docBar.append(s)}\n  }\n  docLeg.innerHTML=\n    `\u003cspan style=\"--c:${COLORS.docAdded}\">\u003ci>\u003c/i>文档新增 ${fmt(docAdded)}\u003c/span>`+\n    `\u003cspan style=\"--c:${COLORS.docModified}\">\u003ci>\u003c/i>文档改写 ${fmt(docModified)}\u003c/span>`\n\n  // Activity heatmap\n  $('#heat-range-label').textContent=state.range===1?'今天':`近 ${state.range} 天`\n  const grid=$('#heat-grid')\n  grid.replaceChildren()\n  grid.className='heat-grid'+(cur.length\u003c=14?' compact':'')\n  const maxTot=Math.max(1,...cur.map(lineTotal))\n  for(const row of cur){\n    const t=lineTotal(row)\n    const lv=t===0?0:t\u003c=maxTot*0.25?1:t\u003c=maxTot*0.5?2:t\u003c=maxTot*0.78?3:4\n    const cell=document.createElement('button')\n    cell.type='button'\n    cell.className='heat-cell'+(lv?' lv'+lv:'')+(state.pinnedDay===row.date?' sel':'')\n    cell.title=`${row.date} ${dayWeekday(row.date)} · 变更 ${fmt(t)} 行 · 文档 ${fmt(row.docAdded+row.docModified)} 行 · ${row.files} 文件 · ${row.sessions} 会话`\n    cell.onclick=()=>{state.pinnedDay=state.pinnedDay===row.date?null:row.date;render()}\n    grid.append(cell)\n  }\n\n  const peakRow=[...cur].sort((a,b)=>lineTotal(b)-lineTotal(a))[0]\n  $('#hl-peak').textContent=peakRow&&lineTotal(peakRow)>0?`${dayShort(peakRow.date)} · ${fmt(lineTotal(peakRow))} 行`:'暂无'\n  const maxFiles=Math.max(0,...cur.map(r=>r.files))\n  const maxSessions=Math.max(0,...cur.map(r=>r.sessions))\n  $('#hl-max-fs').textContent=maxFiles||maxSessions?`${fmt(maxFiles)} 文件 / ${fmt(maxSessions)} 会话`:'暂无'\n}\n\nfunction renderTable(cur){\n  const tbody=$('#table-body'),tfoot=$('#table-foot')\n  tbody.replaceChildren();tfoot.replaceChildren()\n\n  const pinChip=$('#pin-chip')\n  if(state.pinnedDay){\n    pinChip.hidden=false\n    pinChip.textContent=`已定位 ${state.pinnedDay} ×`\n  }else pinChip.hidden=true\n\n  $('#active-only').classList.toggle('on',state.activeOnly)\n\n  const maxByCol=Object.fromEntries(NUM_KEYS.map(k=>[k,Math.max(1,...cur.map(r=>r[k]||0))]))\n  const peakRow=[...cur].sort((a,b)=>lineTotal(b)-lineTotal(a))[0]\n  const peakDate=peakRow&&lineTotal(peakRow)>0?peakRow.date:null\n  const today=todayKey()\n\n  let rows=state.activeOnly?cur.filter(anyActivity):[...cur]\n  rows.sort((a,b)=>{\n    const k=state.sortKey\n    const cmp=k==='date'?a.date.localeCompare(b.date):(a[k]-b[k])||(a.date.localeCompare(b.date))\n    return state.sortDir==='asc'?cmp:-cmp\n  })\n\n  // Update header sort indicators\n  $$('#table-cols th').forEach(th=>{\n    const isMe=th.dataset.sort===state.sortKey\n    th.classList.toggle('sorted',isMe)\n    th.querySelector('.sort-mark').textContent=isMe?(state.sortDir==='asc'?'▲':'▼'):'↕'\n  })\n\n  if(!rows.length){\n    const tr=document.createElement('tr')\n    const td=document.createElement('td')\n    td.colSpan=8;td.style.textAlign='center';td.style.color='var(--muted)';td.style.padding='22px'\n    td.textContent='当前筛选条件下无活跃日期'\n    tr.append(td);tbody.append(tr)\n  }else{\n    for(const row of rows){\n      const tr=document.createElement('tr')\n      const idle=!anyActivity(row)\n      if(idle)tr.classList.add('idle')\n      if(state.pinnedDay===row.date)tr.classList.add('selected')\n      tr.onclick=()=>{state.pinnedDay=state.pinnedDay===row.date?null:row.date;render()}\n\n      const dateTd=document.createElement('td')\n      dateTd.innerHTML=\n        `\u003cspan class=\"date-cell\">\u003cspan>${row.date}\u003c/span>\u003cspan class=\"wk\">${dayWeekday(row.date)}\u003c/span>`+\n        (row.date===today?'\u003cspan class=\"today-badge\">今天\u003c/span>':'')+\n        (row.date===peakDate?'\u003ci class=\"peak-dot\" title=\"周期峰值日\">\u003c/i>':'')+\n        `\u003c/span>`\n      tr.append(dateTd)\n\n      for(const k of NUM_KEYS){\n        const val=row[k]||0\n        const td=document.createElement('td')\n        if(val===0){\n          td.innerHTML='\u003cspan class=\"num-cell zero\">0\u003c/span>'\n        }else{\n          const w=Math.max(8,Math.round(val*100/maxByCol[k]))\n          td.innerHTML=`\u003cspan class=\"num-cell\" style=\"--c:${COLORS[k]}\">\u003cspan>${fmt(val)}\u003c/span>\u003cspan class=\"num-bar\">\u003ci style=\"width:${w}%\">\u003c/i>\u003c/span>\u003c/span>`\n        }\n        tr.append(td)\n      }\n      tbody.append(tr)\n    }\n  }\n\n  // Totals & Daily Average footer\n  const totalTr=document.createElement('tr')\n  totalTr.innerHTML=`\u003ctd>合计（${rows.length} 天）\u003c/td>`+NUM_KEYS.map(k=>`\u003ctd>${fmt(sumKey(rows,k))}\u003c/td>`).join('')\n  tfoot.append(totalTr)\n\n  if(rows.length>1){\n    const avgTr=document.createElement('tr')\n    avgTr.className='avg-row'\n    avgTr.innerHTML=`\u003ctd>日均\u003c/td>`+NUM_KEYS.map(k=>{\n      const v=sumKey(rows,k)/rows.length\n      return `\u003ctd>${v>=10?fmt(v):v.toFixed(1).replace(/\\.0$/,'')}\u003c/td>`\n    }).join('')\n    tfoot.append(avgTr)\n  }\n}\n\nfunction render(){\n  if(!state.latest)return\n  const {count=0,reported=0}=state.latest\n  const entries=getAllEntries()\n  const {cur,prev}=getWindow(entries)\n\n  if(state.pinnedDay&&!cur.some(r=>r.date===state.pinnedDay))state.pinnedDay=null\n\n  $$('#range-seg button').forEach(b=>b.classList.toggle('on',Number(b.dataset.range)===state.range))\n  $$('#view-seg button').forEach(b=>b.classList.toggle('on',b.dataset.view===state.view))\n\n  renderKpis(cur,prev)\n\n  const hasData=reported>0&&cur.some(anyActivity)\n  const empty=$('#empty-state'),stage=$('#stage-grid'),table=$('#table-panel')\n  if(!hasData){\n    empty.hidden=false;stage.hidden=true;table.hidden=true\n    const act=$('#empty-action')\n    if(!reported){\n      $('#empty-msg').textContent='暂未采集到未归档会话的文件编辑记录。'\n      act.textContent='了解统计口径'\n      act.onclick=()=>$('#info-btn').click()\n    }else if(state.range\u003c30){\n      $('#empty-msg').textContent=`最近 ${state.range} 天内暂无文件编辑记录。`\n      act.textContent='查看近 30 天'\n      act.onclick=()=>{state.range=30;render()}\n    }else{\n      $('#empty-msg').textContent='近 30 天内暂无文件编辑记录。'\n      act.textContent='切回近 7 天'\n      act.onclick=()=>{state.range=7;render()}\n    }\n  }else{\n    empty.hidden=true;stage.hidden=false;table.hidden=false\n    renderChart(cur)\n    renderInsights(cur)\n    renderTable(cur)\n  }\n\n  $('#demo-tag').hidden=!state.isDemo\n  const skipped=sumKey(cur,'skipped')\n  $('#info').textContent=reported\n    ?`已汇总 ${reported} / ${count} 个会话`+(skipped?` · ${skipped} 项差异未计入`:'')\n    :'暂无可用会话摘要'\n  $('#status').textContent=state.updatedAt\n    ?'更新于 '+new Date(state.updatedAt).toLocaleTimeString('zh-CN',{hour12:false})\n    :'按全部会话更新'\n}\n\nfunction buildDelimited(sep){\n  const entries=getWindow(getAllEntries()).cur\n  const rows=state.activeOnly?entries.filter(anyActivity):entries\n  const header=['日期','新增','改写','删除','文档新增','文档改写','文件数','会话数']\n  const lines=[header.join(sep)]\n  for(const r of [...rows].reverse()){\n    lines.push([r.date,r.added,r.modified,r.deleted,r.docAdded,r.docModified,r.files,r.sessions].join(sep))\n  }\n  return lines.join('\\n')\n}\n\n// Event bindings\n$('#range-seg').addEventListener('click',e=>{\n  const btn=e.target.closest('button[data-range]')\n  if(!btn)return\n  state.range=Number(btn.dataset.range)\n  render()\n})\n\n$('#view-seg').addEventListener('click',e=>{\n  const btn=e.target.closest('button[data-view]')\n  if(!btn)return\n  state.view=btn.dataset.view\n  state.focusMetric=null\n  state.hiddenSeries.clear()\n  render()\n})\n\n$$('.kpi-card').forEach(card=>{\n  card.addEventListener('click',()=>{\n    const m=card.dataset.metric\n    state.view='lines'\n    state.hiddenSeries.clear()\n    state.focusMetric=state.focusMetric===m?null:m\n    render()\n  })\n})\n\n$$('.mini-kpi').forEach(tile=>{\n  tile.addEventListener('click',()=>{\n    state.view=tile.dataset.jump\n    state.focusMetric=null\n    state.hiddenSeries.clear()\n    render()\n  })\n})\n\n$('#table-cols').addEventListener('click',e=>{\n  const th=e.target.closest('th[data-sort]')\n  if(!th)return\n  const k=th.dataset.sort\n  if(state.sortKey===k)state.sortDir=state.sortDir==='desc'?'asc':'desc'\n  else{state.sortKey=k;state.sortDir='desc'}\n  render()\n})\n\n$('#active-only').addEventListener('click',()=>{state.activeOnly=!state.activeOnly;render()})\n$('#pin-chip').addEventListener('click',()=>{state.pinnedDay=null;render()})\n\nconst infoBtn=$('#info-btn'),infoPop=$('#info-pop')\ninfoBtn.addEventListener('click',e=>{\n  e.stopPropagation()\n  const open=infoPop.hidden\n  infoPop.hidden=!open\n  infoBtn.setAttribute('aria-expanded',String(open))\n})\ndocument.addEventListener('click',e=>{\n  if(!infoPop.hidden&&!infoPop.contains(e.target)&&e.target!==infoBtn){\n    infoPop.hidden=true;infoBtn.setAttribute('aria-expanded','false')\n  }\n})\n\n$('#copy-table').addEventListener('click',async ()=>{\n  const btn=$('#copy-table')\n  const tsv=buildDelimited('\\t')\n  try{\n    if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(tsv)\n    else throw Error('no-clipboard')\n    btn.textContent='已复制'\n  }catch{\n    const ta=document.createElement('textarea')\n    ta.value=tsv;ta.style.position='fixed';ta.style.opacity='0'\n    document.body.append(ta);ta.select();document.execCommand('copy');ta.remove()\n    btn.textContent='已复制'\n  }\n  setTimeout(()=>{btn.textContent='复制表格'},1600)\n})\n\n$('#export-csv').addEventListener('click',()=>{\n  const csv='\\uFEFF'+buildDelimited(',')\n  const blob=new Blob([csv],{type:'text/csv;charset=utf-8'})\n  const a=document.createElement('a')\n  a.href=URL.createObjectURL(blob)\n  a.download=`工作统计-近${state.range}天-${todayKey()}.csv`\n  a.click()\n  setTimeout(()=>URL.revokeObjectURL(a.href),1000)\n})\n\n// Standalone local preview fallback (only when opened directly outside DSH LivePage)\nfunction buildDemoPayload(){\n  const days={},now=new Date()\n  const pattern=[\n    [286,74,38,92,28,11,4],[194,52,21,64,19,8,3],[418,112,63,148,42,15,6],\n    [126,34,15,44,12,6,2],[0,0,0,0,0,0,0],[352,88,47,120,31,13,5],[245,61,29,76,22,9,4]\n  ]\n  for(let i=29;i>=0;i--){\n    const d=new Date(now);d.setDate(d.getDate()-i)\n    const k=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')\n    const base=pattern[(29-i)%pattern.length]\n    const wave=0.72+((i*37)%10)*0.07\n    const idle=base[0]===0&&i>2\n    days[k]=idle\n      ?{added:0,modified:0,deleted:0,docAdded:0,docModified:0,files:0,sessions:0,skipped:0}\n      :{\n        added:Math.round(base[0]*wave),\n        modified:Math.round(base[1]*wave),\n        deleted:Math.round(base[2]*wave),\n        docAdded:Math.round(base[3]*wave),\n        docModified:Math.round(base[4]*wave),\n        files:Math.max(1,Math.round(base[5]*wave)),\n        sessions:Math.max(1,Math.round(base[6]*Math.min(1.15,wave))),\n        skipped:0,\n      }\n  }\n  return {count:18,reported:18,days}\n}\n\nlet resizeTimer=null\nwindow.addEventListener('resize',()=>{\n  clearTimeout(resizeTimer)\n  resizeTimer=setTimeout(()=>{if(state.latest)render()},80)\n})\n\nif(window.LivePage&&typeof window.LivePage.subscribe==='function'){\n  window.LivePage.subscribe((data,at)=>{\n    state.isDemo=false\n    state.latest=data\n    state.updatedAt=at||Date.now()\n    render()\n  })\n}else{\n  state.isDemo=true\n  state.latest=buildDemoPayload()\n  state.updatedAt=Date.now()\n  render()\n}\n\u003c/script>\n\u003c/body>\n\u003c/html>\n"
const fileLimits={
  "htmlBytes": 10485760,
  "viewBytes": 12582912,
  "rasterUrlBytes": 8388608,
  "renderedBytes": 14680064
}

const sampleCover="\u003csvg xmlns=\"http://www.w3.org/2000/svg\" width=\"100%\" height=\"100vh\" viewBox=\"0 0 700 390\" preserveAspectRatio=\"xMidYMid slice\">\n\u003cdefs>\n\u003clinearGradient id=\"bg\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\">\n\u003cstop offset=\"0%\" stop-color=\"#0f172a\"/>\n\u003cstop offset=\"100%\" stop-color=\"#1b2a4a\"/>\n\u003c/linearGradient>\n\u003cfilter id=\"cardSh\" x=\"-15%\" y=\"-15%\" width=\"140%\" height=\"140%\">\n\u003cfeDropShadow dx=\"0\" dy=\"14\" stdDeviation=\"14\" flood-color=\"#060b16\" flood-opacity=\"0.38\"/>\n\u003c/filter>\n\u003c/defs>\n\u003crect width=\"700\" height=\"390\" fill=\"url(#bg)\"/>\n\u003cg opacity=\".09\" stroke=\"#94a3b8\" stroke-width=\"1\">\n\u003cpath d=\"M0 90h700M0 180h700M0 270h700M140 0v390M280 0v390M420 0v390M560 0v390\"/>\n\u003c/g>\n\u003cg transform=\"translate(46,112)\" font-family=\"-apple-system,'PingFang SC','Microsoft YaHei',system-ui,sans-serif\">\n\u003crect x=\"0\" y=\"-34\" width=\"136\" height=\"24\" rx=\"12\" fill=\"rgba(14,159,118,.2)\" stroke=\"rgba(14,159,118,.45)\"/>\n\u003ccircle cx=\"15\" cy=\"-22\" r=\"4\" fill=\"#18c493\"/>\n\u003ctext x=\"27\" y=\"-17.5\" font-size=\"12\" font-weight=\"600\" fill=\"#8df0d2\">DSH · 工作记录\u003c/text>\n\u003ctext y=\"38\" font-size=\"46\" font-weight=\"700\" letter-spacing=\"-1\" fill=\"#ffffff\">工作统计\u003c/text>\n\u003ctext y=\"84\" font-size=\"18.5\" fill=\"#b8c9e6\">全部未归档会话的文件编辑统计\u003c/text>\n\u003cg transform=\"translate(0,118)\" font-size=\"12\" font-weight=\"600\">\n\u003crect width=\"84\" height=\"27\" rx=\"13.5\" fill=\"rgba(14,159,118,.22)\"/>\n\u003ctext x=\"42\" y=\"18\" text-anchor=\"middle\" fill=\"#6ee7c8\">增 / 改 / 删\u003c/text>\n\u003crect x=\"92\" width=\"76\" height=\"27\" rx=\"13.5\" fill=\"rgba(8,145,178,.24)\"/>\n\u003ctext x=\"130\" y=\"18\" text-anchor=\"middle\" fill=\"#7dd3fc\">文档产出\u003c/text>\n\u003crect x=\"176\" width=\"82\" height=\"27\" rx=\"13.5\" fill=\"rgba(217,119,6,.24)\"/>\n\u003ctext x=\"217\" y=\"18\" text-anchor=\"middle\" fill=\"#fcd34d\">工作汇报\u003c/text>\n\u003c/g>\n\u003c/g>\n\u003cg transform=\"translate(382,46)\" filter=\"url(#cardSh)\">\n\u003crect width=\"276\" height=\"296\" rx=\"16\" fill=\"#ffffff\"/>\n\u003crect x=\"16\" y=\"16\" width=\"76\" height=\"46\" rx=\"9\" fill=\"#f8fafc\" stroke=\"#e2e8f0\"/>\n\u003ccircle cx=\"27\" cy=\"30\" r=\"3.5\" fill=\"#0e9f76\"/>\n\u003crect x=\"35\" y=\"27\" width=\"32\" height=\"6\" rx=\"3\" fill=\"#94a3b8\" opacity=\".6\"/>\n\u003crect x=\"24\" y=\"42\" width=\"44\" height=\"10\" rx=\"4\" fill=\"#0f172a\"/>\n\u003crect x=\"100\" y=\"16\" width=\"76\" height=\"46\" rx=\"9\" fill=\"#f8fafc\" stroke=\"#e2e8f0\"/>\n\u003ccircle cx=\"111\" cy=\"30\" r=\"3.5\" fill=\"#2563eb\"/>\n\u003crect x=\"119\" y=\"27\" width=\"32\" height=\"6\" rx=\"3\" fill=\"#94a3b8\" opacity=\".6\"/>\n\u003crect x=\"108\" y=\"42\" width=\"38\" height=\"10\" rx=\"4\" fill=\"#0f172a\"/>\n\u003crect x=\"184\" y=\"16\" width=\"76\" height=\"46\" rx=\"9\" fill=\"#f8fafc\" stroke=\"#e2e8f0\"/>\n\u003ccircle cx=\"195\" cy=\"30\" r=\"3.5\" fill=\"#e05246\"/>\n\u003crect x=\"203\" y=\"27\" width=\"32\" height=\"6\" rx=\"3\" fill=\"#94a3b8\" opacity=\".6\"/>\n\u003crect x=\"192\" y=\"42\" width=\"32\" height=\"10\" rx=\"4\" fill=\"#0f172a\"/>\n\u003c!-- Secondary doc/file/session pill strip -->\n\u003crect x=\"16\" y=\"72\" width=\"244\" height=\"26\" rx=\"7\" fill=\"#f1f5f9\"/>\n\u003ccircle cx=\"30\" cy=\"85\" r=\"3\" fill=\"#0891b2\"/>\u003crect x=\"38\" y=\"82\" width=\"36\" height=\"6\" rx=\"3\" fill=\"#64748b\"/>\n\u003ccircle cx=\"94\" cy=\"85\" r=\"3\" fill=\"#7c3aed\"/>\u003crect x=\"102\" y=\"82\" width=\"36\" height=\"6\" rx=\"3\" fill=\"#64748b\"/>\n\u003ccircle cx=\"158\" cy=\"85\" r=\"3\" fill=\"#d97706\"/>\u003crect x=\"166\" y=\"82\" width=\"28\" height=\"6\" rx=\"3\" fill=\"#64748b\"/>\n\u003ccircle cx=\"212\" cy=\"85\" r=\"3\" fill=\"#334155\"/>\u003crect x=\"220\" y=\"82\" width=\"28\" height=\"6\" rx=\"3\" fill=\"#64748b\"/>\n\u003c!-- Stacked bar chart -->\n\u003cg stroke=\"#eef2f6\" stroke-width=\"1\">\n\u003cline x1=\"20\" y1=\"124\" x2=\"256\" y2=\"124\"/>\n\u003cline x1=\"20\" y1=\"156\" x2=\"256\" y2=\"156\"/>\n\u003cline x1=\"20\" y1=\"188\" x2=\"256\" y2=\"188\"/>\n\u003cline x1=\"20\" y1=\"220\" x2=\"256\" y2=\"220\" stroke=\"#cbd5e1\"/>\n\u003c/g>\n\u003cg>\n\u003crect x=\"28\" y=\"176\" width=\"22\" height=\"44\" rx=\"3\" fill=\"#0e9f76\"/>\n\u003crect x=\"28\" y=\"160\" width=\"22\" height=\"14\" rx=\"2\" fill=\"#2563eb\"/>\n\u003crect x=\"28\" y=\"150\" width=\"22\" height=\"8\" rx=\"3\" fill=\"#e05246\"/>\n\u003crect x=\"64\" y=\"162\" width=\"22\" height=\"58\" rx=\"3\" fill=\"#0e9f76\"/>\n\u003crect x=\"64\" y=\"144\" width=\"22\" height=\"16\" rx=\"2\" fill=\"#2563eb\"/>\n\u003crect x=\"64\" y=\"136\" width=\"22\" height=\"6\" rx=\"3\" fill=\"#e05246\"/>\n\u003crect x=\"100\" y=\"188\" width=\"22\" height=\"32\" rx=\"3\" fill=\"#0e9f76\"/>\n\u003crect x=\"100\" y=\"175\" width=\"22\" height=\"11\" rx=\"2\" fill=\"#2563eb\"/>\n\u003crect x=\"136\" y=\"144\" width=\"22\" height=\"76\" rx=\"3\" fill=\"#0e9f76\"/>\n\u003crect x=\"136\" y=\"124\" width=\"22\" height=\"18\" rx=\"2\" fill=\"#2563eb\"/>\n\u003crect x=\"136\" y=\"114\" width=\"22\" height=\"8\" rx=\"3\" fill=\"#e05246\"/>\n\u003crect x=\"172\" y=\"166\" width=\"22\" height=\"54\" rx=\"3\" fill=\"#0e9f76\"/>\n\u003crect x=\"172\" y=\"150\" width=\"22\" height=\"14\" rx=\"2\" fill=\"#2563eb\"/>\n\u003crect x=\"172\" y=\"140\" width=\"22\" height=\"8\" rx=\"3\" fill=\"#e05246\"/>\n\u003crect x=\"208\" y=\"152\" width=\"22\" height=\"68\" rx=\"3\" fill=\"#0e9f76\"/>\n\u003crect x=\"208\" y=\"132\" width=\"22\" height=\"18\" rx=\"2\" fill=\"#2563eb\"/>\n\u003crect x=\"208\" y=\"124\" width=\"22\" height=\"6\" rx=\"3\" fill=\"#e05246\"/>\n\u003c/g>\n\u003c!-- Mini table preview rows -->\n\u003cg fill=\"#e2e8f0\">\n\u003crect x=\"20\" y=\"238\" width=\"236\" height=\"10\" rx=\"3\" fill=\"#f1f5f9\"/>\n\u003crect x=\"20\" y=\"256\" width=\"54\" height=\"7\" rx=\"3\" fill=\"#94a3b8\"/>\n\u003crect x=\"92\" y=\"256\" width=\"32\" height=\"7\" rx=\"3\" fill=\"#0e9f76\" opacity=\".65\"/>\n\u003crect x=\"136\" y=\"256\" width=\"26\" height=\"7\" rx=\"3\" fill=\"#2563eb\" opacity=\".65\"/>\n\u003crect x=\"174\" y=\"256\" width=\"30\" height=\"7\" rx=\"3\" fill=\"#0891b2\" opacity=\".65\"/>\n\u003crect x=\"216\" y=\"256\" width=\"36\" height=\"7\" rx=\"3\" fill=\"#d97706\" opacity=\".65\"/>\n\u003crect x=\"20\" y=\"272\" width=\"54\" height=\"7\" rx=\"3\" fill=\"#cbd5e1\"/>\n\u003crect x=\"92\" y=\"272\" width=\"44\" height=\"7\" rx=\"3\" fill=\"#0e9f76\" opacity=\".45\"/>\n\u003crect x=\"148\" y=\"272\" width=\"20\" height=\"7\" rx=\"3\" fill=\"#7c3aed\" opacity=\".55\"/>\n\u003crect x=\"180\" y=\"272\" width=\"24\" height=\"7\" rx=\"3\" fill=\"#d97706\" opacity=\".45\"/>\n\u003crect x=\"216\" y=\"272\" width=\"30\" height=\"7\" rx=\"3\" fill=\"#334155\" opacity=\".45\"/>\n\u003c/g>\n\u003c/g>\n\u003c/svg>\n"
const guideHTML="\u003c!doctype html>\n\u003chtml lang=\"zh-CN\">\n  \u003cmeta charset=\"utf-8\" />\u003cmeta name=\"viewport\" content=\"width=device-width,initial-scale=1\" />\n  \u003ctitle>活页灵感中心\u003c/title>\n  \u003cstyle>\n    * {\n      box-sizing: border-box;\n    }\n    body {\n      margin: 0;\n      color: #172b39;\n      background: #f7f9fb;\n      font:\n        14px/1.65 'PingFang SC',\n        'Microsoft Yahei',\n        sans-serif;\n      --c: #067b68;\n      --p: #e3f6ef;\n      --line: #dde6eb;\n    }\n    button,\n    input,\n    textarea,\n    select {\n      font: inherit;\n      color: inherit;\n      border: 1px solid var(--line);\n      background: white;\n      padding: 8px 14px;\n      border-radius: 9px;\n    }\n    button,\n    select {\n      cursor: pointer;\n    }\n    button:hover {\n      border-color: var(--c);\n      color: var(--c);\n    }\n    button:disabled {\n      opacity: 0.45;\n      cursor: default;\n    }\n    .main,\n    .main:hover {\n      background: var(--c);\n      color: white;\n      border-color: var(--c);\n      font-weight: 600;\n    }\n    .main:hover {\n      filter: brightness(1.09);\n    }\n    h1,\n    h2,\n    h3,\n    p {\n      margin: 0;\n    }\n    header {\n      background: white;\n      border-bottom: 1px solid var(--line);\n    }\n    nav,\n    main {\n      width: min(1180px, 94%);\n      margin: auto;\n    }\n    nav,\n    .row {\n      display: flex;\n      align-items: center;\n      gap: 12px;\n      flex-wrap: wrap;\n    }\n    nav {\n      min-height: 70px;\n      padding: 12px 0;\n    }\n    nav b {\n      font-size: 20px;\n    }\n    .right {\n      margin-left: auto;\n    }\n    .plain {\n      border: 0;\n      background: transparent;\n      color: #516578;\n      padding: 6px;\n    }\n    .hero {\n      margin: 28px 0 21px;\n    }\n    h1 {\n      font-size: 29px;\n      letter-spacing: -1px;\n    }\n    small,\n    .sub {\n      color: #647789;\n      font-size: 13px;\n    }\n    .menu {\n      display: grid;\n      grid-template-columns: repeat(6, 1fr);\n      gap: 10px;\n      margin-bottom: 18px;\n    }\n    .menu button {\n      padding: 16px 4px 14px;\n      line-height: 1.45;\n      font-weight: 600;\n      border-radius: 14px;\n    }\n    .menu svg {\n      display: block;\n      margin: 0 auto 9px;\n      width: 58px;\n      height: 44px;\n    }\n    .menu button.active,\n    .menu button:hover {\n      border-color: var(--a);\n      background: var(--b);\n      color: var(--a);\n    }\n    .menu .active {\n      box-shadow: inset 0 0 0 1px var(--a);\n    }\n    .work {\n      display: grid;\n      grid-template-columns: 300px 1fr;\n      border: 1px solid var(--line);\n      border-radius: 19px;\n      overflow: hidden;\n      background: white;\n      min-height: 485px;\n    }\n    .side {\n      padding: 30px 25px;\n      display: flex;\n      flex-direction: column;\n      gap: 19px;\n    }\n    .side h2 {\n      font-size: 24px;\n      letter-spacing: -0.6px;\n    }\n    .side p {\n      color: #627385;\n      margin-top: 7px;\n    }\n    .side label {\n      display: block;\n      margin: 12px 0 5px;\n      font-size: 13px;\n      font-weight: 600;\n    }\n    .side select,\n    .side input,\n    .side textarea,\n    .wide {\n      width: 100%;\n    }\n    .side input[type='range'] {\n      padding: 0;\n      accent-color: var(--c);\n    }\n    .actions {\n      margin-top: auto;\n      display: grid;\n      gap: 9px;\n    }\n    .actions .main {\n      padding: 11px;\n    }\n    .studio {\n      background-color: var(--p);\n      background-image: radial-gradient(#20385418 0.9px, transparent 1px);\n      background-size: 14px 14px;\n      padding: 17px 26px 27px;\n      min-width: 0;\n      display: flex;\n      flex-direction: column;\n    }\n    .tools {\n      margin: 0 0 13px;\n    }\n    .tools b {\n      color: var(--c);\n      font-size: 13px;\n    }\n    .tools button {\n      font-size: 13px;\n    }\n    .view {\n      flex: 1;\n      display: flex;\n      flex-direction: column;\n      justify-content: center;\n      min-width: 0;\n    }\n    .screen {\n      background: white;\n      border-radius: 15px;\n      padding: 23px 26px;\n      box-shadow: 0 10px 26px #192e4711;\n      overflow: hidden;\n    }\n    .screen h3 {\n      font-size: 18px;\n    }\n    .metric {\n      display: grid;\n      grid-template-columns: repeat(3, 1fr);\n      margin: 22px 0;\n      border-bottom: 1px solid var(--line);\n      padding-bottom: 18px;\n    }\n    .metric div + div {\n      border-left: 1px solid var(--line);\n      padding-left: 20px;\n    }\n    .metric b {\n      display: block;\n      font: 600 28px/1.4 Arial;\n      color: var(--c);\n      overflow-wrap: anywhere;\n    }\n    .chart {\n      display: grid;\n      gap: 13px;\n    }\n    .bar {\n      display: grid;\n      grid-template-columns: 68px 1fr 50px;\n      gap: 9px;\n      align-items: center;\n      padding: 1px;\n      border: 0;\n      text-align: left;\n      font-size: 13px;\n    }\n    .bar span {\n      overflow: hidden;\n      white-space: nowrap;\n      text-overflow: ellipsis;\n    }\n    .rail {\n      background: #edf2f5;\n      height: 16px;\n      border-radius: 4px;\n      position: relative;\n    }\n    .rail i {\n      background: var(--c);\n      display: block;\n      height: 100%;\n      border-radius: 4px;\n    }\n    .rail em {\n      position: absolute;\n      top: -3px;\n      bottom: -3px;\n      border-left: 2px solid #ee9544;\n    }\n    .legend {\n      margin: 0 0 15px;\n    }\n    .legend small {\n      font-size: 12px;\n    }\n    .accent {\n      color: var(--c);\n    }\n    .foot {\n      padding: 18px 0 28px;\n    }\n    dialog {\n      width: min(540px, 94%);\n      padding: 24px;\n      border: 0;\n      border-radius: 18px;\n      color: inherit;\n    }\n    dialog::backdrop {\n      background: #0a203975;\n      backdrop-filter: blur(3px);\n    }\n    textarea {\n      display: block;\n      resize: vertical;\n      width: 100%;\n      margin: 10px 0;\n    }\n    dialog p {\n      margin: 12px 0;\n    }\n    .view:fullscreen {\n      background: var(--p);\n      padding: 5vw;\n      overflow: auto;\n    }\n    .view:fullscreen .screen {\n      width: min(1200px, 100%);\n      margin: auto;\n    }\n    .slide {\n      padding: 32px;\n      min-height: 355px;\n      display: grid;\n      grid-template-columns: 1.2fr 1fr;\n      align-items: center;\n      background: #122649;\n      color: white;\n      gap: 20px;\n    }\n    .slide h2 {\n      font-size: clamp(24px, 3vw, 44px);\n      line-height: 1.23;\n      margin: 15px 0;\n    }\n    .slide p {\n      opacity: 0.82;\n    }\n    .slide small {\n      color: inherit;\n    }\n    .slide.light {\n      background: white;\n      color: #152a4b;\n    }\n    .slide.green {\n      background: #104c46;\n    }\n    .slide svg {\n      width: 100%;\n    }\n    .slidebar {\n      margin-top: 13px;\n    }\n    .diagram {\n      position: relative;\n      max-width: 740px;\n      width: 100%;\n      margin: auto;\n      aspect-ratio: 2;\n    }\n    .diagram svg {\n      width: 100%;\n      height: 100%;\n      position: absolute;\n    }\n    .node {\n      position: absolute;\n      transform: translate(-50%, -50%);\n      font-size: 13px;\n      padding: 7px 13px;\n      white-space: nowrap;\n      box-shadow: 0 3px 6px #1e34530d;\n    }\n    .note {\n      padding: 13px 15px;\n      border-radius: 10px;\n      background: var(--p);\n      margin-top: 16px;\n      overflow-wrap: anywhere;\n    }\n    .night {\n      background: #101f37;\n      color: white;\n    }\n    .night .node {\n      border-radius: 40px;\n      background: #203954;\n      border-color: #456583;\n    }\n    .night .main {\n      background: #7dd8d0;\n      color: #102537;\n    }\n    .night .node:hover {\n      color: #acefe9;\n    }\n    .night .note {\n      background: #203550;\n    }\n    .night small {\n      color: #b1c9e0;\n    }\n    .token {\n      border: 0;\n      background: var(--p);\n      color: var(--c);\n      padding: 5px 10px;\n    }\n    .token.main {\n      background: var(--c);\n      color: white;\n    }\n    .rangeval {\n      float: right;\n      color: var(--c);\n    }\n    .screen details {\n      margin-top: 15px;\n    }\n    .screen summary {\n      cursor: pointer;\n    }\n    .side textarea {\n      font-size: 13px;\n    }\n    .view .sub {\n      margin-top: 12px;\n    }\n    iframe {\n      width: 100%;\n      border: 0;\n      height: calc(100dvh - 76px);\n    }\n    [hidden] {\n      display: none !important;\n    }\n    @media (max-width: 980px) {\n      .menu {\n        grid-template-columns: repeat(3, 1fr);\n      }\n      .menu button {\n        padding: 10px 3px;\n      }\n      .menu svg {\n        height: 32px;\n        margin-bottom: 5px;\n      }\n      .work {\n        grid-template-columns: 250px 1fr;\n      }\n      .studio {\n        padding: 12px;\n      }\n      .screen {\n        padding: 18px;\n      }\n      .side {\n        padding: 20px;\n      }\n      .metric b {\n        font-size: 21px;\n      }\n      .node {\n        padding: 4px 7px;\n        font-size: 11px;\n      }\n      .diagram {\n        aspect-ratio: 1.65;\n      }\n    }\n    @media (max-width: 760px) {\n      .work {\n        display: flex;\n        flex-direction: column;\n      }\n      .side {\n        gap: 10px;\n      }\n      .side p {\n        margin: 0;\n      }\n      .actions {\n        display: flex;\n      }\n      .actions button {\n        flex: 1;\n      }\n      .hero {\n        margin: 14px 0;\n      }\n      h1 {\n        font-size: 24px;\n      }\n      .menu {\n        gap: 6px;\n      }\n      .menu button {\n        font-size: 12px;\n      }\n      .studio {\n        padding: 10px;\n      }\n      .tools {\n        gap: 6px;\n        margin-bottom: 6px;\n      }\n      .screen {\n        padding: 14px;\n      }\n      .metric div + div {\n        padding-left: 7px;\n      }\n      .metric small {\n        font-size: 11px;\n      }\n      .metric b {\n        font-size: 18px;\n      }\n      .slide {\n        grid-template-columns: 1fr;\n      }\n      .slide svg {\n        max-height: 155px;\n      }\n      .diagram {\n        aspect-ratio: 1.2;\n      }\n      .node {\n        font-size: 10px;\n        padding: 4px;\n      }\n      .hero small,\n      nav small {\n        display: none;\n      }\n      .side h2 {\n        font-size: 21px;\n      }\n      .bar {\n        grid-template-columns: 54px 1fr 43px;\n      }\n      .row {\n        gap: 7px;\n      }\n      .metric {\n        margin: 12px 0;\n      }\n      .view:fullscreen {\n        padding: 8px;\n      }\n      .view:fullscreen .slide {\n        grid-template-columns: 1fr;\n      }\n      .side label {\n        margin: 6px 0 0;\n      }\n    }\n    .menu {\n      grid-template-columns: repeat(4, 1fr);\n    }\n    .hero {\n      margin: 18px 0 14px;\n    }\n    .menu button {\n      display: flex;\n      align-items: center;\n      justify-content: center;\n      padding: 14px 5px;\n      gap: 12px;\n      font-size: 15px;\n    }\n    .menu svg {\n      margin: 0;\n      width: 48px;\n      height: 40px;\n    }\n    .work {\n      grid-template-columns: 285px 1fr;\n    }\n    .side {\n      padding: 23px;\n      gap: 14px;\n    }\n    .side label:first-child {\n      margin-top: 0;\n    }\n    .studio {\n      padding: 15px 20px 20px;\n    }\n    .tools {\n      margin-bottom: 10px;\n    }\n    .view {\n      container-type: inline-size;\n    }\n    .view:fullscreen {\n      container-type: normal;\n    }\n    body:has(.mapbox) {\n      --c: #644ac7 !important;\n      --p: #efedfb !important;\n    }\n    .mapbox,\n    .compare {\n      padding: 0;\n      display: flex;\n      flex-direction: column;\n      flex: 1;\n      justify-content: center;\n      box-shadow: 0 5px 18px #2d30500c;\n    }\n    .maphead {\n      padding: 17px 22px;\n      border-bottom: 1px solid #e7ebf1;\n    }\n    .maphead h3 {\n      font-size: 17px;\n    }\n    .maphead small {\n      display: flex;\n      align-items: center;\n      gap: 7px;\n    }\n    .maphead small:before {\n      content: '';\n      height: 3px;\n      width: 22px;\n      background: var(--c);\n      border-radius: 3px;\n    }\n    .network {\n      flex: 1;\n      min-height: 320px;\n      position: relative;\n      background:\n        radial-gradient(#dce1ef 0.8px, transparent 1px) 0 0/16px 16px,\n        #fafbff;\n    }\n    .network > svg {\n      position: absolute;\n      width: 100%;\n      height: 100%;\n    }\n    .flow {\n      stroke-dasharray: 5 9;\n      animation: move 1s linear infinite;\n    }\n    @keyframes move {\n      to {\n        stroke-dashoffset: -28;\n      }\n    }\n    .svc {\n      position: absolute;\n      transform: translate(-50%, -50%);\n      width: 13.5%;\n      padding: 10px 0 8px;\n      font-size: 13px;\n      line-height: 1.5;\n      background: #fff;\n      border: 1px solid #d8dfed;\n      box-shadow: 0 3px 5px #344f7810;\n      font-weight: 600;\n      border-radius: 13px;\n      color: #526880;\n    }\n    .svc svg {\n      display: block;\n      margin: 0 auto 5px;\n      width: 26px;\n      height: 26px;\n      color: var(--ic);\n    }\n    .svc.part {\n      border-color: #ae9ce8;\n      color: #423579;\n    }\n    .svc.focus,\n    .svc.focus:hover {\n      background: #6549cb;\n      border-color: #6146c2;\n      color: white;\n      box-shadow:\n        0 0 0 5px #e3ddfb,\n        0 6px 12px #533fa633;\n    }\n    .svc.focus svg {\n      color: white;\n    }\n    .svc:hover {\n      border-color: var(--c);\n    }\n    .svc sup {\n      position: absolute;\n      right: -7px;\n      top: -7px;\n      border-radius: 50%;\n      background: #eee9ff;\n      color: #6343c1;\n      font: 600 11px/19px Arial;\n      width: 21px;\n      border: 1px solid white;\n    }\n    .mapfoot {\n      border-top: 1px solid var(--line);\n      padding: 17px 20px;\n    }\n    .mapfoot b {\n      color: var(--c);\n    }\n    .mapfoot span {\n      font-size: 13px;\n    }\n    .steps {\n      margin: 12px 0;\n      position: relative;\n    }\n    .steps:before {\n      content: '';\n      position: absolute;\n      top: 14px;\n      bottom: 14px;\n      left: 16px;\n      border-left: 2px solid #e4e4f0;\n    }\n    .steps button {\n      display: flex;\n      gap: 12px;\n      align-items: center;\n      position: relative;\n      border: none;\n      width: 100%;\n      padding: 5px 6px;\n      background: none;\n      font-size: 13px;\n    }\n    .steps i {\n      font: 600 11px/21px Arial;\n      width: 21px;\n      border-radius: 50%;\n      background: #edf1f6;\n      color: #647389;\n    }\n    .steps .current {\n      background: #f2effe;\n      color: var(--c);\n      font-weight: 600;\n    }\n    .steps .current i {\n      background: var(--c);\n      color: white;\n    }\n    .steps button:hover {\n      background: #f6f6fb;\n    }\n    .steps span {\n      margin-left: auto;\n      font-size: 12px;\n    }\n    .stepactions {\n      display: flex;\n      gap: 8px;\n    }\n    .stepactions button {\n      flex: 1;\n      font-size: 13px;\n      padding: 7px;\n    }\n    .stepactions .play {\n      background: var(--p);\n      color: var(--c);\n      border-color: transparent;\n    }\n    body:has(.compare) {\n      --c: #aa4d20 !important;\n      --p: #fff1e6 !important;\n    }\n    .compare {\n      display: block;\n      padding: 22px 26px;\n    }\n    .compare h3 {\n      font-size: 18px;\n    }\n    .compare .route {\n      display: flex;\n      gap: 15px;\n      align-items: center;\n    }\n    .compare .route small {\n      margin-left: auto;\n    }\n    .compare .nums {\n      display: grid;\n      grid-template-columns: 1fr 1.25fr 1fr;\n      gap: 14px;\n      margin: 19px 0 23px;\n    }\n    .nums b {\n      display: block;\n      font: 600 32px/1.45 Arial;\n      letter-spacing: -1px;\n    }\n    .nums b span {\n      font: 500 13px sans-serif;\n      color: #52647b;\n      margin-left: 5px;\n    }\n    .nums > div + div {\n      border-left: 1px solid var(--line);\n      padding-left: 22px;\n    }\n    .nums em {\n      font: 500 12px/1.6 sans-serif;\n      color: #627385;\n    }\n    .nums .down {\n      color: #067661;\n    }\n    .nums .up {\n      color: #b45023;\n    }\n    .gantt {\n      border-top: 1px solid var(--line);\n      padding-top: 18px;\n    }\n    .gantt .row {\n      gap: 15px;\n    }\n    .key:before {\n      display: inline-block;\n      content: '';\n      width: 10px;\n      height: 10px;\n      border-radius: 3px;\n      background: #325b86;\n      margin-right: 6px;\n    }\n    .key.test:before {\n      background: #f3a14a;\n    }\n    .axis,\n    .lane {\n      display: grid;\n      grid-template-columns: 80px 1fr 60px;\n      align-items: center;\n      font-size: 13px;\n    }\n    .axis {\n      margin-top: 14px;\n    }\n    .axis div {\n      display: flex;\n      justify-content: space-between;\n      color: #788797;\n      font: 12px Arial;\n    }\n    .lane > div {\n      background: linear-gradient(90deg, #e7ebf1 1px, transparent 1px) 0 0/25% 100%;\n      border-right: 1px solid #e7ebf1;\n      padding: 10px 0;\n      display: flex;\n    }\n    .lane b {\n      text-align: right;\n    }\n    .lane i {\n      background: #325b86;\n      height: 32px;\n      color: white;\n      font: 600 13px/32px Arial;\n      text-align: center;\n      border-radius: 6px 0 0 6px;\n      overflow: hidden;\n    }\n    .lane i + i {\n      background: #f3a14a;\n      color: #553412;\n      border-radius: 0 6px 6px 0;\n    }\n    .lane.base i {\n      background: #a5b9ce;\n      color: #193654;\n    }\n    .lane.base i + i {\n      background: #ffdab0;\n      color: #754417;\n    }\n    .balance {\n      padding: 14px 16px;\n      margin: 15px 0 8px;\n      border-radius: 10px;\n      background: #fff5eb;\n      color: #78421d;\n    }\n    .compare details {\n      margin-top: 10px;\n      font-size: 13px;\n      color: #566a80;\n    }\n    .rangeval {\n      font: 600 15px Arial;\n    }\n    .presets {\n      display: flex;\n      gap: 6px;\n      margin-bottom: 14px;\n    }\n    .presets button {\n      font-size: 12px;\n      flex: 1;\n      padding: 6px 2px;\n    }\n    .presets button:hover {\n      background: var(--p);\n    }\n    .side:has(.presets) input[type='range'] {\n      display: block;\n      margin: 7px 0 12px;\n    }\n    .side:has(.presets) label {\n      margin-top: 8px;\n    }\n    @media (max-width: 980px) {\n      .work {\n        grid-template-columns: 244px 1fr;\n      }\n      .studio {\n        padding: 11px;\n      }\n      .side {\n        padding: 18px;\n      }\n      .menu button {\n        font-size: 14px;\n        gap: 5px;\n      }\n      .menu svg {\n        width: 35px;\n      }\n    }\n    @container (max-width:610px) {\n      .svc {\n        width: 15%;\n        font-size: 11px;\n      }\n      .svc svg {\n        width: 21px;\n        height: 21px;\n      }\n      .nums b {\n        font-size: 24px;\n      }\n      .nums > div + div {\n        padding-left: 10px;\n      }\n      .compare {\n        padding: 15px;\n      }\n      .axis,\n      .lane {\n        grid-template-columns: 57px 1fr 45px;\n      }\n      .maphead,\n      .mapfoot {\n        padding: 13px;\n      }\n      .compare .nums {\n        gap: 6px;\n      }\n      .nums b span {\n        font-size: 11px;\n        margin-left: 2px;\n      }\n      .compare .route {\n        gap: 4px;\n      }\n    }\n    @media (max-width: 760px) {\n      .menu {\n        grid-template-columns: repeat(2, 1fr);\n      }\n      .menu button {\n        padding: 10px 4px;\n        font-size: 13px;\n      }\n      .menu svg {\n        height: 29px;\n      }\n      .side {\n        padding: 15px;\n      }\n      .steps {\n        display: flex;\n        gap: 3px;\n        flex-wrap: wrap;\n      }\n      .steps:before,\n      .steps span {\n        display: none;\n      }\n      .steps button {\n        width: auto;\n        padding: 4px;\n        gap: 3px;\n        font-size: 11px;\n      }\n      .steps i {\n        width: 16px;\n        line-height: 16px;\n      }\n      .network {\n        min-height: 275px;\n      }\n      .svc {\n        font-size: 10px;\n        width: 15.5%;\n        padding: 8px 0;\n      }\n      .svc svg {\n        width: 18px;\n        height: 18px;\n      }\n      .maphead small {\n        font-size: 11px;\n      }\n      .mapfoot {\n        display: grid;\n        gap: 3px;\n      }\n      .nums b {\n        font-size: 20px;\n      }\n      .nums em,\n      .nums small {\n        font-size: 11px;\n      }\n      .compare .route {\n        flex-wrap: wrap;\n      }\n      .compare h3 {\n        font-size: 16px;\n      }\n      .axis,\n      .lane {\n        font-size: 11px;\n        grid-template-columns: 49px 1fr 38px;\n      }\n      .gantt .row {\n        gap: 7px;\n      }\n      .gantt small {\n        font-size: 11px;\n      }\n      .balance {\n        font-size: 13px;\n      }\n      .side .actions button {\n        padding: 8px 4px;\n      }\n      .tools small {\n        font-size: 11px;\n      }\n    }\n    @media (prefers-reduced-motion: reduce) {\n      .flow {\n        animation: none;\n      }\n    }\n    .dash {\n      padding: 20px 24px;\n      flex: 1;\n      display: flex;\n      flex-direction: column;\n      justify-content: center;\n      font-variant-numeric: tabular-nums;\n      --warn: #b65220;\n      --mint: #0c8876;\n    }\n    .dash h3 {\n      font-size: 17px;\n    }\n    .dash .row {\n      gap: 8px;\n    }\n    .dash .row button {\n      padding: 5px 10px;\n      font-size: 12px;\n    }\n    .dash .row .light {\n      color: #086856;\n      background: #eaf7f1;\n      border-color: transparent;\n    }\n    .score {\n      display: grid;\n      grid-template-columns: 1.35fr 1fr 1fr 0.98fr;\n      align-items: center;\n      gap: 14px;\n      margin: 17px 0 18px;\n    }\n    .score > div {\n      min-width: 0;\n    }\n    .score > div + div {\n      border-left: 1px solid var(--line);\n      padding-left: 17px;\n    }\n    .score b {\n      font: 600 clamp(18px, 3.45cqw, 29px) / 1.4 Arial;\n      display: block;\n      letter-spacing: -0.7px;\n      overflow-wrap: anywhere;\n    }\n    .score small {\n      font-size: 12px;\n    }\n    .score b i {\n      font: 400 14px Arial;\n      color: #85939b;\n      letter-spacing: 0;\n    }\n    .gauge {\n      display: flex;\n      align-items: center;\n      gap: 12px;\n      color: var(--c);\n    }\n    .gauge svg {\n      width: clamp(44px, 8.5cqw, 74px);\n      flex-shrink: 0;\n    }\n    .gauge > div {\n      min-width: 0;\n    }\n    .signal {\n      display: flex;\n      align-items: center;\n      gap: 10px;\n      padding: 10px 13px;\n      background: #f0f7f5;\n      border: 1px solid #e2f1ec;\n      color: #2d524c;\n      border-radius: 9px;\n      font-size: 13px;\n      overflow-wrap: anywhere;\n    }\n    .signal svg {\n      width: 20px;\n      flex-shrink: 0;\n      color: var(--c);\n    }\n    .signal b {\n      color: #006956;\n    }\n    .signal button {\n      padding: 0 2px;\n      margin-left: auto;\n      color: #067b68;\n      border: 0;\n      background: none;\n      white-space: nowrap;\n      font-size: 12px;\n    }\n    .dash .chartTitle {\n      margin: 19px 0 11px;\n      gap: 9px;\n    }\n    .chartTitle strong {\n      font-size: 15px;\n    }\n    .chartTitle .switch {\n      padding: 3px;\n      background: #f0f4f6;\n      border-radius: 8px;\n      display: flex;\n    }\n    .dash .switch button {\n      border: none;\n      background: transparent;\n      color: #526678;\n      line-height: 1.4;\n    }\n    .dash .switch .sel {\n      background: white;\n      color: var(--c);\n      box-shadow: 0 1px 3px #14284318;\n      font-weight: 600;\n    }\n    .rank {\n      --cols: minmax(60px, 1fr) minmax(105px, 2.45fr) 12% 12% 12% 12px;\n      max-height: 360px;\n      overflow: auto;\n      scrollbar-gutter: stable;\n    }\n    .rhead,\n    .rline {\n      display: grid;\n      grid-template-columns: var(--cols);\n      align-items: center;\n      gap: 10px;\n      text-align: right;\n      width: 100%;\n      padding: 9px 5px;\n      font-size: 13px;\n      line-height: 1.45;\n    }\n    .rhead {\n      color: #728497;\n      font-size: 12px;\n      background: #f6f8fa;\n      position: sticky;\n      top: 0;\n      z-index: 2;\n      border-radius: 5px;\n    }\n    .rline {\n      border: 0;\n      border-radius: 0;\n      border-bottom: 1px solid #edf1f4;\n      cursor: pointer;\n    }\n    .rline:hover {\n      background: #f4faf8;\n      border-color: #ddede8;\n    }\n    .rline > span,\n    .rline > b {\n      overflow-wrap: anywhere;\n    }\n    .rline > span:first-child,\n    .rhead span:first-child {\n      text-align: left;\n    }\n    .rline > span:first-child {\n      font-weight: 600;\n      display: flex;\n      gap: 10px;\n      align-items: center;\n    }\n    .rline i {\n      font: 500 11px Arial;\n      color: #7f90a0;\n    }\n    .rline > i {\n      font-size: 17px;\n    }\n    .bullet {\n      display: flex;\n      align-items: center;\n      gap: 6px;\n    }\n    .bullet b {\n      font: 600 13px Arial;\n      min-width: 50px;\n      max-width: 48%;\n      overflow-wrap: anywhere;\n    }\n    .bullet div {\n      height: 11px;\n      position: relative;\n      background: #eef3f5;\n      border-radius: 3px;\n      flex: 1;\n    }\n    .bullet em {\n      position: absolute;\n      top: 0;\n      bottom: 0;\n      border-radius: 3px;\n      background: #159984;\n    }\n    .bullet u {\n      position: absolute;\n      top: -3px;\n      bottom: -3px;\n      width: 1.5px;\n      background: #32485e;\n    }\n    .rhead span:nth-child(2) {\n      text-align: left;\n    }\n    .rhead i {\n      display: inline-block;\n      height: 10px;\n      border-left: 2px solid #32485e;\n      margin: 0 5px 0 8px;\n    }\n    .warn {\n      color: var(--warn);\n    }\n    .good {\n      color: var(--mint);\n    }\n    .dash .bottomline {\n      margin-top: 11px;\n      font-size: 12px;\n      color: #798b99;\n    }\n    .dash .bottomline button {\n      padding: 0;\n    }\n    .upload {\n      display: flex;\n      align-items: center;\n      gap: 11px;\n      background: #f1faf6;\n      border: 1px dashed #81c4ae;\n      padding: 15px 12px;\n      text-align: left;\n    }\n    .upload svg {\n      width: 31px;\n      color: var(--c);\n    }\n    .upload small {\n      display: block;\n      font-size: 12px;\n    }\n    .upload b {\n      color: #076f5e;\n    }\n    .xfilter {\n      margin-top: 16px;\n    }\n    .xfilter .row {\n      gap: 6px;\n      flex-wrap: nowrap;\n    }\n    .xfilter button {\n      font-size: 12px;\n      flex: 1;\n      padding: 7px 1px;\n    }\n    .xfilter button.on {\n      color: var(--c);\n      background: #e6f6ef;\n      border-color: #8dcdba;\n    }\n    .xfilter label {\n      margin: 14px 0 6px;\n    }\n    .xfilter label:first-child {\n      margin-top: 14px;\n    }\n    .xfilter .caption {\n      font-size: 12px;\n      margin-top: 9px;\n      color: #738795;\n    }\n    .xfilter .caption b {\n      color: var(--c);\n    }\n    #db .stats {\n      display: flex;\n      gap: 25px;\n      margin: 18px 0;\n      flex-wrap: wrap;\n    }\n    #db .stats b {\n      display: block;\n      font-size: 20px;\n    }\n    #db .stats small {\n      display: block;\n    }\n    #err {\n      color: #ac4b23;\n    }\n    #db .note {\n      margin: 12px 0 18px;\n    }\n    #dt {\n      overflow-wrap: anywhere;\n    }\n    #summary {\n      font-size: 14px;\n    }\n    .view:fullscreen .dash {\n      flex: 0 1 auto;\n      max-height: 95vh;\n      overflow: auto;\n      justify-content: start;\n    }\n    @container (max-width:640px) {\n      .dash {\n        padding: 15px;\n      }\n      .score {\n        grid-template-columns: 1.3fr 1fr 1fr 0.9fr;\n        gap: 6px;\n      }\n      .score > div + div {\n        padding-left: 9px;\n      }\n      .gauge {\n        gap: 6px;\n      }\n      .score small {\n        font-size: 11px;\n      }\n      .rhead,\n      .rline {\n        gap: 6px;\n        font-size: 12px;\n      }\n      .rank {\n        --cols: 16% 1fr 12% 12% 12% 8px;\n      }\n      .rline > span:first-child {\n        gap: 5px;\n      }\n      .rline i:first-child {\n        display: none;\n      }\n      .bullet b {\n        min-width: 40px;\n        font-size: 12px;\n      }\n      .signal {\n        flex-wrap: wrap;\n        gap: 4px;\n      }\n      .signal svg {\n        display: none;\n      }\n      .dash .bottomline {\n        font-size: 11px;\n      }\n    }\n    @container (max-width:490px) {\n      .score {\n        grid-template-columns: 1fr 1fr;\n        gap: 15px;\n      }\n      .score > div:nth-child(3) {\n        border: 0;\n        padding-left: 0;\n      }\n      .score b {\n        font-size: 21px;\n      }\n      .rank {\n        --cols: 17% 1fr 17% 16%;\n      }\n      .rhead span:nth-child(4),\n      .rline > span:nth-child(4),\n      .rline > i {\n        display: none;\n      }\n      .rhead,\n      .rline {\n        gap: 4px;\n        padding: 10px 3px;\n        font-size: 11px;\n      }\n      .rhead i {\n        display: none;\n      }\n      .bullet {\n        gap: 3px;\n      }\n      .bullet b {\n        font-size: 11px;\n        min-width: 39px;\n      }\n      .dash .row button {\n        padding: 5px 6px;\n      }\n      .dash .chartTitle {\n        gap: 4px;\n      }\n      .dash .chartTitle strong {\n        font-size: 14px;\n      }\n      .dash .row small {\n        font-size: 11px;\n      }\n      .signal {\n        font-size: 12px;\n      }\n      .rhead span:nth-child(2) {\n        white-space: nowrap;\n      }\n      .dash {\n        padding: 14px 11px;\n      }\n      .rank {\n        scrollbar-gutter: auto;\n      }\n    }\n    .period,\n    .dates {\n      display: flex;\n      gap: 5px;\n      align-items: center;\n    }\n    .period {\n      background: #edf3f2;\n      padding: 4px;\n      border-radius: 10px;\n    }\n    .period button {\n      flex: 1;\n      padding: 6px 2px;\n      background: none;\n      border: 0;\n      color: #47635f;\n    }\n    .period button.active {\n      background: white;\n      color: var(--c);\n      font-weight: 600;\n      box-shadow: 0 1px 4px #162b3920;\n    }\n    .dates {\n      margin: 10px 0 6px;\n    }\n    .dates select {\n      flex: 1;\n      min-width: 0;\n      font-weight: 600;\n      text-align: center;\n    }\n    .dates button {\n      padding: 4px 12px;\n      font-size: 19px;\n      line-height: 30px;\n    }\n    .scope {\n      display: block;\n      font-size: 12px;\n      margin: 0 0 12px;\n    }\n    .upload {\n      padding: 10px;\n    }\n    .trend {\n      margin: 12px 0 6px;\n    }\n    .trend .row {\n      font-size: 13px;\n      gap: 12px;\n    }\n    .trend small {\n      font-size: 12px;\n    }\n    .legendX i {\n      display: inline-block;\n      width: 9px;\n      height: 9px;\n      border-radius: 2px;\n      background: #138976;\n    }\n    .legendX b {\n      color: #cb7a29;\n    }\n    .barsX {\n      position: relative;\n      display: flex;\n      justify-content: space-around;\n      gap: 2px;\n      height: 83px;\n      margin: 7px 0 23px;\n      background: linear-gradient(#e6efed 1px, transparent 1px) 0 0/100% 33.33%;\n      border-bottom: 1px solid #dae6e4;\n    }\n    .barsX button {\n      display: block;\n      position: relative;\n      height: 100%;\n      padding: 0;\n      flex: 1;\n      border: 0;\n      border-radius: 3px;\n      background: none;\n      max-width: 100px;\n    }\n    .barsX button:hover,\n    .barsX button.marked {\n      background: #e7f6f0;\n    }\n    .barsX i,\n    .barsX em {\n      display: block;\n      position: absolute;\n      bottom: 0;\n      left: 50%;\n      transform: translateX(-50%);\n      width: 62%;\n      max-width: 38px;\n      border-radius: 4px 4px 0 0;\n    }\n    .barsX em {\n      width: 80%;\n      max-width: 48px;\n      height: 2px;\n      background: #cc762a;\n    }\n    .barsX span {\n      position: absolute;\n      top: 100%;\n      left: 50%;\n      transform: translateX(-50%);\n      padding-top: 3px;\n      font: 11px Arial;\n      color: #687a86;\n    }\n    .barsX .marked span {\n      color: #03765f;\n      font-weight: bold;\n    }\n    .dash {\n      padding: 16px 22px;\n    }\n    .dash .score {\n      margin: 10px 0;\n    }\n    .dash .chartTitle {\n      margin: 11px 0 8px;\n    }\n    .dash .rline {\n      padding-block: 6px;\n    }\n    .dash .signal {\n      padding: 7px 10px;\n    }\n    .dash h3 {\n      font-size: 16px;\n    }\n    .side:has(.period) {\n      padding: 20px;\n      gap: 12px;\n    }\n    .side:has(.period) .actions {\n      gap: 4px;\n    }\n    .trend + .signal {\n      margin-top: 5px;\n    }\n    .dash .rank {\n      max-height: 300px;\n    }\n    .dash .chartTitle strong {\n      overflow-wrap: anywhere;\n    }\n    .dash .legendX {\n      white-space: nowrap;\n    }\n    @container (max-width:530px) {\n      .dash {\n        padding: 12px;\n      }\n      .dash .score {\n        gap: 8px;\n      }\n      .trend .row {\n        gap: 5px;\n      }\n      .trend #hint {\n        width: 100%;\n        font-size: 11px;\n      }\n      .barsX span {\n        font-size: 9px;\n      }\n      .barsX {\n        gap: 1px;\n      }\n      .dash h3 {\n        font-size: 14px;\n      }\n      .dash .row > .unit {\n        display: none;\n      }\n      .barsX button {\n        min-width: 0;\n      }\n      .dash .rline {\n        padding-block: 8px;\n      }\n    }\n    body:has(.deckstage) .work {\n      grid-template-columns: 246px 1fr;\n    }\n    body:has(.deckstage) .side {\n      padding: 18px;\n      gap: 9px;\n    }\n    body:has(.deckstage) .side h2 {\n      font-size: 21px;\n    }\n    body:has(.deckstage) .studio {\n      background: #e8eef8;\n      padding: 12px 17px;\n    }\n    body:has(.deckstage) .tools {\n      margin-bottom: 9px;\n    }\n    body:has(.deckstage) .view {\n      justify-content: flex-start;\n    }\n    .chapters {\n      display: grid;\n      gap: 2px;\n      margin: 7px 0;\n    }\n    .chapters button {\n      border: none;\n      display: flex;\n      align-items: center;\n      gap: 13px;\n      background: none;\n      padding: 6px 10px;\n      font-size: 13px;\n      text-align: left;\n    }\n    .chapters b {\n      font: 600 12px Arial;\n      color: #8290aa;\n    }\n    .chapters .chosen,\n    .chapters .chosen b {\n      background: #e8efff;\n      color: #204fcb;\n      font-weight: 600;\n    }\n    .chapters .chosen:after {\n      content: '';\n      background: #3762eb;\n      width: 6px;\n      height: 6px;\n      border-radius: 50%;\n      margin-left: auto;\n    }\n    .edtools {\n      margin-top: 12px;\n      display: flex;\n      gap: 7px;\n    }\n    .edtools select,\n    .edtools button {\n      font-size: 12px;\n      flex: 1;\n      padding: 7px 6px;\n      min-width: 0;\n    }\n    .deckstage {\n      aspect-ratio: 16/9;\n      position: relative;\n      container-type: inline-size;\n      overflow: hidden;\n      width: 100%;\n      border-radius: 12px;\n      background: #071530;\n      color: #fff;\n      box-shadow: 0 9px 18px #142e661f;\n      isolation: isolate;\n      --cyan: #55f1d7;\n      --mut: #acbfdf;\n      --blue2: #548aff;\n      --neg: #ff996a;\n      --dk: #071530;\n      --light: #f3f7fe;\n      --ink2: #0b2348;\n      --ink3: #4d678b;\n      --pos: #008976;\n      --barblue: #205cde;\n      --red: #c74420;\n    }\n    .deckstage.forest {\n      --dk: #052d30;\n      --mut: #b6d6d3;\n      --blue2: #20ae9a;\n      --cyan: #c2fb87;\n      --barblue: #087c79;\n      --ink2: #0c3839;\n      --ink3: #407475;\n      --pos: #13814e;\n      --light: #f2faf5;\n    }\n    .deckstage.paper {\n      --dk: #eef4fe;\n      --mut: #415c85;\n      --blue2: #3b6eff;\n      --cyan: #007c72;\n      --neg: #ba4716;\n      color: #09224a;\n      --light: #fff;\n    }\n    .deckstage.bright {\n      background: var(--light);\n      color: var(--ink2);\n      --mut: var(--ink3);\n      --cyan: var(--pos);\n      --blue2: var(--barblue);\n      --neg: var(--red);\n    }\n    .deckstage:not(.bright) {\n      background: var(--dk);\n    }\n    .deckstage svg {\n      display: block;\n      width: 100%;\n      height: 100%;\n      overflow: visible;\n    }\n    .deckstage > svg {\n      position: absolute;\n      inset: 0;\n      z-index: -1;\n    }\n    .deckstage text {\n      font-family: 'PingFang SC', 'Microsoft YaHei', Arial, sans-serif;\n      font-variant-numeric: tabular-nums;\n    }\n    .dhead,\n    .dfoot {\n      position: absolute;\n      left: 5%;\n      right: 5%;\n      display: flex;\n      align-items: center;\n      justify-content: space-between;\n      line-height: 1.3;\n      font-size: 1.45cqw;\n      letter-spacing: 0.03em;\n      color: var(--mut);\n    }\n    .dhead {\n      top: 6.4%;\n    }\n    .dhead i {\n      width: 2.5cqw;\n      height: 0.36cqw;\n      background: var(--cyan);\n      display: inline-block;\n      margin-right: 1cqw;\n      vertical-align: middle;\n    }\n    .dfoot {\n      bottom: 4.1%;\n      font-size: 1.19cqw;\n    }\n    .dfoot b {\n      font: 600 1.35cqw Arial;\n      letter-spacing: 0.08em;\n    }\n    .deckstage h2 {\n      position: absolute;\n      left: 5%;\n      top: 15%;\n      font-size: 3.5cqw;\n      line-height: 1.22;\n      letter-spacing: -0.11cqw;\n      max-width: 91%;\n      font-weight: 700;\n      overflow-wrap: anywhere;\n    }\n    .deckstage .lead {\n      position: absolute;\n      left: 5%;\n      top: 25%;\n      font-size: 1.64cqw;\n      line-height: 1.5;\n      color: var(--mut);\n      max-width: 90%;\n      overflow-wrap: anywhere;\n    }\n    .deckstage.cover h2 {\n      top: 27%;\n      font-size: 5.8cqw;\n      line-height: 1.16;\n      letter-spacing: -0.25cqw;\n      width: 50%;\n    }\n    .deckstage.cover .lead {\n      top: 57%;\n      max-width: 50%;\n      font-size: 1.94cqw;\n    }\n    .deckstage.cover h2 span {\n      display: block;\n      color: var(--cyan);\n    }\n    .deckstage .reveal,\n    .deckstage h2,\n    .deckstage .lead {\n      animation: appear 0.55s both cubic-bezier(0.2, 0.7, 0.25, 1);\n    }\n    .deckstage .lead {\n      animation-delay: 0.12s;\n    }\n    .deckstage .grow {\n      transform-box: fill-box;\n      transform-origin: center bottom;\n      animation: rise 0.85s both cubic-bezier(0.2, 0.65, 0.18, 1);\n    }\n    .deckstage .widegrow {\n      transform-box: fill-box;\n      transform-origin: left;\n      animation: expand 0.7s both ease-out;\n    }\n    .deckstage .trace {\n      animation: strokeIn 1.45s ease-out both;\n    }\n    .deckstage .floatline {\n      animation: run 4s linear infinite;\n    }\n    .deckstage .hoverday {\n      cursor: pointer;\n      opacity: 0;\n    }\n    .deckstage .hoverday:hover,\n    .deckstage .hoverday:focus-visible {\n      opacity: 1;\n      outline: none;\n    }\n    .deckstage .tooltip {\n      position: absolute;\n      left: 5%;\n      bottom: 10%;\n      font-size: 1.4cqw;\n      color: var(--mut);\n    }\n    @keyframes appear {\n      from {\n        opacity: 0;\n        transform: translateY(9px);\n      }\n      to {\n        opacity: 1;\n        transform: none;\n      }\n    }\n    @keyframes rise {\n      from {\n        transform: scaleY(0.02);\n      }\n      to {\n        transform: scaleY(1);\n      }\n    }\n    @keyframes expand {\n      from {\n        transform: scaleX(0);\n      }\n      to {\n        transform: scaleX(1);\n      }\n    }\n    @keyframes strokeIn {\n      from {\n        stroke-dashoffset: 1;\n      }\n      to {\n        stroke-dashoffset: 0;\n      }\n    }\n    @keyframes run {\n      to {\n        stroke-dashoffset: -160;\n      }\n    }\n    .deckbar {\n      display: flex;\n      align-items: center;\n      gap: 8px;\n      margin-top: 12px;\n    }\n    .deckbar button {\n      padding: 6px 10px;\n      font-size: 13px;\n      white-space: nowrap;\n    }\n    .deckbar .dots {\n      display: flex;\n      gap: 4px;\n      align-items: center;\n    }\n    .deckbar .dots button {\n      border: 0;\n      background: transparent;\n      padding: 10px 1px;\n    }\n    .dots button:after {\n      content: '';\n      display: block;\n      background: #b3c2dc;\n      border-radius: 3px;\n      width: 11px;\n      height: 5px;\n    }\n    .dots button.current:after {\n      width: 25px;\n      background: #265cf0;\n    }\n    .deckbar .right {\n      margin-left: auto;\n    }\n    .speak {\n      border-top: 1px solid #ced9ed;\n      margin: 11px 0 0;\n      padding: 9px 2px 0;\n      color: #4d6181;\n      font-size: 13px;\n    }\n    .speak summary {\n      cursor: pointer;\n      font-weight: 600;\n    }\n    .speak p {\n      padding: 6px 0 0;\n      line-height: 1.65;\n    }\n    .scenario {\n      position: absolute;\n      top: 73%;\n      left: 6%;\n      width: 88%;\n      display: flex;\n      align-items: center;\n      gap: 1.2cqw;\n      font-size: 1.6cqw;\n      color: var(--mut);\n    }\n    .scenario input {\n      accent-color: var(--cyan);\n      width: auto;\n      min-width: 0;\n      flex: 1;\n      background: transparent;\n      padding: 0;\n      cursor: pointer;\n    }\n    .scenario button {\n      background: transparent;\n      color: inherit;\n      border: 1px solid currentColor;\n      border-radius: 0.65cqw;\n      padding: 0.38cqw 0.85cqw;\n      font-size: 1.42cqw;\n    }\n    body.showonly {\n      background: #060d1b;\n    }\n    body.showonly header,\n    body.showonly .hero,\n    body.showonly .menu,\n    body.showonly .side,\n    body.showonly .tools,\n    body.showonly .foot,\n    body.showonly .speak,\n    .view:fullscreen .speak {\n      display: none;\n    }\n    body.showonly main,\n    body.showonly .work,\n    body.showonly .studio {\n      margin: 0;\n      padding: 0 !important;\n      border: 0;\n      width: 100%;\n      display: block !important;\n      border-radius: 0;\n      background: none !important;\n    }\n    body.showonly .view,\n    .view:has(.deckstage):fullscreen {\n      width: 100%;\n      height: 100dvh;\n      justify-content: center !important;\n      align-items: center;\n      background: #060d1b;\n      padding: 0;\n    }\n    body.showonly .deckstage,\n    .view:fullscreen .deckstage,\n    body.showonly .deckbar,\n    .view:fullscreen .deckbar {\n      width: min(100vw, calc((100dvh - 56px) * 1.77777));\n      border-radius: 0;\n    }\n    body.showonly .deckbar,\n    .view:fullscreen .deckbar {\n      color: white;\n      margin: 7px 0;\n      padding: 0 10px;\n      justify-content: center;\n    }\n    body.showonly .deckbar button,\n    .view:fullscreen .deckbar button {\n      background: transparent;\n      border-color: #34435f;\n      color: #dce6fa;\n    }\n    .view:fullscreen .deckbar .primary,\n    body.showonly .deckbar .primary {\n      background: #275bdc;\n      color: white;\n    }\n    @media (max-width: 1000px) {\n      body:has(.deckstage) .work {\n        display: flex;\n        flex-direction: column;\n      }\n      body:has(.deckstage) .side {\n        display: grid;\n        grid-template-columns: 1fr auto;\n        align-items: center;\n      }\n      body:has(.deckstage) #controls {\n        grid-column: 1/-1;\n        grid-row: 2;\n      }\n      .chapters {\n        display: flex;\n        flex-wrap: wrap;\n      }\n      .chapters button {\n        padding: 4px 6px;\n        gap: 4px;\n      }\n      .edtools {\n        max-width: 350px;\n      }\n      .deckbar .dots {\n        display: none;\n      }\n      body:has(.deckstage) .side p {\n        display: none;\n      }\n    }\n    @media (max-width: 620px) {\n      body:has(.deckstage) .side {\n        display: flex;\n        align-items: stretch;\n        padding: 10px;\n      }\n      body:has(.deckstage) .studio {\n        padding: 7px;\n      }\n      .deckbar {\n        gap: 5px;\n      }\n      .deckbar button {\n        font-size: 11px;\n        padding: 6px;\n      }\n      .deckbar small {\n        display: none;\n      }\n      .deckstage {\n        border-radius: 5px;\n      }\n      .chapters button {\n        font-size: 12px;\n      }\n      .speak {\n        font-size: 12px;\n      }\n      body.showonly .deckbar {\n        padding: 0 3px;\n      }\n      .scenario input {\n        height: 12px;\n      }\n      .scenario button {\n        font-size: 2cqw;\n      }\n    }\n    @media (prefers-reduced-motion: reduce) {\n      .deckstage * {\n        animation: none !important;\n      }\n    }\n    .cover .dhead span {\n      display: none;\n    }\n    .deckstage.cover.paper .dhead span {\n      display: none;\n    }\n    .deckstage .lead {\n      white-space: normal;\n    }\n    .deckstage.cover .lead {\n      max-width: 43%;\n    }\n    .deckstage h2 {\n      max-height: 2.5em;\n    }\n    .deckstage:not(.cover) h2 {\n      font-size: 3.45cqw;\n    }\n    .deckstage:not(.cover) .lead {\n      font-size: 1.63cqw;\n    }\n    @media (max-height: 490px) and (orientation: landscape) {\n      body.showonly .deckstage,\n      .view:fullscreen .deckstage,\n      body.showonly .deckbar,\n      .view:fullscreen .deckbar {\n        width: min(100vw, calc((100dvh - 43px) * 1.77777));\n      }\n      body.showonly .deckbar,\n      .view:fullscreen .deckbar {\n        margin: 4px 0;\n        gap: 4px;\n      }\n      body.showonly .deckbar button,\n      .view:fullscreen .deckbar button {\n        padding: 4px 6px;\n        font-size: 11px;\n      }\n      .deckbar .dots {\n        display: none;\n      }\n    }\n    body.showonly .side,\n    body.showonly .tools,\n    body.showonly .foot,\n    body.showonly .menu,\n    body.showonly header,\n    body.showonly .hero {\n      display: none !important;\n    }\n    body.showonly .work {\n      min-height: 0;\n    }\n    body.showonly .view {\n      min-height: 0;\n    }\n    body.expandView .view {\n      position: fixed;\n      inset: 0;\n      z-index: 30;\n      background: var(--p);\n      overflow: auto;\n      padding: 42px 4vw 10px;\n      justify-content: center !important;\n      align-items: center;\n    }\n    body.expandView .view > * {\n      width: min(100%, 1200px);\n    }\n    body.expandView .view .deckstage {\n      width: min(100%, calc((100dvh - 128px) * 1.77778));\n    }\n    body.expandView .speak,\n    body:not(.expandView) #exit-view {\n      display: none;\n    }\n    #exit-view {\n      position: fixed;\n      right: 10px;\n      top: 4px;\n      z-index: 31;\n      padding: 4px 12px;\n    }\n\n    /* ===== 6-tab menu adjustments ===== */\n    .menu {\n      grid-template-columns: repeat(6, 1fr);\n      gap: 8px;\n    }\n    .menu button {\n      padding: 12px 5px;\n      gap: 6px;\n      font-size: 13.5px;\n      white-space: nowrap;\n    }\n    .menu svg {\n      width: 34px;\n      height: 30px;\n      flex-shrink: 0;\n    }\n    @media (max-width: 1120px) {\n      .menu {\n        grid-template-columns: repeat(3, 1fr);\n        gap: 9px;\n      }\n      .menu button {\n        font-size: 14px;\n        gap: 8px;\n        padding: 12px 6px;\n      }\n      .menu svg {\n        width: 38px;\n        height: 32px;\n      }\n    }\n    @media (max-width: 680px) {\n      .menu {\n        grid-template-columns: repeat(2, 1fr);\n        gap: 7px;\n      }\n      .menu button {\n        font-size: 13px;\n        padding: 10px 4px;\n      }\n      .menu svg {\n        width: 32px;\n        height: 28px;\n      }\n    }\n\n    /* ===== Scenario 3: 需求原型图（海洋色主题） ===== */\n    body:has(.proto) {\n      --c: #036c9c !important;\n      --p: #e3f4fc !important;\n    }\n    body:has(.proto) .side {\n      padding: 20px 21px;\n      gap: 13px;\n    }\n    body:has(.proto) .side h2 {\n      font-size: 22px;\n    }\n    .pnav {\n      display: grid;\n      gap: 3px;\n      margin: 4px 0 2px;\n    }\n    .pnav button {\n      border: 0;\n      display: flex;\n      align-items: center;\n      gap: 10px;\n      background: none;\n      padding: 7px 10px;\n      font-size: 13px;\n      text-align: left;\n      border-radius: 9px;\n    }\n    .pnav b {\n      font: 600 12px Arial;\n      color: #6b8494;\n    }\n    .pnav span {\n      margin-left: auto;\n      font-size: 11px;\n      color: #5b788a;\n      background: #edf5f9;\n      padding: 1px 7px;\n      border-radius: 99px;\n    }\n    .pnav button:hover {\n      background: #f0f9fd;\n      color: var(--c);\n    }\n    .pnav .chosen,\n    .pnav .chosen b {\n      background: #e3f4fc;\n      color: var(--c);\n      font-weight: 600;\n    }\n    .pnav .chosen span {\n      background: #c7e7f7;\n      color: #025880;\n    }\n    .pseg-side {\n      display: flex;\n      background: #eaf3f8;\n      padding: 4px;\n      border-radius: 10px;\n      gap: 4px;\n    }\n    .pseg-side button {\n      flex: 1;\n      border: 0;\n      background: transparent;\n      padding: 6px 4px;\n      font-size: 13px;\n      color: #466578;\n      border-radius: 7px;\n    }\n    .pseg-side button.active {\n      background: white;\n      color: var(--c);\n      font-weight: 600;\n      box-shadow: 0 1px 4px #08344d1a;\n    }\n    .pstates {\n      display: flex;\n      gap: 6px;\n    }\n    .pstates button {\n      flex: 1;\n      padding: 6px 2px;\n      font-size: 12px;\n    }\n    .pstates button.on {\n      background: #e3f4fc;\n      color: var(--c);\n      border-color: #8bc7e3;\n      font-weight: 600;\n    }\n    .pprog {\n      display: flex;\n      align-items: center;\n      justify-content: space-between;\n      font-size: 12px;\n      color: #556e7d;\n      padding-top: 4px;\n    }\n    .pprog strong {\n      color: var(--c);\n      font-variant-numeric: tabular-nums;\n    }\n    .proto {\n      padding: 0;\n      display: flex;\n      flex-direction: column;\n      flex: 1;\n      box-shadow: 0 8px 24px #09354d12;\n      font-variant-numeric: tabular-nums;\n    }\n    .pbar {\n      display: flex;\n      align-items: center;\n      gap: 8px;\n      padding: 12px 18px;\n      border-bottom: 1px solid #e2ecf2;\n      background: #fff;\n      flex-wrap: wrap;\n    }\n    .pbar-title {\n      display: flex;\n      align-items: center;\n      gap: 8px;\n      min-width: 0;\n    }\n    .pbar-title strong {\n      font-size: 15px;\n      color: #172b39;\n    }\n    .pbar-tag {\n      font-size: 12px;\n      color: #516f82;\n      background: #eef6fa;\n      padding: 2px 8px;\n      border-radius: 6px;\n    }\n    .pbar-tools {\n      margin-left: auto;\n      display: flex;\n      align-items: center;\n      gap: 6px;\n      flex-wrap: wrap;\n    }\n    .pseg {\n      display: inline-flex;\n      background: #eef4f8;\n      padding: 3px;\n      border-radius: 8px;\n      gap: 2px;\n    }\n    .pseg button {\n      border: 0;\n      background: transparent;\n      padding: 4px 9px;\n      font-size: 12px;\n      color: #4f697a;\n      border-radius: 6px;\n    }\n    .pseg button.on {\n      background: white;\n      color: #103247;\n      font-weight: 600;\n      box-shadow: 0 1px 2px #0b304818;\n    }\n    .pbar-btn {\n      padding: 5px 10px;\n      font-size: 12px;\n      border-radius: 8px;\n      display: inline-flex;\n      align-items: center;\n      gap: 5px;\n    }\n    .pbar-btn.on {\n      background: #e3f4fc;\n      color: var(--c);\n      border-color: #8bc7e3;\n      font-weight: 600;\n    }\n    .pbar-btn.export {\n      background: #edf7fc;\n      color: var(--c);\n      border-color: transparent;\n      font-weight: 600;\n    }\n    .pbar-btn.export:hover {\n      border-color: #8bc7e3;\n    }\n    .pstage {\n      flex: 1;\n      background: #f4f9fc;\n      padding: 18px 20px;\n      display: flex;\n      flex-direction: column;\n      justify-content: center;\n      min-height: 365px;\n    }\n    .pstage.mobile {\n      background:\n        radial-gradient(#bed5e3 0.9px, transparent 1px) 0 0 / 14px 14px,\n        #f1f8fc;\n      align-items: center;\n      padding: 16px;\n    }\n    .pcanvas {\n      background: white;\n      border: 1px solid #dce8ef;\n      border-radius: 12px;\n      padding: 18px 20px;\n      width: 100%;\n      box-shadow: 0 3px 12px #0b334b0a;\n    }\n    .pstage.mobile .pcanvas {\n      width: min(372px, 100%);\n      border-radius: 22px;\n      border: 2px solid #b9d1df;\n      padding: 0 14px 16px;\n      box-shadow: 0 12px 26px #0b334b14;\n    }\n    .pphone-bar {\n      display: none;\n    }\n    .pstage.mobile .pphone-bar {\n      display: flex;\n      align-items: center;\n      justify-content: space-between;\n      padding: 9px 4px 8px;\n      margin-bottom: 10px;\n      border-bottom: 1px solid #e7f0f5;\n      font: 600 11px/1 Arial;\n      color: #466173;\n    }\n    .pphone-notch {\n      width: 54px;\n      height: 5px;\n      border-radius: 99px;\n      background: #d0e0ea;\n    }\n    .ppin {\n      display: inline-flex;\n      align-items: center;\n      justify-content: center;\n      width: 21px;\n      height: 21px;\n      padding: 0;\n      border-radius: 50%;\n      border: 1.5px solid #fff;\n      background: var(--c);\n      color: #fff;\n      font: 700 11px/1 Arial;\n      box-shadow: 0 2px 6px #036c9c44;\n      vertical-align: middle;\n      margin-left: 6px;\n      flex-shrink: 0;\n      transition: transform 0.14s ease, box-shadow 0.14s ease;\n    }\n    .ppin:hover {\n      color: #fff;\n      border-color: #fff;\n      transform: scale(1.1);\n    }\n    .ppin.active {\n      box-shadow: 0 0 0 4px #b8e3f7, 0 2px 8px #036c9c55;\n      transform: scale(1.08);\n    }\n    .ppin.done {\n      background: #0a7a67;\n      box-shadow: 0 2px 6px #0a7a6744;\n    }\n    .ppin.done.active {\n      box-shadow: 0 0 0 4px #bfe8df, 0 2px 8px #0a7a6755;\n    }\n    .pfocus {\n      outline: 1.5px dashed #3d98c2;\n      outline-offset: 4px;\n      border-radius: 8px;\n    }\n    .papp-head {\n      display: flex;\n      align-items: center;\n      justify-content: space-between;\n      gap: 10px;\n      margin-bottom: 13px;\n      flex-wrap: wrap;\n    }\n    .papp-head h4 {\n      margin: 0;\n      font-size: 16px;\n      color: #172b39;\n      display: inline-flex;\n      align-items: center;\n    }\n    .papp-cta {\n      background: #0b4f73;\n      color: #fff;\n      border-color: #0b4f73;\n      padding: 6px 12px;\n      font-size: 12px;\n      font-weight: 600;\n      border-radius: 8px;\n    }\n    .papp-cta:hover {\n      background: #0d628f;\n      border-color: #0d628f;\n      color: #fff;\n    }\n    .ptabs {\n      display: inline-flex;\n      align-items: center;\n      gap: 6px;\n      margin-bottom: 12px;\n      flex-wrap: wrap;\n    }\n    .ptabs button:not(.ppin) {\n      padding: 4px 10px;\n      font-size: 12px;\n      border-radius: 7px;\n      background: #f3f7fa;\n      border-color: transparent;\n      color: #4f6678;\n    }\n    .ptabs button:not(.ppin).on {\n      background: #e3f4fc;\n      color: #03618d;\n      border-color: #a9d6ec;\n      font-weight: 600;\n    }\n    .palert {\n      display: flex;\n      align-items: center;\n      justify-content: space-between;\n      gap: 10px;\n      padding: 9px 12px;\n      margin-bottom: 12px;\n      border-radius: 9px;\n      background: #fef6ec;\n      border: 1px solid #f2d3a8;\n      color: #8c4d0e;\n      font-size: 12px;\n      flex-wrap: wrap;\n    }\n    .palert button {\n      padding: 3px 9px;\n      font-size: 12px;\n      border-color: #e4b980;\n      color: #8c4d0e;\n      background: #fff;\n    }\n    .plist {\n      width: 100%;\n    }\n    .prow-head,\n    .prow {\n      display: grid;\n      grid-template-columns: 76px minmax(140px, 1.8fr) 74px 96px 104px;\n      align-items: center;\n      gap: 10px;\n      padding: 9px 8px;\n      font-size: 13px;\n      text-align: left;\n      width: 100%;\n    }\n    .prow-head span:nth-child(4),\n    .prow-amt {\n      padding-right: 10px;\n    }\n    .prow-head {\n      font-size: 12px;\n      color: #5e7688;\n      background: #f3f8fb;\n      border-radius: 7px;\n      padding-block: 7px;\n    }\n    .prow {\n      border: 0;\n      border-bottom: 1px solid #eaf1f5;\n      border-radius: 0;\n      background: transparent;\n    }\n    .prow:hover {\n      background: #f5fafd;\n      color: inherit;\n    }\n    .prow:last-child {\n      border-bottom: 0;\n    }\n    .prow-id {\n      font: 600 12px Arial;\n      color: #537083;\n    }\n    .prow-title {\n      font-weight: 600;\n      color: #172b39;\n      overflow: hidden;\n      text-overflow: ellipsis;\n      white-space: nowrap;\n    }\n    .prow-amt {\n      font: 600 13px Arial;\n      text-align: right;\n    }\n    .pbadge {\n      display: inline-flex;\n      align-items: center;\n      gap: 4px;\n      padding: 2px 8px;\n      border-radius: 99px;\n      font-size: 11px;\n      font-weight: 600;\n      white-space: nowrap;\n    }\n    .pbadge.pending {\n      background: #fef5e6;\n      color: #9a5a08;\n    }\n    .pbadge.approved {\n      background: #e6f7f2;\n      color: #0a6f5d;\n    }\n    .pbadge.rejected {\n      background: #f2f4f7;\n      color: #516273;\n    }\n    .pbadge.overdue {\n      background: #fff0e6;\n      color: #b45309;\n      margin-left: 4px;\n    }\n    .pstage.mobile .prow-head {\n      display: none;\n    }\n    .pstage.mobile .prow {\n      display: grid;\n      grid-template-columns: 1fr auto;\n      gap: 4px 8px;\n      padding: 10px 8px;\n      border: 1px solid #e6eff4;\n      border-radius: 10px;\n      margin-bottom: 8px;\n    }\n    .pstage.mobile .prow-id {\n      grid-column: 1;\n      grid-row: 2;\n      font-size: 11px;\n    }\n    .pstage.mobile .prow-title {\n      grid-column: 1;\n      grid-row: 1;\n      font-size: 13px;\n    }\n    .pstage.mobile .prow-user {\n      display: none;\n    }\n    .pstage.mobile .prow-amt {\n      grid-column: 2;\n      grid-row: 2;\n      font-size: 12px;\n      padding-right: 0;\n    }\n    .pstage.mobile .prow-st {\n      grid-column: 2;\n      grid-row: 1;\n      justify-self: end;\n    }\n    .pempty {\n      text-align: center;\n      padding: 44px 16px;\n      display: flex;\n      flex-direction: column;\n      align-items: center;\n      gap: 14px;\n    }\n    .pempty svg {\n      width: 46px;\n      height: 46px;\n      color: #89a5b8;\n    }\n    .pempty p {\n      color: #50697a;\n      font-size: 14px;\n    }\n    .pback {\n      padding: 4px 8px;\n      font-size: 12px;\n      border-radius: 7px;\n      background: #eef5f9;\n      border-color: transparent;\n      color: #355569;\n    }\n    .pfacts {\n      display: grid;\n      grid-template-columns: repeat(4, 1fr);\n      gap: 10px;\n      padding: 12px 14px;\n      background: #f4f9fc;\n      border: 1px solid #e1edf3;\n      border-radius: 10px;\n      margin-bottom: 12px;\n    }\n    .pfacts small {\n      display: flex;\n      align-items: center;\n      min-height: 22px;\n      font-size: 11px;\n      color: #607a8c;\n    }\n    .pfacts b {\n      display: block;\n      font-size: 13px;\n      color: #172b39;\n      margin-top: 2px;\n    }\n    .pfacts .pwarn-txt {\n      color: #b45309;\n    }\n    .pstage.mobile .pfacts {\n      grid-template-columns: repeat(2, 1fr);\n    }\n    .pbox {\n      border: 1px solid #e2edf3;\n      border-radius: 10px;\n      padding: 11px 14px;\n      margin-bottom: 12px;\n      font-size: 13px;\n    }\n    .pbox-row {\n      display: flex;\n      justify-content: space-between;\n      gap: 10px;\n      flex-wrap: wrap;\n    }\n    .pbox small {\n      display: block;\n      margin-top: 4px;\n      color: #5c7384;\n      font-size: 12px;\n    }\n    .pflow {\n      display: grid;\n      grid-template-columns: repeat(3, 1fr);\n      gap: 8px;\n      margin-bottom: 14px;\n    }\n    .pflow-step {\n      padding: 8px 10px;\n      border-radius: 8px;\n      background: #f4f8fa;\n      border: 1px solid #e2ecf2;\n      font-size: 12px;\n      color: #587080;\n    }\n    .pflow-step b {\n      display: block;\n      color: #172b39;\n      font-size: 12px;\n    }\n    .pflow-step.done {\n      background: #ebf8f4;\n      border-color: #bfe4d8;\n      color: #0b6e5c;\n    }\n    .pflow-step.done b {\n      color: #095a4b;\n    }\n    .pflow-step.now {\n      background: #e7f5fc;\n      border-color: #a6d5ec;\n      color: #045b85;\n    }\n    .pflow-step.now b {\n      color: #034b6e;\n    }\n    .pflow-step.rej {\n      background: #fef5e9;\n      border-color: #efd0a6;\n      color: #94520c;\n    }\n    .pflow-step.rej b {\n      color: #7c4207;\n    }\n    .pstage.mobile .pflow {\n      grid-template-columns: 1fr;\n      gap: 6px;\n    }\n    .papprove {\n      display: flex;\n      align-items: center;\n      gap: 8px;\n      padding-top: 10px;\n      border-top: 1px solid #e8f0f4;\n      flex-wrap: wrap;\n    }\n    .papprove .prej-btn {\n      color: #466073;\n      border-color: #c2d4df;\n      background: #fff;\n      padding: 6px 12px;\n      font-size: 12px;\n    }\n    .papprove .prej-btn:hover {\n      background: #f0f7fb;\n      color: var(--c);\n      border-color: var(--c);\n    }\n    .papprove input {\n      flex: 1;\n      min-width: 170px;\n      padding: 6px 10px;\n      font-size: 12px;\n    }\n    .pdecide-msg {\n      font-size: 12px;\n      color: #4c6475;\n      display: flex;\n      align-items: center;\n      gap: 8px;\n      flex: 1;\n      flex-wrap: wrap;\n    }\n    .perr {\n      color: #b45309;\n      font-size: 12px;\n      width: 100%;\n    }\n    .pform {\n      display: grid;\n      grid-template-columns: 1fr 1fr;\n      gap: 10px 12px;\n    }\n    .pform .full {\n      grid-column: 1 / -1;\n    }\n    .pform label {\n      display: flex;\n      align-items: center;\n      min-height: 22px;\n      font-size: 12px;\n      font-weight: 600;\n      color: #365061;\n      margin-bottom: 4px;\n    }\n    .pform input,\n    .pform select,\n    .pform textarea {\n      width: 100%;\n      padding: 7px 10px;\n      font-size: 13px;\n      border-radius: 8px;\n      margin: 0;\n    }\n    .pform input,\n    .pform select {\n      height: 36px;\n    }\n    .purg {\n      display: flex;\n      gap: 6px;\n    }\n    .purg button {\n      flex: 1;\n      padding: 6px 8px;\n      font-size: 12px;\n    }\n    .purg button.on {\n      background: #e3f4fc;\n      border-color: #8bc7e3;\n      color: #035f8a;\n      font-weight: 600;\n    }\n    .pstage.mobile .pform {\n      grid-template-columns: 1fr;\n    }\n    .pform-foot {\n      display: flex;\n      justify-content: flex-end;\n      gap: 8px;\n      margin-top: 12px;\n      padding-top: 10px;\n      border-top: 1px solid #e8f0f4;\n    }\n    .pstage.wireframe {\n      background: #f1f5f8;\n    }\n    .pstage.wireframe .pcanvas {\n      background: #ffffff;\n      border: 1.5px solid #64748b;\n      border-radius: 6px;\n      box-shadow: none;\n    }\n    .pstage.wireframe.mobile .pcanvas {\n      border-radius: 18px;\n      border-width: 2px;\n    }\n    .pstage.wireframe .papp-cta {\n      background: #334155;\n      border-color: #334155;\n      color: #fff;\n      border-radius: 4px;\n    }\n    .pstage.wireframe .ptabs button:not(.ppin),\n    .pstage.wireframe .pback,\n    .pstage.wireframe .purg button {\n      background: #fff;\n      border: 1px dashed #94a3b8;\n      color: #475569;\n      border-radius: 4px;\n    }\n    .pstage.wireframe .ptabs button:not(.ppin).on,\n    .pstage.wireframe .purg button.on {\n      background: #e2e8f0;\n      border: 1.5px solid #334155;\n      color: #0f172a;\n    }\n    .pstage.wireframe .prow-head,\n    .pstage.wireframe .pfacts,\n    .pstage.wireframe .pflow-step,\n    .pstage.wireframe .palert {\n      background: repeating-linear-gradient(-45deg, #f8fafc 0 6px, #f1f5f9 6px 12px);\n      border: 1px dashed #94a3b8;\n      color: #334155;\n      border-radius: 4px;\n    }\n    .pstage.wireframe .pflow-step b,\n    .pstage.wireframe .pfacts .pwarn-txt,\n    .pstage.wireframe .palert button {\n      color: #1e293b;\n      border-color: #64748b;\n    }\n    .pstage.wireframe .pbadge {\n      background: #f8fafc;\n      color: #334155;\n      border: 1px dashed #64748b;\n      border-radius: 4px;\n    }\n    .pstage.wireframe .pbox,\n    .pstage.wireframe .pform input,\n    .pstage.wireframe .pform select,\n    .pstage.wireframe .pform textarea {\n      border: 1.5px solid #94a3b8;\n      border-radius: 4px;\n      background: #fff;\n    }\n    .pstage.wireframe .prej-btn {\n      color: #334155;\n      border: 1.5px dashed #64748b;\n      border-radius: 4px;\n    }\n    .pstage.wireframe .prow {\n      border-bottom: 1px dashed #cbd5e1;\n    }\n    .pstage.wireframe .pwire-tag {\n      display: inline-block;\n    }\n    .pwire-tag {\n      display: none;\n      font-size: 11px;\n      color: #475569;\n      border: 1px dashed #94a3b8;\n      padding: 1px 6px;\n      border-radius: 4px;\n      margin-left: 6px;\n      font-weight: 500;\n    }\n    .pnote {\n      border-top: 1px solid #e2ecf2;\n      background: #f8fcff;\n      padding: 12px 18px;\n      display: flex;\n      align-items: center;\n      gap: 12px;\n      flex-wrap: wrap;\n    }\n    .pnote-main {\n      flex: 1;\n      min-width: 220px;\n    }\n    .pnote-head {\n      display: flex;\n      align-items: center;\n      gap: 7px;\n      flex-wrap: wrap;\n      margin-bottom: 2px;\n    }\n    .pnote-head b {\n      color: var(--c);\n      font-size: 13px;\n    }\n    .pnote-dots {\n      display: inline-flex;\n      gap: 4px;\n      margin-left: 4px;\n    }\n    .pnote-dots button {\n      width: 20px;\n      height: 20px;\n      padding: 0;\n      border-radius: 50%;\n      font: 600 11px/1 Arial;\n      border: 1px solid #b8d7e8;\n      color: #2f6e8d;\n      background: #fff;\n    }\n    .pnote-dots button.on {\n      background: var(--c);\n      border-color: var(--c);\n      color: #fff;\n    }\n    .pnote-dots button.done {\n      border-color: #8ecdc1;\n      color: #0a6f5d;\n    }\n    .pnote-dots button.done.on {\n      background: #0a7a67;\n      border-color: #0a7a67;\n      color: #fff;\n    }\n    .pnote-text {\n      font-size: 13px;\n      color: #36495b;\n      line-height: 1.5;\n    }\n    .pnote-acts {\n      display: flex;\n      align-items: center;\n      gap: 7px;\n      margin-left: auto;\n    }\n    .pnote-acts button {\n      padding: 5px 10px;\n      font-size: 12px;\n      border-radius: 8px;\n    }\n    .pnote-acts .confirmed {\n      background: #e6f7f2;\n      border-color: #9ed7c7;\n      color: #0a6f5d;\n      font-weight: 600;\n    }\n    .pnote-acts .pending-btn {\n      background: #e3f4fc;\n      border-color: #8bc7e3;\n      color: var(--c);\n      font-weight: 600;\n    }\n    @container (max-width: 610px) {\n      .prow-head,\n      .prow {\n        grid-template-columns: 64px 1fr 78px 84px;\n        font-size: 12px;\n      }\n      .prow-head span:nth-child(3),\n      .prow .prow-user {\n        display: none;\n      }\n      .pfacts {\n        grid-template-columns: repeat(2, 1fr);\n      }\n      .pstage {\n        padding: 12px;\n      }\n      .pcanvas {\n        padding: 14px;\n      }\n    }\n\n    /* ===== Scenario 6: 代码仓库讲解（石墨灰蓝主题） ===== */\n    body:has(.repo) {\n      --c: #364152 !important;\n      --p: #eceff4 !important;\n    }\n    body:has(.repo) .side {\n      padding: 20px 20px;\n      gap: 12px;\n    }\n    body:has(.repo) .side h2 {\n      font-size: 22px;\n    }\n    .rtree {\n      display: grid;\n      gap: 2px;\n      margin-top: 4px;\n    }\n    .rtree-dir {\n      font: 600 11px/1.4 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;\n      color: #6b788a;\n      padding: 6px 6px 2px;\n      display: flex;\n      align-items: center;\n      justify-content: space-between;\n    }\n    .rtree-dir span {\n      font-family: 'PingFang SC', 'Microsoft Yahei', sans-serif;\n      font-weight: 500;\n      color: #8a97a8;\n    }\n    .rtree button {\n      border: 0;\n      background: transparent;\n      display: flex;\n      align-items: center;\n      gap: 7px;\n      padding: 5px 8px 5px 14px;\n      border-radius: 8px;\n      font: 500 12.5px/1.4 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;\n      color: #344054;\n      text-align: left;\n    }\n    .rtree button:hover {\n      background: #f1f4f8;\n      color: #111827;\n    }\n    .rtree button.sel {\n      background: #e4e9f0;\n      color: #111827;\n      font-weight: 700;\n    }\n    .rtree button.inpath {\n      color: #036c9c;\n    }\n    .rtree button.dim {\n      opacity: 0.45;\n    }\n    .rtree .rstep {\n      margin-left: auto;\n      min-width: 18px;\n      height: 18px;\n      padding: 0 5px;\n      border-radius: 99px;\n      background: #364152;\n      color: #fff;\n      font: 600 10.5px/18px Arial;\n      text-align: center;\n    }\n    .rtree button.sel .rstep {\n      background: #036c9c;\n    }\n    .repo {\n      padding: 0;\n      display: flex;\n      flex-direction: column;\n      flex: 1;\n      box-shadow: 0 8px 24px #1d293912;\n      font-variant-numeric: tabular-nums;\n    }\n    .rbar {\n      display: flex;\n      align-items: center;\n      gap: 8px;\n      padding: 12px 18px;\n      border-bottom: 1px solid #e4e8ee;\n      background: #fff;\n      flex-wrap: wrap;\n    }\n    .rbar-id {\n      display: flex;\n      align-items: center;\n      gap: 8px;\n      min-width: 0;\n    }\n    .rbar-id strong {\n      font: 700 14.5px/1.3 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;\n      color: #172b39;\n    }\n    .rbar-meta {\n      font-size: 12px;\n      color: #5b6879;\n      background: #f0f3f7;\n      padding: 2px 8px;\n      border-radius: 6px;\n    }\n    .rbar-tools {\n      margin-left: auto;\n      display: flex;\n      align-items: center;\n      gap: 6px;\n      flex-wrap: wrap;\n    }\n    .rbar-btn {\n      padding: 5px 10px;\n      font-size: 12px;\n      border-radius: 8px;\n      background: #f0f3f7;\n      border-color: transparent;\n      color: #364152;\n      font-weight: 600;\n    }\n    .rbar-btn:hover {\n      border-color: #9aa6b5;\n      color: #172b39;\n    }\n    .rstage {\n      flex: 1;\n      background: #f6f8fa;\n      padding: 15px 18px;\n      display: flex;\n      flex-direction: column;\n      gap: 10px;\n      min-height: 365px;\n    }\n    .rlegend {\n      display: flex;\n      align-items: center;\n      gap: 14px;\n      font-size: 12px;\n      color: #596778;\n      flex-wrap: wrap;\n    }\n    .rlegend i {\n      display: inline-block;\n      width: 9px;\n      height: 9px;\n      border-radius: 3px;\n      margin-right: 5px;\n      vertical-align: middle;\n    }\n    .rlayers {\n      display: grid;\n      gap: 9px;\n      flex: 1;\n    }\n    .rlayer {\n      display: grid;\n      grid-template-columns: 96px 1fr;\n      gap: 10px;\n      align-items: stretch;\n      background: #fff;\n      border: 1px solid #e2e7ee;\n      border-radius: 11px;\n      padding: 10px 12px;\n    }\n    .rlayer-lbl {\n      display: flex;\n      flex-direction: column;\n      justify-content: center;\n      border-right: 1px solid #ebeff4;\n      padding-right: 10px;\n    }\n    .rlayer-lbl b {\n      font-size: 12.5px;\n      color: #243447;\n    }\n    .rlayer-lbl small {\n      font: 500 11px/1.3 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;\n      color: #7c8999;\n      margin-top: 2px;\n    }\n    .rmods {\n      display: grid;\n      grid-template-columns: repeat(2, 1fr);\n      gap: 8px;\n    }\n    .rmod {\n      position: relative;\n      text-align: left;\n      padding: 9px 11px;\n      border-radius: 9px;\n      border: 1px solid #dce3ec;\n      background: #fcfdfe;\n      display: flex;\n      flex-direction: column;\n      gap: 3px;\n      transition: border-color 0.14s ease, box-shadow 0.14s ease, opacity 0.14s ease;\n    }\n    .rmod:hover {\n      border-color: #66758a;\n      color: inherit;\n    }\n    .rmod-top {\n      display: flex;\n      align-items: center;\n      gap: 6px;\n    }\n    .rmod-file {\n      font: 600 12.5px/1.3 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;\n      color: #172b39;\n    }\n    .rmod-desc {\n      font-size: 12px;\n      color: #5b697a;\n      line-height: 1.4;\n    }\n    .rmod-rel {\n      margin-left: auto;\n      font-size: 10.5px;\n      font-weight: 600;\n      padding: 1px 6px;\n      border-radius: 99px;\n      white-space: nowrap;\n    }\n    .rmod.sel {\n      background: #364152;\n      border-color: #364152;\n      color: #fff;\n      box-shadow: 0 4px 12px #1d293929;\n    }\n    .rmod.sel .rmod-file {\n      color: #fff;\n    }\n    .rmod.sel .rmod-desc {\n      color: #d4dce6;\n    }\n    .rmod.caller {\n      border-color: #46a895;\n      background: #f1fbf8;\n    }\n    .rmod.caller .rmod-rel {\n      background: #d8f3ec;\n      color: #086b59;\n    }\n    .rmod.dep {\n      border-color: #5ba4c9;\n      background: #f1f9fd;\n    }\n    .rmod.dep .rmod-rel {\n      background: #d7eef9;\n      color: #03608c;\n    }\n    .rmod.dim {\n      opacity: 0.36;\n    }\n    .rmod-step {\n      display: inline-flex;\n      align-items: center;\n      justify-content: center;\n      width: 18px;\n      height: 18px;\n      border-radius: 50%;\n      background: #036c9c;\n      color: #fff;\n      font: 700 11px/1 Arial;\n      flex-shrink: 0;\n    }\n    .rmod.sel .rmod-step {\n      background: #7dd3fc;\n      color: #102a43;\n    }\n\n    /* Code Walkthrough View */\n    .rwalk-steps {\n      display: flex;\n      gap: 6px;\n      flex-wrap: wrap;\n    }\n    .rwalk-steps button {\n      padding: 5px 10px;\n      font-size: 12px;\n      border-radius: 8px;\n      display: inline-flex;\n      align-items: center;\n      gap: 6px;\n      background: #fff;\n    }\n    .rwalk-steps button.on {\n      background: #364152;\n      border-color: #364152;\n      color: #fff;\n      font-weight: 600;\n    }\n    .rwalk-steps i {\n      font: 700 10.5px/16px Arial;\n      width: 16px;\n      height: 16px;\n      border-radius: 50%;\n      background: #e6ebf2;\n      color: #364152;\n      text-align: center;\n    }\n    .rwalk-steps button.on i {\n      background: #7dd3fc;\n      color: #102a43;\n    }\n    .rcode-card {\n      background: #17212e;\n      color: #e4ecf5;\n      border-radius: 11px;\n      overflow: hidden;\n      border: 1px solid #273548;\n    }\n    .rcode-head {\n      display: flex;\n      align-items: center;\n      justify-content: space-between;\n      gap: 8px;\n      padding: 9px 14px;\n      background: #1f2b3b;\n      border-bottom: 1px solid #2c3a4f;\n      font: 600 12px/1.3 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;\n      color: #cbd7e6;\n      flex-wrap: wrap;\n    }\n    .rcode-head span {\n      font-family: 'PingFang SC', 'Microsoft Yahei', sans-serif;\n      font-weight: 500;\n      color: #9bb0c7;\n    }\n    .rcode-body {\n      padding: 11px 0;\n      overflow-x: auto;\n      font: 12.5px/1.65 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;\n    }\n    .rcode-line {\n      display: grid;\n      grid-template-columns: 38px 1fr;\n      padding: 1px 14px 1px 8px;\n      white-space: pre;\n    }\n    .rcode-line.hi {\n      background: #233c54;\n      border-left: 3px solid #67c8f5;\n      padding-left: 5px;\n    }\n    .rcode-ln {\n      color: #6c8098;\n      text-align: right;\n      padding-right: 12px;\n      user-select: none;\n    }\n    .rcode-note {\n      display: grid;\n      grid-template-columns: 1fr 1fr;\n      gap: 10px;\n    }\n    .rcode-box {\n      background: #fff;\n      border: 1px solid #e2e7ee;\n      border-radius: 10px;\n      padding: 10px 13px;\n      font-size: 12.5px;\n      color: #36495b;\n    }\n    .rcode-box b {\n      display: block;\n      font-size: 12px;\n      color: #172b39;\n      margin-bottom: 3px;\n    }\n    .rfoot {\n      border-top: 1px solid #e4e8ee;\n      background: #fafbfd;\n      padding: 11px 18px;\n      display: flex;\n      align-items: center;\n      gap: 10px;\n      flex-wrap: wrap;\n    }\n    .rfoot-main {\n      flex: 1;\n      min-width: 220px;\n    }\n    .rfoot-title {\n      display: flex;\n      align-items: center;\n      gap: 8px;\n      flex-wrap: wrap;\n    }\n    .rfoot-title code {\n      font: 700 12.5px/1.3 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;\n      color: #172b39;\n    }\n    .rfoot-title span {\n      font-size: 12.5px;\n      color: #4f6073;\n    }\n    .rfoot-links {\n      display: flex;\n      align-items: center;\n      gap: 6px;\n      flex-wrap: wrap;\n      margin-top: 5px;\n      font-size: 12px;\n      color: #6b788a;\n    }\n    .rfoot-links button {\n      padding: 2px 8px;\n      font: 500 11.5px/1.4 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;\n      border-radius: 6px;\n    }\n    .rfoot-links button.up {\n      background: #edf9f5;\n      border-color: #a9ded0;\n      color: #086b59;\n    }\n    .rfoot-links button.dn {\n      background: #edf7fc;\n      border-color: #a9d6ec;\n      color: #03608c;\n    }\n    .rfoot-cta {\n      padding: 6px 12px;\n      font-size: 12px;\n      border-radius: 8px;\n      background: #364152;\n      border-color: #364152;\n      color: #fff;\n      font-weight: 600;\n      margin-left: auto;\n    }\n    .rfoot-cta:hover {\n      background: #232d3b;\n      border-color: #232d3b;\n      color: #fff;\n    }\n    @container (max-width: 610px) {\n      .rlayer {\n        grid-template-columns: 1fr;\n        gap: 7px;\n      }\n      .rlayer-lbl {\n        border-right: 0;\n        border-bottom: 1px solid #ebeff4;\n        padding: 0 0 5px;\n        flex-direction: row;\n        justify-content: space-between;\n        align-items: center;\n      }\n      .rmods,\n      .rcode-note {\n        grid-template-columns: 1fr;\n      }\n    }\n\n    /* ===== Dark Mode (synced from DSH host) ===== */\n    html[data-theme='dark'] body {\n      background: #10151c;\n      color: #ecf2f8;\n      --line: #2a3646;\n      --p: #14242b !important;\n    }\n    html[data-theme='dark'] header,\n    html[data-theme='dark'] .work,\n    html[data-theme='dark'] .screen,\n    html[data-theme='dark'] dialog,\n    html[data-theme='dark'] .pbar,\n    html[data-theme='dark'] .pcanvas,\n    html[data-theme='dark'] .rbar,\n    html[data-theme='dark'] .rlayer,\n    html[data-theme='dark'] .rcode-box,\n    html[data-theme='dark'] .svc {\n      background: #171e27;\n      border-color: #2a3646;\n      color: #ecf2f8;\n    }\n    html[data-theme='dark'] button,\n    html[data-theme='dark'] input,\n    html[data-theme='dark'] textarea,\n    html[data-theme='dark'] select {\n      background: #1c2530;\n      border-color: #313f52;\n      color: #e6eef7;\n    }\n    html[data-theme='dark'] .plain {\n      background: transparent;\n      border-color: transparent;\n      color: #9bb0c4;\n    }\n    html[data-theme='dark'] .menu button.active,\n    html[data-theme='dark'] .menu button:hover {\n      background: #1f2e3b;\n      color: #ecf2f8;\n    }\n    html[data-theme='dark'] small,\n    html[data-theme='dark'] .sub,\n    html[data-theme='dark'] .side p,\n    html[data-theme='dark'] .rhead,\n    html[data-theme='dark'] .rmod-desc,\n    html[data-theme='dark'] .pnote-text,\n    html[data-theme='dark'] .speak {\n      color: #98abc0;\n    }\n    html[data-theme='dark'] .studio {\n      background-color: #131b24 !important;\n      background-image: radial-gradient(#ffffff16 0.9px, transparent 1px);\n    }\n    html[data-theme='dark'] .pstage,\n    html[data-theme='dark'] .rstage,\n    html[data-theme='dark'] .network {\n      background: #121922;\n    }\n    html[data-theme='dark'] .pnote,\n    html[data-theme='dark'] .rfoot,\n    html[data-theme='dark'] .period,\n    html[data-theme='dark'] .pseg-side,\n    html[data-theme='dark'] .pseg,\n    html[data-theme='dark'] .rhead,\n    html[data-theme='dark'] .prow-head,\n    html[data-theme='dark'] .pfacts,\n    html[data-theme='dark'] .pflow-step,\n    html[data-theme='dark'] .signal,\n    html[data-theme='dark'] .balance {\n      background: #1c2530;\n      border-color: #2a3646;\n      color: #dce7f2;\n    }\n    html[data-theme='dark'] .rmod,\n    html[data-theme='dark'] .pbox {\n      background: #1b2430;\n      border-color: #2d3a4b;\n      color: #e4eef8;\n    }\n    html[data-theme='dark'] .rmod-file,\n    html[data-theme='dark'] .pbar-title strong,\n    html[data-theme='dark'] .rbar-id strong,\n    html[data-theme='dark'] .papp-head h4,\n    html[data-theme='dark'] .prow-title,\n    html[data-theme='dark'] .pfacts b,\n    html[data-theme='dark'] .pflow-step b,\n    html[data-theme='dark'] .rlayer-lbl b,\n    html[data-theme='dark'] .rcode-box b,\n    html[data-theme='dark'] .rfoot-title code {\n      color: #edf3f9;\n    }\n    html[data-theme='dark'] .rline:hover,\n    html[data-theme='dark'] .prow:hover,\n    html[data-theme='dark'] .pnav button:hover,\n    html[data-theme='dark'] .rtree button:hover {\n      background: #212c3a;\n    }\n    html[data-theme='dark'] .pnav .chosen,\n    html[data-theme='dark'] .chapters .chosen,\n    html[data-theme='dark'] .rtree button.sel,\n    html[data-theme='dark'] .steps .current,\n    html[data-theme='dark'] .period button.active,\n    html[data-theme='dark'] .pseg-side button.active,\n    html[data-theme='dark'] .pseg button.on {\n      background: #253547;\n      color: #7dd3fc;\n    }\n    html[data-theme='dark'] .pstage.wireframe .pcanvas,\n    html[data-theme='dark'] .pstage.wireframe .prow-head,\n    html[data-theme='dark'] .pstage.wireframe .pfacts,\n    html[data-theme='dark'] .pstage.wireframe .pflow-step,\n    html[data-theme='dark'] .pstage.wireframe .palert {\n      background: #18212b;\n      border-color: #506278;\n      color: #cbd7e6;\n    }\n  \u003c/style>\n  \u003cheader>\n    \u003cnav>\n      \u003csvg width=\"32\" height=\"34\" viewBox=\"0 0 32 34\">\n        \u003crect x=\"2\" y=\"5\" width=\"23\" height=\"27\" rx=\"5\" fill=\"#91cfc7\" transform=\"rotate(-9 14 18)\" />\n        \u003crect x=\"7\" y=\"2\" width=\"23\" height=\"28\" rx=\"5\" fill=\"#087a69\" />\n        \u003cpath d=\"M13 10h11m-11 6h11m-11 6h6\" stroke=\"white\" stroke-width=\"2.4\" stroke-linecap=\"round\" />\u003c/svg\n      >\u003cb>活页灵感中心\u003c/b>\u003csmall>内置示例\u003c/small\n      >\u003cbutton class=\"right plain\" id=\"guide\" onclick=\"guide()\">使用指南\u003c/button>\n    \u003c/nav>\n  \u003c/header>\n  \u003cbutton id=\"exit-view\" onclick=\"document.body.classList.remove('expandView')\">退出放映\u003c/button>\n  \u003cmain>\n    \u003cdiv class=\"hero row\">\n      \u003ch1>把 AI 的回答变成什么？\u003c/h1>\n      \u003csmall class=\"right\">选一个场景，直接动手试试\u003c/small>\n    \u003c/div>\n    \u003cdiv class=\"menu\">\u003c/div>\n    \u003cdiv class=\"work\">\n      \u003cdiv class=\"side\">\n        \u003cdiv id=\"title\">\u003c/div>\n        \u003csection id=\"controls\">\u003c/section>\n        \u003cdiv class=\"actions\">\n          \u003cbutton class=\"main\" onclick=\"createPage()\">用这个模板创建\u003c/button\n          >\u003cbutton class=\"plain\" onclick=\"reset()\">恢复示例\u003c/button>\n        \u003c/div>\n      \u003c/div>\n      \u003csection class=\"studio\">\n        \u003cdiv class=\"row tools\">\n          \u003cb>●　现场试玩\u003c/b>\u003csmall id=\"badge\">\u003c/small\n          >\u003cbutton class=\"plain right\" onclick=\"full()\">⛶　全屏预览\u003c/button>\n        \u003c/div>\n        \u003cdiv class=\"view\">\u003c/div>\n      \u003c/section>\n    \u003c/div>\n    \u003cdiv class=\"foot row\">\n      \u003csmall>试玩数据仅在本页处理，刷新后重置。创建时可先检查并修改指令。\u003c/small\n      >\u003cbutton class=\"plain right\" onclick=\"createPage(true)\">写下自己的想法 ＋\u003c/button>\n    \u003c/div>\n  \u003c/main>\n  \u003cdialog>\n    \u003cdiv class=\"row\">\n      \u003ch2 id=\"dt\">\u003c/h2>\n      \u003cbutton class=\"plain right\" onclick=\"$('dialog').close()\">关闭\u003c/button>\n    \u003c/div>\n    \u003cdiv id=\"db\">\u003c/div>\n  \u003c/dialog>\n  \u003cdiv id=\"help\" hidden>\u003c/div>\n  \u003cscript>\n    const $ = (s) => document.querySelector(s),\n      esc = (t) =>\n        String(t)\n          .replaceAll('&', '&amp;')\n          .replaceAll('\u003c', '&lt;')\n          .replaceAll('>', '&gt;')\n          .replaceAll('\"', '&quot;')\n    const scenes = [\n      [\n        'Excel 数据驾驶舱',\n        '#097c69',\n        '#e0f4ed',\n        '切换日报与月报，点击趋势图中的柱子查看对应日期的业绩。',\n        '支持 Excel 日期、机构、目标、实际四列粘贴，按日期或月份汇总，切换经营日报与月报。仅有月份时只显示月报。提供日环比、趋势图、点击柱子查看当日、同名合并、达标筛选、排序、明细与简报。用环图显示整体达成率，用条形图显示各机构达成率和正负差额。分别展示净差额和未达标机构缺口总额',\n      ],\n      [\n        '交互式 PPT',\n        '#315bd1',\n        '#e4ecff',\n        '华南区经营复盘，7 页演示。按 ← → 翻页，按 F 全屏。',\n        '生成 7 页可全屏经营复盘，含封面、环图、趋势折线、机构排名、差额瀑布图、日均试算和行动计划，支持动效、键盘翻页、独立演讲备注和主题切换',\n      ],\n      [\n        '需求原型图',\n        '#036c9c',\n        '#e3f4fc',\n        '把想法先画成可点击的页面原型，和业务边点边对齐字段、流程与异常情况。',\n        '生成用于前期需求沟通的可交互原型图，含列表、详情审批、新建表单多页联动，支持线框图与高保真切换、桌面与窄屏预览、常规/空状态/预警态切换、页面内需求批注与确认状态标记，并支持导出需求纪要',\n      ],\n      [\n        '系统架构地图',\n        '#764ab6',\n        '#efe8ff',\n        '一笔订单经过哪些服务？选一条调用链，逐步追踪请求，点节点查看职责。',\n        '绘制可交互的模块依赖图，按业务路径逐步演示调用顺序，展示各模块职责',\n      ],\n      [\n        '方案推演沙盘',\n        '#ae581b',\n        '#ffeddc',\n        '试试增加两位开发或测试，对比工期和成本，再选一套合适的方案。',\n        '按给定公式联动测算人力成本和工期，支持保存基线和差值对比',\n      ],\n      [\n        '代码仓库讲解',\n        '#364152',\n        '#eceff4',\n        '点选目录或功能链路，看清模块分层、上下游影响范围和关键代码逻辑。',\n        '读取指定代码仓库并生成可交互架构与功能讲解活页，含左侧目录树、按功能链路高亮执行顺序、四层模块依赖与影响面分析、关键代码片段走读与改动注意事项，并支持导出 Markdown 仓库导览',\n      ],\n    ]\n    const paths = [\n      'M6 43V9H49V43Z M6 18H49 M15 36V29 M25 36V23 M35 36V26 M44 36V21',\n      'M6 8H52V37H6Z M29 37V46 M18 46H40 M24 16L36 23 24 30Z',\n      'M8 9H54V42H8Z M8 17H54 M22 17V42 M13 24H17 M13 30H17 M28 24H48 M28 31H48 M28 37H39',\n      'M22 4H38V15H22Z M30 15V23 M10 32V23H50V32 M30 23V32 M3 32H17V43H3Z M23 32H37V43H23Z M43 32H57V43H43Z',\n      'M5 14H55 M5 26H55 M5 39H55 M15 9V19H22V9Z M38 21V31H45V21Z M23 34V44H30V34Z',\n      'M8 12H24L29 17H54V42H8Z M24 26L18 31L24 36 M38 26L44 31L38 36 M33 24L29 38',\n    ]\n    let k = 0,\n      st = [],\n      s\n    function initial(i) {\n      return [\n        {\n          rows: [\n            ['A机构', 320, 372],\n            ['B机构', 420, 365],\n            ['C机构', 300, 284],\n            ['D机构', 270, 216],\n            ['E机构', 220, 242],\n          ],\n          filter: 0,\n          pick: -1,\n          order: 0,\n          mode: 0,\n        },\n        deckData(),\n        protoData(),\n        { route: 0, step: 2, pick: 2 },\n        { v: [80, 8, 2, 1200], base: [80, 6, 2, 1200] },\n        repoData(),\n      ][i]\n    }\n    function mountHelp(host) {\n      const root = host.attachShadow({ mode: 'open' })\n      root.innerHTML = \"\\u003cstyle>\\n      :host {\\n        --bg: #f7f9fb;\\n        --card: #ffffff;\\n        --soft: #f0f4f7;\\n        --ink: #172b39;\\n        --ink2: #4a5e70;\\n        --muted: #687b8d;\\n        --line: #dde6eb;\\n        --c: #067b68;\\n        --c-soft: #e3f6ef;\\n        --blue: #036c9c;\\n        --blue-soft: #e4f4fc;\\n        --amber: #94520c;\\n        --amber-soft: #fef6ea;\\n        --mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;\\n        --sans: 'PingFang SC', 'Microsoft Yahei', -apple-system, BlinkMacSystemFont, sans-serif;\\n      }\\n      html[data-theme='dark'],\\n      :host([data-theme='dark']) {\\n        --bg: #10151c;\\n        --card: #171e27;\\n        --soft: #202935;\\n        --ink: #ecf2f8;\\n        --ink2: #a5b5c6;\\n        --muted: #7d8fa2;\\n        --line: #283443;\\n        --c: #20b496;\\n        --c-soft: rgba(32, 180, 150, 0.16);\\n        --blue: #45b3e5;\\n        --blue-soft: rgba(69, 179, 229, 0.16);\\n        --amber: #f2b458;\\n        --amber-soft: rgba(242, 180, 88, 0.14);\\n      }\\n      html[data-theme='dark'] code,\\n      :host([data-theme='dark']) code {\\n        color: #cfe4f5;\\n      }\\n      html[data-theme='dark'] .warn-card,\\n      :host([data-theme='dark']) .warn-card {\\n        border-color: rgba(242, 180, 88, 0.35);\\n      }\\n      html[data-theme='dark'] .warn-card h3,\\n      :host([data-theme='dark']) .warn-card h3 {\\n        color: #f6c779;\\n      }\\n      html[data-theme='dark'] .prompt-row,\\n      :host([data-theme='dark']) .prompt-row {\\n        border-color: #283443;\\n      }\\n      * {\\n        box-sizing: border-box;\\n      }\\n      :host { display:block;\\n        margin: 0;\\n        background: var(--bg);\\n        color: var(--ink);\\n        font: 14px/1.68 var(--sans);\\n        -webkit-font-smoothing: antialiased;\\n      }\\n      .wrap {\\n        width: min(1040px, 94%);\\n        margin: 0 auto;\\n        padding: 28px 0 44px;\\n      }\\n      h1,\\n      h2,\\n      h3,\\n      p {\\n        margin: 0;\\n      }\\n      code {\\n        font-family: var(--mono);\\n        font-size: 12.5px;\\n        background: var(--soft);\\n        color: #163247;\\n        padding: 1.5px 6px;\\n        border-radius: 6px;\\n      }\\n      .top {\\n        display: flex;\\n        align-items: flex-end;\\n        justify-content: space-between;\\n        gap: 16px;\\n        flex-wrap: wrap;\\n        margin-bottom: 18px;\\n      }\\n      .top h1 {\\n        font-size: 26px;\\n        letter-spacing: -0.6px;\\n        line-height: 1.25;\\n      }\\n      .top p {\\n        margin-top: 6px;\\n        color: var(--ink2);\\n        font-size: 14px;\\n      }\\n      .quick-cmd {\\n        display: inline-flex;\\n        align-items: center;\\n        gap: 8px;\\n        background: var(--card);\\n        border: 1px solid var(--line);\\n        border-radius: 11px;\\n        padding: 7px 10px 7px 13px;\\n        font-size: 13px;\\n        color: var(--ink2);\\n      }\\n      .quick-cmd code {\\n        background: var(--c-soft);\\n        color: var(--c);\\n        font-weight: 600;\\n      }\\n      .quick-cmd button {\\n        border: 1px solid var(--line);\\n        background: var(--bg);\\n        color: var(--ink);\\n        font: 600 12px/1 var(--sans);\\n        padding: 6px 10px;\\n        border-radius: 7px;\\n        cursor: pointer;\\n      }\\n      .quick-cmd button:hover {\\n        border-color: var(--c);\\n        color: var(--c);\\n      }\\n      .quick-cmd button.done {\\n        background: var(--c);\\n        border-color: var(--c);\\n        color: #fff;\\n      }\\n      .nav {\\n        display: flex;\\n        gap: 8px;\\n        flex-wrap: wrap;\\n        margin-bottom: 22px;\\n        padding-bottom: 16px;\\n        border-bottom: 1px solid var(--line);\\n      }\\n      .nav a {\\n        text-decoration: none;\\n        font-size: 13px;\\n        font-weight: 600;\\n        color: var(--ink2);\\n        background: var(--card);\\n        border: 1px solid var(--line);\\n        padding: 6px 13px;\\n        border-radius: 99px;\\n      }\\n      .nav a:hover,\\n      .nav a.on {\\n        border-color: var(--c);\\n        background: var(--c-soft);\\n        color: var(--c);\\n      }\\n      .sec {\\n        margin-bottom: 26px;\\n        scroll-margin-top: 18px;\\n      }\\n      .sec-head {\\n        display: flex;\\n        align-items: baseline;\\n        justify-content: space-between;\\n        gap: 12px;\\n        margin-bottom: 12px;\\n        flex-wrap: wrap;\\n      }\\n      .sec h2 {\\n        font-size: 18px;\\n        letter-spacing: -0.3px;\\n      }\\n      .sec-tip {\\n        font-size: 12.5px;\\n        color: var(--muted);\\n      }\\n      .grid-3 {\\n        display: grid;\\n        grid-template-columns: repeat(3, minmax(0, 1fr));\\n        gap: 12px;\\n      }\\n      .grid-2 {\\n        display: grid;\\n        grid-template-columns: repeat(2, minmax(0, 1fr));\\n        gap: 12px;\\n      }\\n      .card {\\n        background: var(--card);\\n        border: 1px solid var(--line);\\n        border-radius: 14px;\\n        padding: 16px 18px;\\n      }\\n      .card h3 {\\n        font-size: 14.5px;\\n        margin-bottom: 6px;\\n        display: flex;\\n        align-items: center;\\n        gap: 7px;\\n      }\\n      .card p {\\n        font-size: 13px;\\n        color: var(--ink2);\\n        line-height: 1.65;\\n      }\\n      .card ul {\\n        margin: 8px 0 0;\\n        padding-left: 18px;\\n        color: var(--ink2);\\n        font-size: 13px;\\n      }\\n      .card li + li {\\n        margin-top: 5px;\\n      }\\n      .dot {\\n        width: 7px;\\n        height: 7px;\\n        border-radius: 50%;\\n        background: var(--c);\\n        flex: none;\\n      }\\n      .dot.blue {\\n        background: var(--blue);\\n      }\\n      .dot.amber {\\n        background: var(--amber);\\n      }\\n      .warn-card {\\n        background: var(--amber-soft);\\n        border-color: #ecd6b6;\\n      }\\n      .warn-card h3 {\\n        color: #784208;\\n      }\\n      .prompt-box {\\n        margin-top: 12px;\\n        background: var(--card);\\n        border: 1px solid var(--line);\\n        border-radius: 14px;\\n        padding: 14px 16px;\\n      }\\n      .prompt-box-head {\\n        display: flex;\\n        align-items: center;\\n        justify-content: space-between;\\n        gap: 10px;\\n        margin-bottom: 10px;\\n        flex-wrap: wrap;\\n      }\\n      .prompt-box-head b {\\n        font-size: 13.5px;\\n      }\\n      .prompt-box-head span {\\n        font-size: 12px;\\n        color: var(--muted);\\n      }\\n      .prompt-list {\\n        display: grid;\\n        gap: 8px;\\n      }\\n      .prompt-row {\\n        display: flex;\\n        align-items: center;\\n        gap: 10px;\\n        padding: 9px 12px;\\n        border-radius: 10px;\\n        background: var(--bg);\\n        border: 1px solid #e6edf1;\\n      }\\n      .prompt-tag {\\n        flex: none;\\n        font-size: 11.5px;\\n        font-weight: 600;\\n        color: var(--c);\\n        background: var(--c-soft);\\n        padding: 2px 8px;\\n        border-radius: 6px;\\n      }\\n      .prompt-text {\\n        flex: 1;\\n        min-width: 0;\\n        font: 12.5px/1.5 var(--mono);\\n        color: var(--ink);\\n        overflow-wrap: anywhere;\\n      }\\n      .copy-btn {\\n        flex: none;\\n        border: 1px solid var(--line);\\n        background: var(--card);\\n        color: var(--ink);\\n        font: 600 12px/1 var(--sans);\\n        padding: 6px 11px;\\n        border-radius: 8px;\\n        cursor: pointer;\\n      }\\n      .copy-btn:hover {\\n        border-color: var(--c);\\n        color: var(--c);\\n      }\\n      .copy-btn.done {\\n        background: var(--c);\\n        border-color: var(--c);\\n        color: #fff;\\n      }\\n      .steps {\\n        display: grid;\\n        grid-template-columns: repeat(3, minmax(0, 1fr));\\n        gap: 12px;\\n        margin-bottom: 12px;\\n      }\\n      .step {\\n        background: var(--card);\\n        border: 1px solid var(--line);\\n        border-top: 3px solid var(--c);\\n        border-radius: 12px;\\n        padding: 14px 16px;\\n      }\\n      .step b {\\n        display: inline-block;\\n        font: 700 11.5px/1 var(--mono);\\n        color: var(--c);\\n        margin-bottom: 6px;\\n      }\\n      .step h3 {\\n        font-size: 14px;\\n        margin-bottom: 5px;\\n      }\\n      .step p {\\n        font-size: 13px;\\n        color: var(--ink2);\\n      }\\n      .specs {\\n        display: grid;\\n        grid-template-columns: repeat(4, minmax(0, 1fr));\\n        gap: 10px;\\n        margin-bottom: 14px;\\n      }\\n      .spec {\\n        background: var(--card);\\n        border: 1px solid var(--line);\\n        border-radius: 12px;\\n        padding: 12px 14px;\\n      }\\n      .spec small {\\n        display: block;\\n        font-size: 11.5px;\\n        color: var(--muted);\\n      }\\n      .spec b {\\n        display: block;\\n        margin-top: 3px;\\n        font: 700 15px/1.3 var(--mono);\\n        color: var(--ink);\\n      }\\n      .faq {\\n        background: var(--card);\\n        border: 1px solid var(--line);\\n        border-radius: 14px;\\n        overflow: hidden;\\n      }\\n      details {\\n        padding: 13px 18px;\\n        border-bottom: 1px solid var(--line);\\n      }\\n      details:last-child {\\n        border-bottom: 0;\\n      }\\n      summary {\\n        cursor: pointer;\\n        list-style: none;\\n        display: flex;\\n        align-items: center;\\n        justify-content: space-between;\\n        gap: 12px;\\n        font-weight: 600;\\n        font-size: 13.5px;\\n      }\\n      summary::-webkit-details-marker {\\n        display: none;\\n      }\\n      summary::after {\\n        content: '+';\\n        font: 600 16px/1 var(--mono);\\n        color: var(--muted);\\n      }\\n      details[open] summary::after {\\n        content: '−';\\n        color: var(--c);\\n      }\\n      details p {\\n        margin-top: 8px;\\n        font-size: 13px;\\n        color: var(--ink2);\\n        line-height: 1.65;\\n      }\\n      footer {\\n        margin-top: 24px;\\n        padding-top: 14px;\\n        border-top: 1px solid var(--line);\\n        display: flex;\\n        align-items: center;\\n        justify-content: space-between;\\n        gap: 12px;\\n        flex-wrap: wrap;\\n        font-size: 12px;\\n        color: var(--muted);\\n      }\\n      @media (max-width: 820px) {\\n        .grid-3,\\n        .steps {\\n          grid-template-columns: 1fr;\\n        }\\n        .specs {\\n          grid-template-columns: repeat(2, minmax(0, 1fr));\\n        }\\n      }\\n      @media (max-width: 680px) {\\n        .grid-2 {\\n          grid-template-columns: 1fr;\\n        }\\n        .prompt-row {\\n          flex-wrap: wrap;\\n        }\\n        .copy-btn {\\n          margin-left: auto;\\n        }\\n      }\\n    \\u003c/style>\\n    \\u003cdiv class=\\\"wrap\\\">\\n      \\u003cdiv class=\\\"top\\\">\\n        \\u003ch1>活页使用指南\\u003c/h1>\\n        \\u003cdiv class=\\\"quick-cmd\\\">\\n          \\u003cspan>任意会话输入\\u003c/span>\\n          \\u003ccode>/livepage 你的想法\\u003c/code>\\n          \\u003cbutton type=\\\"button\\\" data-copy=\\\"/livepage \\\">复制前缀\\u003c/button>\\n        \\u003c/div>\\n      \\u003c/div>\\n\\n      \\u003cnav class=\\\"nav\\\" aria-label=\\\"指南导航\\\">\\n        \\u003ca href=\\\"#create\\\" class=\\\"on\\\">创建与改版\\u003c/a>\\n        \\u003ca href=\\\"#manage\\\">全局管理与回收站\\u003c/a>\\n        \\u003ca href=\\\"#dynamic\\\">动态数据与周报\\u003c/a>\\n        \\u003ca href=\\\"#share\\\">局域网分享\\u003c/a>\\n        \\u003ca href=\\\"#faq\\\">规格与常见疑问\\u003c/a>\\n      \\u003c/nav>\\n\\n      \\u003csection class=\\\"sec\\\" id=\\\"create\\\">\\n        \\u003cdiv class=\\\"sec-head\\\">\\n          \\u003ch2>创建与改版\\u003c/h2>\\n          \\u003cspan class=\\\"sec-tip\\\">需要参考样式时，可点右上角「返回灵感中心」直接试玩 6 类模板\\u003c/span>\\n        \\u003c/div>\\n        \\u003cdiv class=\\\"grid-3\\\">\\n          \\u003cdiv class=\\\"card\\\">\\n            \\u003ch3>\\u003ci class=\\\"dot\\\">\\u003c/i>三种创建入口\\u003c/h3>\\n            \\u003cp>在灵感中心选模板复制指令；点列表右上角「新建活页」；或在任意项目会话里直接发送 \\u003ccode>/livepage\\u003c/code> 加需求。\\u003c/p>\\n          \\u003c/div>\\n          \\u003cdiv class=\\\"card\\\">\\n            \\u003ch3>\\u003ci class=\\\"dot\\\">\\u003c/i>多版本自动留底\\u003c/h3>\\n            \\u003cp>同名活页按 V1、V2、V3 自动归组，绝不覆盖旧版。点详情顶栏「在 DSH 中修改」继续迭代，随时可切回旧版查看。\\u003c/p>\\n          \\u003c/div>\\n          \\u003cdiv class=\\\"card\\\">\\n            \\u003ch3>\\u003ci class=\\\"dot\\\">\\u003c/i>查看源码与离线导出\\u003c/h3>\\n            \\u003cp>每张活页都是自包含单文件 HTML。详情页支持直接查看或复制 HTML 源码，也可在「⋯」菜单导出文件离线打开。\\u003c/p>\\n          \\u003c/div>\\n        \\u003c/div>\\n\\n        \\u003cdiv class=\\\"prompt-box\\\">\\n          \\u003cdiv class=\\\"prompt-box-head\\\">\\n            \\u003cb>日常改版与轻量工具常用写法\\u003c/b>\\n            \\u003cspan>把样式、数据和交互要求写清楚，更容易一次到位\\u003c/span>\\n          \\u003c/div>\\n          \\u003cdiv class=\\\"prompt-list\\\">\\n            \\u003cdiv class=\\\"prompt-row\\\">\\n              \\u003cspan class=\\\"prompt-tag\\\">已有改版\\u003c/span>\\n              \\u003cspan class=\\\"prompt-text\\\">/livepage 基于已有活页继续修改，新增按状态筛选和手机窄屏适配，保留旧版本。\\u003c/span>\\n              \\u003cbutton type=\\\"button\\\" class=\\\"copy-btn\\\" data-copy=\\\"/livepage 基于已有活页继续修改，新增按状态筛选和手机窄屏适配，保留旧版本。\\\">复制\\u003c/button>\\n            \\u003c/div>\\n            \\u003cdiv class=\\\"prompt-row\\\">\\n              \\u003cspan class=\\\"prompt-tag\\\">速查工具\\u003c/span>\\n              \\u003cspan class=\\\"prompt-text\\\">/livepage 做一个「内部接口与错误码速查卡」，支持关键词高亮搜索和一键复制字段名，纯离线运行。\\u003c/span>\\n              \\u003cbutton type=\\\"button\\\" class=\\\"copy-btn\\\" data-copy=\\\"/livepage 做一个「内部接口与错误码速查卡」，支持关键词高亮搜索和一键复制字段名，纯离线运行。\\\">复制\\u003c/button>\\n            \\u003c/div>\\n            \\u003cdiv class=\\\"prompt-row\\\">\\n              \\u003cspan class=\\\"prompt-tag\\\">接数据文件\\u003c/span>\\n              \\u003cspan class=\\\"prompt-text\\\">/livepage 创建一个动态活页，读取全局目录下同名 .data.json 自动更新数据，刷新时保留我填的筛选和备注。\\u003c/span>\\n              \\u003cbutton type=\\\"button\\\" class=\\\"copy-btn\\\" data-copy=\\\"/livepage 创建一个动态活页，读取全局目录下同名 .data.json 自动更新数据，刷新时保留我填的筛选和备注。\\\">复制\\u003c/button>\\n            \\u003c/div>\\n          \\u003c/div>\\n        \\u003c/div>\\n      \\u003c/section>\\n\\n      \\u003csection class=\\\"sec\\\" id=\\\"manage\\\">\\n        \\u003cdiv class=\\\"sec-head\\\">\\n          \\u003ch2>全局管理与回收站\\u003c/h2>\\n        \\u003c/div>\\n        \\u003cdiv class=\\\"grid-2\\\">\\n          \\u003cdiv class=\\\"card\\\">\\n            \\u003ch3>\\u003ci class=\\\"dot\\\">\\u003c/i>统一全局目录，跨项目互通\\u003c/h3>\\n            \\u003cp>所有项目会话生成的活页统一保存在 \\u003ccode>~/.dsh/livepages\\u003c/code>（设置 \\u003ccode>LIVEPAGE_DIR\\u003c/code> 时以环境变量为准）。列表自动定时扫描新作品，无需先选工作区。\\u003c/p>\\n          \\u003c/div>\\n          \\u003cdiv class=\\\"card\\\">\\n            \\u003ch3>\\u003ci class=\\\"dot\\\">\\u003c/i>分类、收藏与示例管理\\u003c/h3>\\n            \\u003cp>点「管理分类」可新建、改名、排序或合并分类；AI 生成 HTML 时也可写入 \\u003ccode>livepage-category\\u003c/code> 元标签自动归类。内置示例可在「⋯」单独隐藏，并在「管理分类」恢复。\\u003c/p>\\n          \\u003c/div>\\n          \\u003cdiv class=\\\"card\\\">\\n            \\u003ch3>\\u003ci class=\\\"dot blue\\\">\\u003c/i>全局活页与本机导入的区别\\u003c/h3>\\n            \\u003cp>「导入 HTML」只保存在当前浏览器本地（单文件 ≤ 10 MiB），适合临时预览外部网页；不会写入全局目录，也不支持自动订阅全局 JSON 数据。\\u003c/p>\\n          \\u003c/div>\\n          \\u003cdiv class=\\\"card\\\">\\n            \\u003ch3>\\u003ci class=\\\"dot amber\\\">\\u003c/i>回收站保护与彻底删除\\u003c/h3>\\n            \\u003cp>点「移至回收站」经核对确认后会将该作品全部版本移出列表，可在顶部「回收站」一键还原。只有二次确认「彻底删除」才会永久清除回收记录中的 HTML 版本。\\u003c/p>\\n          \\u003c/div>\\n        \\u003c/div>\\n      \\u003c/section>\\n\\n      \\u003csection class=\\\"sec\\\" id=\\\"dynamic\\\">\\n        \\u003cdiv class=\\\"sec-head\\\">\\n          \\u003ch2>动态数据与工作周报\\u003c/h2>\\n        \\u003c/div>\\n        \\u003cdiv class=\\\"grid-2\\\">\\n          \\u003cdiv class=\\\"card\\\">\\n            \\u003ch3>\\u003ci class=\\\"dot\\\">\\u003c/i>动态数据订阅（先信任，再更新）\\u003c/h3>\\n            \\u003cul>\\n              \\u003cli>\\u003cstrong>全局 JSON 数据源\\u003c/strong>：读取全局目录下 \\u003ccode>&lt;作品名&gt;.data.json\\u003c/code>（≤ 256 KiB），约每 2.5 秒刷新；写入异常时保留上次有效画面。\\u003c/li>\\n              \\u003cli>\\u003cstrong>会话编辑摘要\\u003c/strong>：只读汇总全部未归档会话的文件编辑行数与文档改动，不向页面传对话正文或文件路径。\\u003c/li>\\n              \\u003cli>\\u003cstrong>版本信任机制\\u003c/strong>：自建动态页首次打开需手动点「信任此版本并更新」，改版或改数据源后重新确认，随时可暂停或撤销。\\u003c/li>\\n            \\u003c/ul>\\n          \\u003c/div>\\n          \\u003cdiv class=\\\"card\\\">\\n            \\u003ch3>\\u003ci class=\\\"dot blue\\\">\\u003c/i>内置「工作统计」与「工作周报」\\u003c/h3>\\n            \\u003cul>\\n              \\u003cli>\\u003cstrong>工作统计\\u003c/strong>：打开即汇总全部未归档会话的文件新增、改写、删除及文档变更，支持今天、3 / 7 / 14 / 30 天切换。\\u003c/li>\\n              \\u003cli>\\u003cstrong>工作周报\\u003c/strong>：点「整理本周会话」可先核对预选摘录与当前默认模型，再确认发送生成；支持编辑条目、切换正式版与简洁版。\\u003c/li>\\n              \\u003cli>\\u003cstrong>本地草稿隔离\\u003c/strong>：周报草稿按周保存在当前浏览器本地；导出 HTML、查看源码及局域网分享均不含周报内容。\\u003c/li>\\n            \\u003c/ul>\\n          \\u003c/div>\\n        \\u003c/div>\\n      \\u003c/section>\\n\\n      \\u003csection class=\\\"sec\\\" id=\\\"share\\\">\\n        \\u003cdiv class=\\\"sec-head\\\">\\n          \\u003ch2>局域网分享\\u003c/h2>\\n          \\u003cspan class=\\\"sec-tip\\\">同一网段打开链接即可浏览，无需手动选择网卡\\u003c/span>\\n        \\u003c/div>\\n        \\u003cdiv class=\\\"steps\\\">\\n          \\u003cdiv class=\\\"step\\\">\\n            \\u003cb>第 1 步\\u003c/b>\\n            \\u003ch3>调好当前画面\\u003c/h3>\\n            \\u003cp>先把筛选条件、日期、页码或演示状态切到要给同事看的样子，再点详情顶部的「分享」。\\u003c/p>\\n          \\u003c/div>\\n          \\u003cdiv class=\\\"step\\\">\\n            \\u003cb>第 2 步\\u003c/b>\\n            \\u003ch3>按需设密码并生成\\u003c/h3>\\n            \\u003cp>访问密码可选填（至少 4 个字符），留空则免密。点击「生成分享链接」，复制发给同一局域网同事。\\u003c/p>\\n          \\u003c/div>\\n          \\u003cdiv class=\\\"step\\\">\\n            \\u003cb>第 3 步\\u003c/b>\\n            \\u003ch3>看完随时停掉\\u003c/h3>\\n            \\u003cp>点详情顶部「分享中 → 停止分享」原链接立即失效，也可在列表顶部「正在分享」统一管理。\\u003c/p>\\n          \\u003c/div>\\n        \\u003c/div>\\n        \\u003cdiv class=\\\"grid-2\\\">\\n          \\u003cdiv class=\\\"card\\\">\\n            \\u003ch3>\\u003ci class=\\\"dot\\\">\\u003c/i>所见即所得，脚本与源数据不外发\\u003c/h3>\\n            \\u003cp>访客看到的是启动分享瞬间的静态视图（支持滚动与复制文字，数据上限 12 MiB）。原页脚本、隐藏内容、本地 JSON 与会话数据都不会发给访客；原页更新后需停掉重发。\\u003c/p>\\n          \\u003c/div>\\n          \\u003cdiv class=\\\"card warn-card\\\">\\n            \\u003ch3>\\u003ci class=\\\"dot amber\\\">\\u003c/i>仅限可信局域网内使用\\u003c/h3>\\n            \\u003cp>分享服务随本机 DSH 运行并仅绑定私有网段地址，关闭 DSH 自动停止。当前使用 HTTP 传输，请勿分享敏感资料或复用重要账号密码，已保存的页面无法收回。\\u003c/p>\\n          \\u003c/div>\\n        \\u003c/div>\\n      \\u003c/section>\\n\\n      \\u003csection class=\\\"sec\\\" id=\\\"faq\\\">\\n        \\u003cdiv class=\\\"sec-head\\\">\\n          \\u003ch2>规格与常见疑问\\u003c/h2>\\n        \\u003c/div>\\n        \\u003cdiv class=\\\"specs\\\">\\n          \\u003cdiv class=\\\"spec\\\">\\u003csmall>单张活页上限\\u003c/small>\\u003cb>10 MiB\\u003c/b>\\u003c/div>\\n          \\u003cdiv class=\\\"spec\\\">\\u003csmall>动态 JSON 上限\\u003c/small>\\u003cb>256 KiB\\u003c/b>\\u003c/div>\\n          \\u003cdiv class=\\\"spec\\\">\\u003csmall>分享快照上限\\u003c/small>\\u003cb>12 MiB\\u003c/b>\\u003c/div>\\n          \\u003cdiv class=\\\"spec\\\">\\u003csmall>运行环境\\u003c/small>\\u003cb>离线沙箱 · 无外链\\u003c/b>\\u003c/div>\\n        \\u003c/div>\\n        \\u003cdiv class=\\\"faq\\\">\\n          \\u003cdetails>\\n            \\u003csummary>活页存在哪里？旧版项目目录里的活页怎么并进来？\\u003c/summary>\\n            \\u003cp>正式活页默认存在 \\u003ccode>~/.dsh/livepages\\u003c/code>（或 \\u003ccode>$DSH_HOME/livepages\\u003c/code> / \\u003ccode>$LIVEPAGE_DIR\\u003c/code>）。旧版分散在各项目 \\u003ccode>livepages/\\u003c/code> 下的 \\u003ccode>.vN.livepage.html\\u003c/code> 与 \\u003ccode>.data.json\\u003c/code> 不会自动搬迁，手动移入全局目录即可在列表看到。\\u003c/p>\\n          \\u003c/details>\\n          \\u003cdetails>\\n            \\u003csummary>为什么在某个仓库会话里用 /livepage 没出现在全局列表？\\u003c/summary>\\n            \\u003cp>DSH 中项目级同名技能会覆盖插件内置技能。如果该仓库下遗留了旧版 \\u003ccode>.dsh/skills/livepage\\u003c/code>，请确认技能来源为插件内置 \\u003ccode>dsh-livepage\\u003c/code>，或改在普通工作区会话中调用。\\u003c/p>\\n          \\u003c/details>\\n          \\u003cdetails>\\n            \\u003csummary>动态活页和工作周报会不会泄露聊天记录？\\u003c/summary>\\n            \\u003cp>动态活页只接收你显式信任的全局 JSON 文件或会话数值统计，不读取对话正文和路径。工作周报在发送给默认模型前会先列出预选摘录并过滤常见凭据，必须经你核对点击「确认发送并生成」才会发出，仍建议发送前人工复查敏感信息。\\u003c/p>\\n          \\u003c/details>\\n          \\u003cdetails>\\n            \\u003csummary>同事打不开局域网分享链接怎么排查？\\u003c/summary>\\n            \\u003cp>依次确认：双方在同一局域网网段、本机 DSH 仍在运行且活页处于「分享中」、未命中公司网段隔离或本机防火墙拦截；若设置了密码需输入对应访问口令。\\u003c/p>\\n          \\u003c/details>\\n          \\u003cdetails>\\n            \\u003csummary>不想看示例活页，或者误删了作品怎么恢复？\\u003c/summary>\\n            \\u003cp>内置示例可在详情右上角「⋯ → 隐藏示例」收起，需要时在「管理分类 → 恢复示例」找回；移入回收站的全局活页可在列表顶部「回收站」一键还原全部版本。\\u003c/p>\\n          \\u003c/details>\\n        \\u003c/div>\\n      \\u003c/section>\\n\\n      \\u003cfooter>\\n        \\u003cspan>全局目录：\\u003ccode>~/.dsh/livepages/*.vN.livepage.html\\u003c/code> · 默认离线沙箱运行\\u003c/span>\\n        \\u003cspan>活页插件使用指南\\u003c/span>\\n      \\u003c/footer>\\n    \\u003c/div>\\n\\n    \"\n      if (document.documentElement.dataset.theme) host.dataset.theme = document.documentElement.dataset.theme\n      \n      const $ = (s) => root.querySelector(s)\n      const $$ = (s) => [...root.querySelectorAll(s)]\n\n      function copyText(text, btn) {\n        const old = btn.dataset.old || btn.textContent\n        btn.dataset.old = old\n        const done = (label, ok) => {\n          btn.textContent = label\n          btn.classList.toggle('done', ok)\n          setTimeout(() => {\n            btn.textContent = old\n            btn.classList.remove('done')\n          }, 1800)\n        }\n        const ta = document.createElement('textarea')\n        ta.value = text\n        ta.setAttribute('readonly', '')\n        ta.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:.01;border:0;padding:0'\n        document.body.appendChild(ta)\n        ta.focus({ preventScroll: true })\n        ta.select()\n        ta.setSelectionRange(0, text.length)\n        let ok = false\n        try {\n          ok = document.execCommand('copy')\n        } catch {}\n        ta.remove()\n        if (ok) return done('已复制', true)\n        if (navigator.clipboard?.writeText) {\n          navigator.clipboard\n            .writeText(text)\n            .then(() => done('已复制', true))\n            .catch(() => done('复制失败', false))\n          return\n        }\n        done('请手动复制', false)\n      }\n\n      $$('[data-copy]').forEach((btn) => {\n        btn.onclick = () => copyText(btn.dataset.copy, btn)\n      })\n\n      const links = $$('.nav a[href^=\"#\"]')\n      links.forEach((link) => {\n        link.addEventListener('click', (e) => {\n          const id = link.getAttribute('href').slice(1)\n          const target = root.getElementById(id)\n          if (!target) return\n          e.preventDefault()\n          links.forEach((a) => a.classList.toggle('on', a === link))\n          target.scrollIntoView({ behavior: 'smooth', block: 'start' })\n        })\n      })\n\n      host.dataset.ready = '1'\n    \n    }\n    function guide() {\n      stopFlow()\n      if (k === 3) render()\n      const f = $('#help')\n      f.hidden = !f.hidden\n      $('main').hidden = !f.hidden\n      if (!f.shadowRoot) mountHelp(f)\n      $('#guide').textContent = f.hidden ? '使用指南' : '返回灵感中心'\n      window.scrollTo(0, 0)\n    }\n    function full() {\n      if (!document.fullscreenEnabled) {\n        document.body.classList.toggle('expandView')\n        return\n      }\n      if (!document.fullscreenElement)\n        $('.view')\n          .requestFullscreen()\n          .catch(() => alert('当前环境不支持全屏，请使用活页顶部的全屏查看'))\n      else document.exitFullscreen()\n    }\n    function choose(i) {\n      stopFlow()\n      k = i\n      s = st[k] ??= initial(k)\n      let [title, c, p, desc] = scenes[k]\n      document.body.style = '--c:' + c + ';--p:' + p\n      $('.menu').innerHTML = scenes\n        .map(\n          ([name, a, b], j) =>\n            '\u003cbutton style=\"--a:' +\n            a +\n            ';--b:' +\n            b +\n            '\" class=\"' +\n            (j === k ? 'active' : '') +\n            '\" onclick=\"choose(' +\n            j +\n            ')\">\u003csvg viewBox=\"0 0 62 51\" stroke=\"' +\n            a +\n            '\" fill=\"white\" stroke-width=\"2.6\" stroke-linejoin=\"round\" stroke-linecap=\"round\">\u003ccircle fill=\"' +\n            b +\n            '\" stroke=\"none\" cx=\"32\" cy=\"25\" r=\"25\"/>\u003cpath d=\"' +\n            paths[j] +\n            '\"/>' +\n\n            '\u003c/svg>' +\n            name +\n            '\u003c/button>',\n        )\n        .join('')\n      $('#title').innerHTML = '\u003ch2>' + title + '\u003c/h2>\u003cp>' + desc + '\u003c/p>'\n      $('#badge').textContent = [\n        '示例数据 · 单位万元',\n        '7 页 · 模拟经营数据',\n        '3 页联动 · 可标需求批注',\n        '模拟电商系统',\n        '假设测算',\n        '4 层架构 · 3 条功能链路',\n      ][k]\n      render()\n    }\n    function reset() {\n      st[k] = initial(k)\n      choose(k)\n    }\n    const opt = (arr, n) =>\n        arr\n          .map(\n            (v, i) => '\u003coption value=\"' + i + '\" ' + (i === n ? 'selected' : '') + '>' + esc(v) + '\u003c/option>',\n          )\n          .join(''),\n      metric = (a) =>\n        '\u003cdiv class=\"metric\">' +\n        a.map(([l, v]) => '\u003cdiv>\u003csmall>' + l + '\u003c/small>\u003cb>' + v + '\u003c/b>\u003c/div>').join('') +\n        '\u003c/div>',\n      screen = (t) => '\u003cdiv class=\"screen\">' + t + '\u003c/div>'\n    function popup(title, html) {\n      $('#dt').textContent = title\n      $('#db').innerHTML = html\n      $('dialog').showModal()\n    }\n    const num = (v) => Number(v.toFixed(2)).toLocaleString('zh-CN', { maximumFractionDigits: 2 }),\n      pct = (a, b) => {\n        let n = (a / b) * 100\n        return (a \u003c b && n >= 99.95 ? '\u003c100' : n.toFixed(1)) + '%'\n      },\n      signed = (n) => (n > 0 ? '+' : '') + num(n),\n      money = (v) => Math.round(v * 100)\n    const pad = (n) => String(n).padStart(2, '0')\n    function seedX() {\n      let raw = []\n      for (let m of [11, 12])\n        for (let d = 1; d \u003c= (m === 11 ? 30 : 25); d++)\n          ['A机构', 'B机构', 'C机构', 'D机构', 'E机构'].forEach((l, i) => {\n            let t = [32, 42, 30, 27, 22][i],\n              a = Math.round(\n                t *\n                  ([1.09, 0.97, 0.94, 0.83, 1.13][i] +\n                    0.18 * Math.sin(d * 1.5 + i * 0.52) +\n                    0.13 * Math.cos(d * 0.62 + i * 0.24) +\n                    (m === 11 ? -0.09 : 0)),\n              )\n            raw.push(['2026-' + m + '-' + pad(d), l, t, m === 12 && d === 25 ? [39, 37, 29, 21, 25][i] : a])\n          })\n      return raw\n    }\n    function daysOf(raw) {\n      return [...new Set(raw.map((x) => x[0]))].sort()\n    }\n    function recalc() {\n      if (!s.raw) {\n        s.raw = seedX()\n        s.day = '2026-12-25'\n        s.month = false\n      }\n      let dates = daysOf(s.raw),\n        key = s.month ? s.day.slice(0, 7) : s.day\n      s.period = key\n      s.dates = dates.filter((v) => v.startsWith(key))\n      s.keys = s.month ? [...new Set(dates.map((d) => d.slice(0, 7)))] : dates\n      let m = new Map()\n      for (let [day, l, t, a] of s.raw)\n        if (day.startsWith(key)) {\n          let z = m.get(l) || [l, 0, 0]\n          z[1] += money(t)\n          z[2] += money(a)\n          m.set(l, z)\n        }\n      s.rows = [...m.values()].map(([l, t, a]) => [l, t / 100, a / 100])\n    }\n    function movePeriod(month, key) {\n      let selected = s.rows[s.pick]?.[0]\n      s.month = month\n      s.day = daysOf(s.raw)\n        .filter((d) => d.startsWith(key))\n        .at(-1)\n      s.filter = 0\n      recalc()\n      s.pick = s.rows.findIndex((r) => r[0] === selected)\n      render()\n    }\n    function periodControl() {\n      let i = s.keys.indexOf(s.period)\n      return (\n        '\u003cdiv class=\"period\">\u003cbutton class=\"' +\n        (!s.month ? 'active' : '') +\n        '\" ' +\n        (s.onlyMonth ? 'disabled' : '') +\n        ' onclick=\"movePeriod(false,s.day)\">经营日报\u003c/button>\u003cbutton class=\"' +\n        (s.month ? 'active' : '') +\n        '\" onclick=\"movePeriod(true,s.day)\">经营月报\u003c/button>\u003c/div>\u003cdiv class=\"dates\">\u003cbutton aria-label=\"上一期\" ' +\n        (i ? '' : 'disabled') +\n        ' onclick=\"movePeriod(s.month,s.keys[' +\n        (i - 1) +\n        '])\">‹\u003c/button>\u003cselect aria-label=\"报表日期\" onchange=\"movePeriod(s.month,s.keys[+this.value])\">' +\n        opt(s.keys, i) +\n        '\u003c/select>\u003cbutton aria-label=\"下一期\" ' +\n        (i \u003c s.keys.length - 1 ? '' : 'disabled') +\n        ' onclick=\"movePeriod(s.month,s.keys[' +\n        (i + 1) +\n        '])\">›\u003c/button>\u003c/div>\u003csmall class=\"scope\">' +\n        (s.onlyMonth\n          ? '按月导入，切换日报需提供每日数据。'\n          : s.month\n            ? '汇总 ' + s.dates.length + ' 个有记录的日期，目标为这些日期的目标之和。'\n            : '按已有数据日期切换，未填报日期不补零。') +\n        '\u003c/small>'\n      )\n    }\n    function stamp(d) {\n      return (\n        d.slice(0, 4) +\n        '年' +\n        Number(d.slice(5, 7)) +\n        '月' +\n        (d.length === 10 ? Number(d.slice(-2)) + '日' : '')\n      )\n    }\n    function paste() {\n      popup(\n        '粘贴日报或月报',\n        '\u003cp>复制四列数据（单位万元）。日期填 2026-12-25 或 2026/12/25 可查看日报和月累计。仅有月报时，第一列填 2026-12。\u003c/p>\u003ctextarea rows=\"8\" id=\"raw\">' +\n          esc(\n            (s.onlyMonth ? '月份' : '日期') +\n              '\\t机构\\t目标\\t实际\\n' +\n              s.raw.map((r) => r.join('\\t')).join('\\n'),\n          ) +\n          '\u003c/textarea>\u003csmall>一次导入替换当前数据，最多 2,000 行。同一时期的同名机构合并求和。日期和月份请分开导入。\u003c/small>\u003cp id=\"err\" role=\"alert\">\u003c/p>\u003cdiv class=\"row\">\u003cbutton onclick=\"$(\\'#raw\\').value=\\'\\';$(\\'#raw\\').focus()\">清空\u003c/button>\u003cbutton class=\"main right\" onclick=\"loadRows()\">更新看板\u003c/button>\u003c/div>',\n      )\n      $('#raw').select()\n    }\n    function loadRows() {\n      let lines = $('#raw').value.split(/\\r?\\n/),\n        raw = [],\n        err = (t) => ($('#err').textContent = t)\n      for (let [i, l] of lines.entries()) {\n        if (!l.trim()) continue\n        let r = l.split(l.includes('\\t') ? '\\t' : /[,，]/).map((v) => v.trim()),\n          prefix = '第 ' + (i + 1) + ' 行'\n        if (!raw.length && /^(日期|月份|时间|月度)$/.test(r[0])) continue\n        let p = r[0].match(/^(\\d{4})[-\\/年](\\d{1,2})(?:[-\\/月](\\d{1,2})日?|月)?$/)\n        if (\n          !p ||\n          +p[2] \u003c 1 ||\n          +p[2] > 12 ||\n          (p[3] && (+p[3] \u003c 1 || +p[3] > new Date(+p[1], +p[2], 0).getDate()))\n        )\n          return err(prefix + '日期无效，请填写年、月或完整日期。')\n        let day = p[1] + '-' + pad(+p[2]) + (p[3] ? '-' + pad(+p[3]) : '')\n        if (raw.length && day.length !== raw[0][0].length) return err('请勿混合导入日报与月报。')\n        if (\n          r.length !== 4 ||\n          !r[1] ||\n          r.slice(2).some((v) => !/^([0-9]+|\\d{1,3}(,\\d{3})+)(\\.\\d{1,2})?$/.test(v))\n        )\n          return err(prefix + '请填写日期、机构、目标、实际，金额最多两位小数。')\n        let [t, a] = r.slice(2).map((v) => Number(v.replaceAll(',', '')))\n        if (t \u003c= 0 || Math.max(t, a) > 1e6) return err(prefix + '目标须大于零，金额上限为 100 亿元。')\n        raw.push([day, r[1], t, a])\n        if (raw.length > 2000) return err('最多支持 2,000 行。')\n      }\n      if (!raw.length) return err('请至少填写一行数据。')\n      s.raw = raw\n      s.onlyMonth = raw[0][0].length === 7\n      s.imported = raw.length\n      s.pick = -1\n      s.order = 0\n      $('dialog').close()\n      movePeriod(s.onlyMonth || s.month, daysOf(raw).at(-1))\n    }\n    function seriesX(r) {\n      let names = new Set(r.map((x) => x.name)),\n        m = new Map()\n      for (let [d, l, t, a] of s.raw)\n        if (names.has(l)) {\n          let point = m.get(d) || { d, t: 0, a: 0, n: new Set() }\n          point.a += money(a)\n          point.t += money(t)\n          point.n.add(l)\n          m.set(d, point)\n        }\n      let dates = [...m.keys()].sort(),\n        end = s.month ? s.dates.at(-1) : s.day\n      let points = dates\n        .filter((d) => (s.month && !s.onlyMonth ? d.startsWith(s.period) : d \u003c= end))\n        .slice(s.month && !s.onlyMonth ? -31 : s.onlyMonth ? -12 : -7)\n        .map((d) => m.get(d))\n      let summary = ''\n      if (!s.month) {\n        let yesterday = new Date(s.day + 'T00:00:00Z')\n        yesterday.setUTCDate(yesterday.getUTCDate() - 1)\n        let prev = m.get(yesterday.toISOString().slice(0, 10)),\n          now = m.get(s.day)\n        summary =\n          !prev || prev.n.size !== names.size\n            ? '前日数据不全，暂不比较'\n            : prev.a === 0\n              ? '前日为零，增加 ' + num(now.a / 100) + ' 万元'\n              : '较前日 ' + signed(((now.a - prev.a) / prev.a) * 100) + '%'\n      } else summary = s.onlyMonth ? '按月填报' : '共 ' + points.length + ' 个填报日'\n      return { points, summary }\n    }\n    function trend(r) {\n      let { points, summary } = seriesX(r),\n        peak = Math.max(...points.map((p) => Math.max(p.a, p.t))),\n        title = s.onlyMonth ? '月度走势' : s.month ? '每日业绩' : '近 7 个填报日',\n        ticks = points.length > 12 ? 5 : 1\n      let data = points\n        .map(({ d, a, t }, i) => {\n          let label = stamp(d) + '　实际 ' + num(a / 100) + ' / 目标 ' + num(t / 100) + ' 万元',\n            tag = s.onlyMonth\n              ? d.slice(2).replace('-', '/')\n              : s.month\n                ? d.slice(-2)\n                : d.slice(5).replace('-', '/')\n          return (\n            '\u003cbutton title=\"' +\n            label +\n            '\" aria-label=\"' +\n            label +\n            '\" onmouseenter=\"hint(this)\" onfocus=\"hint(this)\" onclick=\"movePeriod(' +\n            !!s.onlyMonth +\n            \",'\" +\n            d +\n            '\\')\" class=\"' +\n            (d === s.period ? 'marked' : '') +\n            '\">\u003ci style=\"height:' +\n            (a / peak) * 91 +\n            '%;background:' +\n            (a >= t ? '#0e8d76' : '#9acabe') +\n            '\">\u003c/i>\u003cem style=\"bottom:' +\n            (t / peak) * 91 +\n            '%\">\u003c/em>\u003cspan>' +\n            (i % ticks === 0 || (i === points.length - 1 && i % ticks >= 3) ? tag : '') +\n            '\u003c/span>\u003c/button>'\n          )\n        })\n        .join('')\n      return (\n        '\u003cdiv class=\"trend\">\u003cdiv class=\"row\">\u003cb>' +\n        title +\n        '\u003c/b>\u003csmall class=\"legendX\">\u003ci>\u003c/i>实际　\u003cb>━\u003c/b> 目标\u003c/small>\u003csmall class=\"right\" id=\"hint\">' +\n        summary +\n        '\u003c/small>\u003c/div>\u003cdiv class=\"barsX\" onmouseleave=\"document.getElementById(\\'hint\\').textContent=\\'' +\n        summary +\n        '\\'\">' +\n        data +\n        '\u003c/div>\u003c/div>'\n      )\n    }\n    function hint(btn) {\n      $('#hint').textContent = btn.title\n    }\n    function dataX() {\n      let all = s.rows.map(([name, t, a], i) => ({\n        i,\n        name,\n        t: money(t),\n        a: money(a),\n        d: money(a) - money(t),\n        r: money(a) / money(t),\n      }))\n      let r = all\n        .filter((x) => (s.pick >= 0 ? s.pick === x.i : !s.filter || (s.filter === 1 ? x.d \u003c 0 : x.d >= 0)))\n        .sort([(a, b) => b.r - a.r, (a, b) => a.d - b.d, (a, b) => b.a - a.a][s.order])\n      let t = r.reduce((n, x) => n + x.t, 0),\n        a = r.reduce((n, x) => n + x.a, 0),\n        bad = r.filter((x) => x.d \u003c 0).sort((a, b) => a.d - b.d),\n        good = r.length - bad.length,\n        loss = bad.reduce((n, x) => n - x.d, 0)\n      return { all, r, t, a, bad, good, loss }\n    }\n    function xDetail(i) {\n      let { all } = dataX(),\n        x = all[i],\n        p =\n          all\n            .slice()\n            .sort((a, b) => b.r - a.r)\n            .findIndex((v) => v.r === x.r) + 1\n      popup(\n        esc(x.name) + ' · 业绩明细',\n        '\u003cp>达成率 \u003cb>' +\n          pct(x.a, x.t) +\n          '\u003c/b>，在全部 ' +\n          all.length +\n          ' 家机构中排名第 ' +\n          p +\n          '。\u003c/p>\u003cdiv class=\"stats\">' +\n          [\n            ['实际', x.a],\n            ['目标', x.t],\n            ['差额', x.d],\n          ]\n            .map(([title, v]) => '\u003cdiv>\u003csmall>' + title + '（万元）\u003c/small>\u003cb>' + num(v / 100) + '\u003c/b>\u003c/div>')\n            .join('') +\n          '\u003c/div>\u003cdiv class=\"note\">' +\n          (x.d \u003c 0\n            ? '还需完成 ' + num(-x.d / 100) + ' 万元，约占该机构目标的 ' + pct(-x.d, x.t) + '。'\n            : x.d\n              ? '已超出目标 ' + num(x.d / 100) + ' 万元。'\n              : '刚好达标。') +\n          '\u003c/div>\u003cbutton class=\"main\" onclick=\"s.pick=' +\n          i +\n          \";s.filter=0;$('dialog').close();render()\\\">单独查看该机构\u003c/button>\",\n      )\n    }\n    function reportX() {\n      let { r, t, a, bad, good, loss } = dataX()\n      let text =\n        stamp(s.period) +\n        (s.month ? ' 经营月报' : ' 经营日报') +\n        '（万元）\\n' +\n        seriesX(r).summary +\n        '。' +\n        (s.month && !s.onlyMonth ? '目标按有记录日期汇总。' : '') +\n        '\\n' +\n        r.length +\n        ' 家机构合计完成 ' +\n        num(a / 100) +\n        ' 万元，目标 ' +\n        num(t / 100) +\n        ' 万元，达成率 ' +\n        pct(a, t) +\n        '，' +\n        (a === t\n          ? '整体达标'\n          : (a \u003c t ? '距目标还差 ' : '超出目标 ') + num(Math.abs(a - t) / 100) + ' 万元') +\n        '。\\n' +\n        good +\n        ' 家达标。' +\n        (bad.length\n          ? '未达标机构合计缺口 ' +\n            num(loss / 100) +\n            ' 万元。\\n按缺口从大到小排列\\n' +\n            bad\n              .map((x) => x.name + '　差 ' + num(-x.d / 100) + ' 万元（达成率 ' + pct(x.a, x.t) + '）')\n              .join('\\n')\n          : '')\n      popup(\n        s.month ? '经营月报' : '经营日报',\n        '\u003cp>根据当前筛选范围生成，可直接修改。\u003c/p>\u003ctextarea id=\"summary\" rows=\"8\">' +\n          esc(text) +\n          '\u003c/textarea>\u003cbutton class=\"main\" onclick=\"copyX(this)\">复制简报\u003c/button>',\n      )\n    }\n    async function copyX(btn) {\n      try {\n        await navigator.clipboard.writeText($('#summary').value)\n        btn.textContent = '已复制'\n      } catch {\n        $('#summary').select()\n        btn.textContent = '已选中，请手动复制'\n      }\n    }\n    function excel() {\n      recalc()\n      let { all, r, t, a, bad, good, loss } = dataX(),\n        d = a - t,\n        delta = s.mode,\n        scope = s.pick >= 0 ? all[s.pick].name : ['全部机构', '未达标机构', '已达标机构'][s.filter],\n        max = Math.max(1.2, ...r.map((x) => x.r)),\n        extent = Math.max(1, ...r.map((x) => Math.abs(x.d)))\n      $('#badge').textContent = s.imported ? '本地数据 · ' + s.imported + ' 行' : '示例数据 · 单位万元'\n      let filters =\n        periodControl() +\n        '\u003cbutton class=\"wide upload\" onclick=\"paste()\">\u003csvg viewBox=\"0 0 32 36\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\">\u003cpath d=\"M9 2H22L30 10V33H9Z M22 2V10H30 M19 16H26 M19 21H26 M19 26H26\"/>\u003crect x=\"1\" y=\"12\" width=\"16\" height=\"17\" rx=\"2\" fill=\"currentColor\"/>\u003cpath stroke=\"white\" d=\"M6 16L12 25M12 16L6 25\"/>\u003c/svg>\u003cspan>\u003cb>粘贴 Excel 数据\u003c/b>\u003csmall>日期、机构、目标、实际\u003c/small>\u003c/span>\u003c/button>\u003cdiv class=\"xfilter\">\u003clabel>达标情况\u003c/label>\u003cdiv class=\"row\">' +\n        ['全部', '未达标', '已达标']\n          .map(\n            (v, i) =>\n              '\u003cbutton ' +\n              (i && !(i === 1 ? all.some((x) => x.d \u003c 0) : all.some((x) => x.d >= 0)) ? 'disabled' : '') +\n              ' class=\"' +\n              (s.filter === i && s.pick \u003c 0 ? 'on' : '') +\n              '\" onclick=\"s.filter=' +\n              i +\n              ';s.pick=-1;render()\">' +\n              v +\n              '\u003c/button>',\n          )\n          .join('') +\n        '\u003c/div>\u003clabel for=\"org\">机构范围\u003c/label>\u003cselect id=\"org\" onchange=\"s.pick=+this.value-1;s.filter=0;render()\">' +\n        opt([s.filter ? '符合条件的机构' : '全部机构', ...all.map((x) => x.name)], s.pick + 1) +\n        '\u003c/select>\u003clabel for=\"sort\">排列方式\u003c/label>\u003cselect id=\"sort\" onchange=\"s.order=+this.value;render()\">' +\n        opt(['达成率从高到低', '缺口优先', '实际金额从高到低'], s.order) +\n        '\u003c/select>\u003cdiv class=\"caption\">当前显示 \u003cb>' +\n        r.length +\n        ' / ' +\n        all.length +\n        '\u003c/b> 家机构\u003c/div>\u003c/div>'\n      let signal = bad.length\n        ? r.length === 1\n          ? '距目标还差 \u003cb>' + num(loss / 100) + ' 万元\u003c/b>。'\n          : '\u003cb>' +\n            bad.length +\n            ' 家\u003c/b>未达标，合计缺口 \u003cb>' +\n            num(loss / 100) +\n            ' 万元\u003c/b>。' +\n            esc(bad[0].name) +\n            '缺口最大，差 \u003cb>' +\n            num(-bad[0].d / 100) +\n            ' 万元\u003c/b>。'\n        : '当前范围内的机构均已达标。'\n      let bars = r\n        .map((x, i) => {\n          let w = delta ? (Math.abs(x.d) / extent) * 50 : (x.r / max) * 100,\n            l = delta ? (x.d \u003c 0 ? 50 - w : 50) : 0\n          return (\n            '\u003cbutton class=\"rline\" onclick=\"xDetail(' +\n            x.i +\n            ')\">\u003cspan>\u003ci>' +\n            String(i + 1).padStart(2, '0') +\n            '\u003c/i>' +\n            esc(x.name) +\n            '\u003c/span>\u003cdiv class=\"bullet\">\u003cdiv>\u003cem style=\"left:' +\n            l +\n            '%;width:' +\n            w +\n            '%;background:' +\n            (x.d >= 0 ? '#10927e' : delta ? '#de844a' : '#84b9b4') +\n            '\">\u003c/em>\u003cu style=\"left:' +\n            (delta ? 50 : 100 / max) +\n            '%\">\u003c/u>\u003c/div>\u003cb>' +\n            pct(x.a, x.t) +\n            '\u003c/b>\u003c/div>\u003cspan>' +\n            num(x.a / 100) +\n            '\u003c/span>\u003cspan>' +\n            num(x.t / 100) +\n            '\u003c/span>\u003cb class=\"' +\n            (x.d >= 0 ? 'good' : 'warn') +\n            '\">' +\n            signed(x.d / 100) +\n            '\u003c/b>\u003ci>›\u003c/i>\u003c/button>'\n          )\n        })\n        .join('')\n      return [\n        filters,\n        '\u003cdiv class=\"screen dash\">\u003cdiv class=\"row\">\u003ch3>' +\n          stamp(s.period) +\n          (s.month ? ' · 经营月报' : ' · 经营日报') +\n          '\u003c/h3>\u003csmall class=\"unit\">万元\u003c/small>\u003cbutton class=\"right light\" onclick=\"reportX()\">生成简报\u003c/button>\u003c/div>\u003cdiv class=\"score\">\u003cdiv class=\"gauge\">\u003csvg viewBox=\"0 0 80 80\">\u003ccircle cx=\"40\" cy=\"40\" r=\"33\" fill=\"none\" stroke=\"#e0eeea\" stroke-width=\"9\"/>\u003ccircle cx=\"40\" cy=\"40\" r=\"33\" fill=\"none\" stroke=\"#0b937c\" stroke-width=\"9\" pathLength=\"100\" stroke-dasharray=\"' +\n          Math.min((a / t) * 100, 100) +\n          ' 100\" transform=\"rotate(-90 40 40)\"/>\u003cpath d=\"M29 48L37 40 43 45 53 32 M45 32H53V40\" fill=\"none\" stroke=\"#06816d\" stroke-width=\"3\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>\u003c/svg>\u003cdiv>\u003csmall>整体达成率\u003c/small>\u003cb>' +\n          pct(a, t) +\n          '\u003c/b>\u003c/div>\u003c/div>\u003cdiv>\u003csmall>' +\n          (s.month ? '月累计完成' : '当日完成') +\n          '\u003c/small>\u003cb>' +\n          num(a / 100) +\n          '\u003c/b>\u003csmall>目标 ' +\n          num(t / 100) +\n          '\u003c/small>\u003c/div>\u003cdiv>\u003csmall>' +\n          (d \u003c 0 ? '整体缺口' : '整体超额') +\n          '\u003c/small>\u003cb class=\"' +\n          (d >= 0 ? 'good' : 'warn') +\n          '\">' +\n          num(Math.abs(d) / 100) +\n          '\u003c/b>\u003csmall>合计实际与目标之差\u003c/small>\u003c/div>\u003cdiv>\u003csmall>达标机构\u003c/small>\u003cb>' +\n          good +\n          '\u003ci> / ' +\n          r.length +\n          ' 家\u003c/i>\u003c/b>\u003csmall>达标率 ' +\n          pct(good, r.length) +\n          '\u003c/small>\u003c/div>\u003c/div>' +\n          trend(r) +\n          '\u003cdiv class=\"signal\">\u003csvg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\">\u003ccircle cx=\"12\" cy=\"12\" r=\"9\"/>\u003cpath d=\"M12 6v7m0 2v2\"/>\u003c/svg>\u003cspan>' +\n          signal +\n          '\u003c/span>' +\n          (bad.length && r.length > 1\n            ? '\u003cbutton onclick=\"xDetail(' + bad[0].i + ')\">查看明细 ›\u003c/button>'\n            : '') +\n          '\u003c/div>\u003cdiv class=\"row chartTitle\">\u003cstrong>' +\n          esc(scope) +\n          '\u003c/strong>\u003cdiv class=\"switch right\">\u003cbutton class=\"' +\n          (!delta ? 'sel' : '') +\n          '\" onclick=\"s.mode=0;render()\">达成率\u003c/button>\u003cbutton class=\"' +\n          (delta ? 'sel' : '') +\n          '\" onclick=\"s.mode=1;render()\">差额分布\u003c/button>\u003c/div>\u003c/div>\u003cdiv class=\"rank\">\u003cdiv class=\"rhead\">\u003cspan>机构\u003c/span>\u003cspan>' +\n          (delta ? '差额 \u003ci>\u003c/i> 零线' : '达成率 \u003ci>\u003c/i> 目标 100%') +\n          '\u003c/span>\u003cspan>实际\u003c/span>\u003cspan>目标\u003c/span>\u003cspan>差额\u003c/span>\u003cspan>\u003c/span>\u003c/div>' +\n          bars +\n          '\u003c/div>\u003cdiv class=\"row bottomline\">点击机构查看明细' +\n          (s.pick >= 0 || s.filter\n            ? '\u003cbutton class=\"plain right\" onclick=\"s.pick=-1;s.filter=0;render()\">返回全部机构\u003c/button>'\n            : '') +\n          '\u003c/div>\u003c/div>',\n      ]\n    }\n    function deckData() {\n      return {\n        page: 0,\n        theme: 0,\n        pace: 149.64,\n        notes: true,\n        pages: [\n          [\n            '华南区经营复盘',\n            '12 月业绩进度与收官计划',\n            '本次复盘覆盖华南五家机构，数据与驾驶舱内置示例一致，统计截至 12 月 25 日。先看整体差距，再讨论资源应投向哪里。',\n          ],\n          [\n            '已完成阶段目标的 97.8%',\n            '五家机构累计完成 3,741 万元，距离同期目标还差 84 万元。',\n            '分母是 25 天的累计目标 3,825 万元。月底目标需要另作假设，后面将用日均目标不变的情景进行测算。',\n          ],\n          [\n            '25 天里，只有 10 天达到日目标',\n            '12 月 9 日完成 190 万元，15 日回落到 112 万元，单日高低相差 78 万元。',\n            '将鼠标移到折线上查看每日金额。23 日至 25 日连续三天未达标。数据能说明波动，具体成因仍需机构核实。',\n          ],\n          [\n            'D机构占未达标机构缺口的 56.4%',\n            'D机构比目标少 127 万元，超过 C机构和 B机构的缺口之和。',\n            '三家未达标机构合计少 225 万元。D机构目标 675 万元，实际 548 万元。优先核对D机构的待确认业务，并保留C机构和B机构的跟进安排。',\n          ],\n          [\n            '两家机构超额完成，抵扣了 141 万元',\n            '从机构缺口到全区净缺口，要把超额完成的部分算进去。',\n            '逐项解释瀑布图。三家合计差 225 万元，A机构多 79 万元，E机构多 62 万元，最终差 84 万元。',\n          ],\n          [\n            '最后 6 天，日均要做到多少？',\n            '假设每天目标维持 153 万元，全月目标为 4,743 万元。拖动滑块试算。',\n            '已完成 3,741 万元，还需完成 1,002 万元，日均 167 万元。先试按当前日均水平延续，再切换到达标线。这里只是情景测算。',\n          ],\n          [\n            '把最后 6 天拆成三次检查',\n            '建议把日均 167 万元作为跟进线，每两天根据实际结果重算剩余任务。',\n            '请各机构确认负责人、在途业务及预计确认日。这里的金额为建议的累计检查点，尚未作为实际业绩入账。',\n          ],\n        ],\n      }\n    }\n    const labels13 = ['经营复盘', '目标进度', '每日走势', '机构排名', '缺口拆解', '月底推演', '行动计划']\n    const daily13 = Array.from({ length: 25 }, (_, i) =>\n      seedX()\n        .filter((x) => x[0] === '2026-12-' + pad(i + 1))\n        .reduce((v, x) => v + x[3], 0),\n    )\n    function txt(x, y, t, size = 22, color = 'currentColor', w = 500, align = 'start', more = '') {\n      return (\n        '\u003ctext x=\"' +\n        x +\n        '\" y=\"' +\n        y +\n        '\" font-size=\"' +\n        size +\n        '\" fill=\"' +\n        color +\n        '\" font-weight=\"' +\n        w +\n        '\" text-anchor=\"' +\n        align +\n        '\" ' +\n        more +\n        '>' +\n        esc(t) +\n        '\u003c/text>'\n      )\n    }\n    function rect13(x, y, w, h, c, r = 0, more = '') {\n      return (\n        '\u003crect x=\"' +\n        x +\n        '\" y=\"' +\n        y +\n        '\" width=\"' +\n        w +\n        '\" height=\"' +\n        h +\n        '\" rx=\"' +\n        r +\n        '\" fill=\"' +\n        c +\n        '\" ' +\n        more +\n        '/>'\n      )\n    }\n    function line13(x, y, x2, y2, c = 'var(--mut)', more = '') {\n      return (\n        '\u003cline x1=\"' +\n        x +\n        '\" y1=\"' +\n        y +\n        '\" x2=\"' +\n        x2 +\n        '\" y2=\"' +\n        y2 +\n        '\" stroke=\"' +\n        c +\n        '\" ' +\n        more +\n        '/>'\n      )\n    }\n    function motion(n, kind = 'reveal') {\n      return 'class=\"' + kind + '\" style=\"animation-delay:' + n + 's\"'\n    }\n    function art13() {\n      let e = '',\n        c = 'var(--cyan)',\n        b = 'var(--blue2)',\n        m = 'var(--mut)',\n        n = 'var(--neg)',\n        white = 'currentColor',\n        i = s.page\n      if (i === 0) {\n        e =\n          '\u003cdefs>\u003cradialGradient id=\"aura\">\u003cstop stop-color=\"' +\n          b +\n          '\" stop-opacity=\".65\"/>\u003cstop offset=\"1\" stop-color=\"' +\n          b +\n          '\" stop-opacity=\"0\"/>\u003c/radialGradient>\u003clinearGradient id=\"faceA\" x1=\"0\" y1=\"0\" x2=\".4\" y2=\"1\">\u003cstop stop-color=\"' +\n          c +\n          '\"/>\u003cstop offset=\".4\" stop-color=\"' +\n          b +\n          '\"/>\u003cstop offset=\"1\" stop-color=\"' +\n          b +\n          '\" stop-opacity=\".08\"/>\u003c/linearGradient>\u003clinearGradient id=\"faceB\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\">\u003cstop stop-color=\"' +\n          b +\n          '\"/>\u003cstop offset=\"1\" stop-color=\"' +\n          b +\n          '\" stop-opacity=\".04\"/>\u003c/linearGradient>\u003c/defs>\u003cellipse cx=\"970\" cy=\"345\" rx=\"545\" ry=\"505\" fill=\"url(#aura)\"/>'\n        for (let j = -4; j \u003c 19; j++)\n          e +=\n            line13(410 + j * 77, 355, 1410 + j * 77, 855, b, 'opacity=\".19\"') +\n            line13(410 + j * 77, 825, 1410 + j * 77, 325, b, 'opacity=\".19\"')\n        for (let j = 0; j \u003c 4; j++) {\n          let x = 630 + 126 * j,\n            y = 505 - j * 46,\n            h = [65, 132, 214, 286][j],\n            a = y - h\n          e +=\n            '\u003cg ' +\n            motion(0.08 * j, 'grow') +\n            '>\u003cpath d=\"M' +\n            x +\n            ' ' +\n            a +\n            'l56 -26 56 26 -56 26Z\" fill=\"' +\n            c +\n            '\" stroke=\"#cbfffe\" stroke-width=\"1.5\"/>\u003cpath d=\"M' +\n            x +\n            ' ' +\n            a +\n            'l56 26v' +\n            h +\n            'l-56 -26Z\" fill=\"url(#faceA)\" stroke=\"' +\n            c +\n            '\" stroke-opacity=\".5\"/>\u003cpath d=\"M' +\n            (x + 56) +\n            ' ' +\n            (a + 26) +\n            'l56 -26v' +\n            h +\n            'l-56 26Z\" fill=\"url(#faceB)\" stroke=\"' +\n            b +\n            '\"/>'\n          for (let v = 14; v \u003c h; v += 14)\n            e +=\n              '\u003cpath d=\"M' +\n              x +\n              ' ' +\n              (a + v) +\n              'l56 26 56 -26\" fill=\"none\" stroke=\"' +\n              c +\n              '\" opacity=\".23\"/>'\n          e += '\u003c/g>'\n        }\n        for (let j = 0; j \u003c 26; j++)\n          e +=\n            '\u003cpath d=\"M-10 ' +\n            (600 + j * 4) +\n            ' Q295 ' +\n            (488 + j * 9) +\n            ' 582 ' +\n            (545 + j * 3) +\n            ' T1240 ' +\n            (180 + j * 13) +\n            '\" stroke=\"' +\n            (j \u003c 7 ? c : b) +\n            '\" stroke-width=\"1.4\" opacity=\"' +\n            (0.14 + j * 0.016) +\n            '\" fill=\"none\"/>'\n        e +=\n          '\u003cpath class=\"floatline\" d=\"M-10 612Q295 515 582 554T1240 219\" stroke=\"' +\n          c +\n          '\" stroke-width=\"2.5\" stroke-dasharray=\"32 128\" fill=\"none\"/>'\n        e +=\n          txt(60, 465, '2026.12.01 — 12.25', 25, white, 600) +\n          txt(60, 504, 'A机构　B机构　C机构　D机构　E机构', 18, m)\n      }\n      if (i === 1) {\n        let r = 159,\n          len = 2 * Math.PI * r\n        e +=\n          '\u003ccircle cx=\"307\" cy=\"404\" r=\"' +\n          r +\n          '\" fill=\"none\" stroke=\"' +\n          b +\n          '\" stroke-opacity=\".24\" stroke-width=\"35\"/>\u003ccircle cx=\"307\" cy=\"404\" r=\"' +\n          r +\n          '\" stroke=\"' +\n          c +\n          '\" stroke-width=\"35\" fill=\"none\" transform=\"rotate(-90 307 404)\" pathLength=\"1\" stroke-dasharray=\".978 1\" class=\"trace\"/>'\n        for (let j = 0; j \u003c 60; j++)\n          e += line13(\n            307,\n            207,\n            307,\n            j % 5 === 0 ? 219 : 212,\n            m,\n            'transform=\"rotate(' + j * 6 + ' 307 404)\" opacity=\".6\"',\n          )\n        e += txt(307, 408, '97.8%', 78, c, 700, 'middle') + txt(307, 458, '阶段达成率', 23, m, 500, 'middle')\n        e +=\n          txt(597, 276, '累计完成  /  万元', 23, m) +\n          txt(590, 392, '3,741', 125, white, 700, 'start', motion(0.2)) +\n          line13(597, 435, 1125, 435, m, 'opacity=\".32\"')\n        for (let [x, t, v, color] of [\n          [598, '阶段目标', '3,825', white],\n          [800, '净缺口', '84', n],\n          [986, '达标机构', '2 / 5', white],\n        ])\n          e += txt(x, 492, t, 21, m) + txt(x, 554, v, 43, color, 700)\n      }\n      if (i === 2) {\n        let X = (j) => 115 + j * 41.2,\n          Y = (v) => 544 - (v - 100) * 3.04,\n          pts = daily13.map((v, j) => X(j) + ',' + Y(v)).join(' ')\n        e =\n          '\u003cdefs>\u003clinearGradient id=\"area13\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\">\u003cstop stop-color=\"' +\n          b +\n          '\" stop-opacity=\".35\"/>\u003cstop offset=\"1\" stop-color=\"' +\n          b +\n          '\" stop-opacity=\".01\"/>\u003c/linearGradient>\u003c/defs>'\n        for (let v of [100, 125, 150, 175, 200])\n          e += line13(115, Y(v), 1110, Y(v), m, 'opacity=\".22\"') + txt(98, Y(v) + 6, v, 17, m, 500, 'end')\n        e +=\n          '\u003cpolygon points=\"115,544 ' +\n          pts +\n          ' 1104,544\" fill=\"url(#area13)\" ' +\n          motion(0.4) +\n          '/>' +\n          line13(115, Y(153), 1110, Y(153), n, 'stroke-dasharray=\"9 7\" stroke-width=\"2\"') +\n          '\u003cpolyline points=\"' +\n          pts +\n          '\" fill=\"none\" stroke=\"' +\n          b +\n          '\" stroke-width=\"5\" stroke-linejoin=\"round\" pathLength=\"1\" stroke-dasharray=\"1\" class=\"trace\"/>'\n        daily13.forEach((v, j) => {\n          let x = X(j),\n            y = Y(v)\n          e +=\n            '\u003ccircle cx=\"' +\n            x +\n            '\" cy=\"' +\n            y +\n            '\" r=\"5.4\" fill=\"' +\n            (v >= 153 ? c : b) +\n            '\" stroke=\"white\" stroke-width=\"1.4\" ' +\n            motion(j * 0.038) +\n            '/>'\n          if (j % 4 === 0) e += txt(x, 574, '12/' + pad(j + 1), 17, m, 500, 'middle')\n          if (j === 8 || j === 14)\n            e += txt(x, y + (j === 8 ? -15 : 30), v, 25, j === 8 ? c : n, 700, 'middle')\n          e +=\n            '\u003crect x=\"' +\n            (x - 19) +\n            '\" y=\"228\" width=\"38\" height=\"316\" fill=\"' +\n            b +\n            '\" fill-opacity=\".12\" class=\"hoverday\" tabindex=\"0\" onfocus=\"day13(' +\n            j +\n            ')\" onmouseenter=\"day13(' +\n            j +\n            ')\" onclick=\"day13(' +\n            j +\n            ')\" aria-label=\"12月' +\n            (j + 1) +\n            '日完成' +\n            v +\n            '万元\"/>'\n        })\n        e += txt(1110, Y(153) - 13, '日目标 153', 17, n, 600, 'end')\n      }\n      if (i === 3) {\n        let cities = [\n          ['E机构', 612, 550],\n          ['A机构', 879, 800],\n          ['B机构', 1006, 1050],\n          ['C机构', 696, 750],\n          ['D机构', 548, 675],\n        ]\n        e +=\n          txt(64, 238, '机构', 18, m) +\n          txt(205, 238, '达成率', 18, m) +\n          txt(924, 238, '实际 / 目标', 18, m, 500, 'end') +\n          txt(1128, 238, '差额（万元）', 18, m, 500, 'end')\n        cities.forEach(([name, a, t], j) => {\n          let y = 283 + j * 64,\n            p = a / t,\n            color = a >= t ? c : j === 4 ? n : b\n          if (j === 4) e += rect13(46, y - 35, 1106, 53, n, 7, 'opacity=\".10\"')\n          e +=\n            txt(64, y, name, 24, white, 600) +\n            rect13(205, y - 20, 458, 19, m, 4, 'opacity=\".16\"') +\n            rect13(205, y - 20, p * 400, 19, color, 4, motion(j * 0.08, 'widegrow')) +\n            line13(605, y - 28, 605, y + 6, white, 'stroke-width=\"1.6\" opacity=\".72\"') +\n            txt(742, y, (p * 100).toFixed(1) + '%', 21, color, 700, 'end') +\n            txt(924, y, num(a) + ' / ' + num(t), 21, white, 500, 'end') +\n            txt(1128, y, signed(a - t), 26, color, 700, 'end')\n        })\n        e += txt(62, 600, 'D机构与C机构合计缺口 181 万元，占三家缺口的 80.4%。', 19, m)\n      }\n      if (i === 4) {\n        let series = [\n            ['D机构', 0, -127],\n            ['C机构', -127, -181],\n            ['B机构', -181, -225],\n            ['A机构', -225, -146],\n            ['E机构', -146, -84],\n            ['全区净差额', 0, -84],\n          ],\n          Y = (v) => 257 - v * 1.17\n        e += line13(63, 257, 1138, 257, m, 'opacity=\".5\"') + txt(64, 238, '与阶段目标的差额（万元）', 18, m)\n        series.forEach(([label, a, z], j) => {\n          let x = 78 + j * 180,\n            y = Y(Math.max(a, z)),\n            h = Math.abs(z - a) * 1.17,\n            cl = j === 5 ? b : z \u003c a ? n : c\n          e +=\n            rect13(x, y, 132, h, cl, 4, motion(j * 0.12, 'grow')) +\n            txt(x + 66, y + h / 2 + 9, signed(z - a), 28, 'white', 700, 'middle', motion(0.2 + j * 0.12)) +\n            txt(x + 66, 584, label, 21, white, 600, 'middle')\n          if (j \u003c 5) e += line13(x + 132, Y(z), x + 180, Y(z), m, 'stroke-dasharray=\"5 5\" stroke-width=\"2\"')\n        })\n        e += txt(902, 475, '+141 万元', 33, c, 700) + txt(902, 505, '两家超额合计', 18, m)\n      }\n      if (i === 5) {\n        let total = 3741 + 6 * s.pace,\n          delta = total - 4743,\n          x = 65 + (1040 * 6 * s.pace) / 1300,\n          target = 65 + (1040 * 1002) / 1300\n        e +=\n          txt(65, 252, '剩余日均 / 万元', 20, m) +\n          txt(64, 339, num(s.pace), 71, c, 700) +\n          txt(475, 252, '预计全月 / 万元', 20, m) +\n          txt(473, 339, num(total), 71, white, 700) +\n          txt(895, 252, '预计差额 / 万元', 20, m) +\n          txt(892, 339, signed(delta), 62, delta \u003c 0 ? n : c, 700)\n        e +=\n          rect13(65, 392, 1040, 25, m, 6, 'opacity=\".21\"') +\n          rect13(65, 392, x - 65, 25, delta \u003c 0 ? b : c, 6) +\n          line13(target, 378, target, 431, white, 'stroke-width=\"3\"') +\n          txt(target, 458, '达标线 167 万元 / 天', 19, white, 600, 'middle')\n        e += txt(66, 585, '预计全月 = 已完成 3,741 万元 + 剩余 6 天 × 日均完成额。仅作情景测算。', 18, m)\n      }\n      if (i === 6) {\n        for (let j = 0; j \u003c 22; j++)\n          e +=\n            '\u003cpath d=\"M-30 ' +\n            (537 + j * 5) +\n            ' Q350 ' +\n            (675 + j * 6) +\n            ' 760 ' +\n            (491 + j * 7) +\n            ' T1240 ' +\n            (342 + j * 9) +\n            '\" fill=\"none\" stroke=\"' +\n            b +\n            '\" opacity=\".23\" stroke-width=\"1.8\"/>'\n        let actions = [\n          ['12.27', '4,075', '核实缺口', 'D机构逐笔核对预计确认日'],\n          ['12.29', '4,409', '调整资源', '按实际差额重排跟进顺序'],\n          ['12.31', '4,743', '核对入账', '按最终确认金额复核达成率'],\n        ]\n        actions.forEach(([date, v, title, body], j) => {\n          let x = 64 + 367 * j,\n            y = 405 - 46 * j\n          e +=\n            '\u003cg ' +\n            motion(j * 0.18) +\n            '>' +\n            txt(x, y - 46, date, 22, m, 600) +\n            txt(x, y + 25, v, 64, c, 700) +\n            txt(x + 183, y + 23, '万元', 20, m) +\n            line13(x, y + 54, x + 310, y + 54, b, 'stroke-width=\"3\"') +\n            txt(x, y + 104, title, 28, white, 700) +\n            txt(x, y + 144, body, 19, m) +\n            '\u003c/g>'\n        })\n      }\n      return '\u003csvg viewBox=\"0 0 1200 675\" aria-label=\"' + labels13[i] + '\">' + e + '\u003c/svg>'\n    }\n    function day13(j) {\n      let v = daily13[j]\n      $('.tooltip').textContent =\n        '12 月 ' + (j + 1) + ' 日　完成 ' + v + ' 万元，较日目标 ' + signed(v - 153) + ' 万元。'\n    }\n    function setPace(v) {\n      s.pace = +v\n      $('#pace').value = v\n      $('.deckstage>svg').outerHTML = art13()\n    }\n    function deckCard() {\n      let i = s.page,\n        p = s.pages[i],\n        title = esc(p[0])\n      if (!i && p[0] === '华南区经营复盘') title = '华南区\u003cspan>经营复盘\u003c/span>'\n      return (\n        '\u003csection class=\"deckstage ' +\n        ['', 'paper', 'forest'][s.theme] +\n        ' ' +\n        ([2, 4].includes(i) ? 'bright' : '') +\n        ' ' +\n        (!i ? 'cover' : '') +\n        '\">' +\n        art13() +\n        '\u003cdiv class=\"dhead\">\u003cstrong>\u003ci>\u003c/i>华南区　/　' +\n        labels13[i] +\n        '\u003c/strong>\u003cspan>2026 年 12 月\u003c/span>\u003c/div>\u003ch2>' +\n        title +\n        '\u003c/h2>\u003cp class=\"lead\">' +\n        esc(p[1]) +\n        '\u003c/p>' +\n        (i === 2 ? '\u003cdiv class=\"tooltip\">指向折线查看当日业绩　·　单位为万元\u003c/div>' : '') +\n        (i === 5\n          ? '\u003cdiv class=\"scenario\">\u003cbutton onclick=\"setPace(149.64)\">沿用日均\u003c/button>\u003cspan>120\u003c/span>\u003cinput id=\"pace\" type=\"range\" min=\"120\" max=\"210\" step=\"0.01\" aria-label=\"剩余日均完成额\" value=\"' +\n            s.pace +\n            '\" oninput=\"setPace(this.value)\">\u003cspan>210\u003c/span>\u003cbutton onclick=\"setPace(167)\">回到达标线\u003c/button>\u003c/div>'\n          : '') +\n        '\u003cdiv class=\"dfoot\">\u003cspan>模拟经营数据　/　截至 12 月 25 日\u003c/span>\u003cb>0' +\n        (i + 1) +\n        '　/　07\u003c/b>\u003c/div>\u003c/section>'\n      )\n    }\n    function slide() {\n      let i = s.page,\n        p = s.pages[i],\n        solo = document.body.classList.contains('showonly')\n      return [\n        '\u003cdiv class=\"chapters\">' +\n          labels13\n            .map(\n              (v, j) =>\n                '\u003cbutton class=\"' +\n                (i === j ? 'chosen' : '') +\n                '\" onclick=\"go13(' +\n                j +\n                ')\">\u003cb>0' +\n                (j + 1) +\n                '\u003c/b>' +\n                v +\n                '\u003c/button>',\n            )\n            .join('') +\n          '\u003c/div>\u003cdiv class=\"edtools\">\u003cselect aria-label=\"演示主题\" onchange=\"s.theme=+this.value;render()\">' +\n          opt(['午夜蓝', '明亮白', '松石绿'], s.theme) +\n          '\u003c/select>\u003cbutton onclick=\"edit13()\">编辑本页\u003c/button>\u003c/div>',\n        deckCard() +\n          '\u003cdiv class=\"deckbar\">\u003cbutton onclick=\"flip(-1)\" ' +\n          (!i ? 'disabled' : '') +\n          '>‹ 上一页\u003c/button>\u003cbutton class=\"primary\" onclick=\"flip(1)\">' +\n          (i === 6 ? '回到封面' : '下一页 ›') +\n          '\u003c/button>\u003cdiv class=\"dots\">' +\n          labels13\n            .map(\n              (v, j) =>\n                '\u003cbutton class=\"' +\n                (i === j ? 'current' : '') +\n                '\" aria-label=\"转至' +\n                v +\n                '\" onclick=\"go13(' +\n                j +\n                ')\">\u003c/button>',\n            )\n            .join('') +\n          '\u003c/div>\u003cbutton class=\"right\" onclick=\"render(true)\">重播动效\u003c/button>\u003cbutton onclick=\"full()\">全屏切换\u003c/button>' +\n          (solo\n            ? '\u003cbutton onclick=\"document.body.classList.remove(\\'showonly\\');render()\">灵感中心\u003c/button>'\n            : '') +\n          '\u003c/div>\u003cdetails class=\"speak\" ' +\n          (s.notes ? 'open' : '') +\n          ' ontoggle=\"if(this.isConnected&&k===1)s.notes=this.open\">\u003csummary>演讲备注\u003c/summary>\u003cp>' +\n          esc(p[2]) +\n          '\u003c/p>\u003c/details>',\n      ]\n    }\n    function edit13() {\n      let p = s.pages[s.page]\n      popup(\n        '编辑第 ' + (s.page + 1) + ' 页',\n        '\u003cdiv>\u003clabel>标题\u003c/label>\u003cinput required style=\"width:100%\" id=\"title13\" maxlength=\"' +\n          (s.page === 0 ? 8 : 23) +\n          '\" value=\"' +\n          esc(p[0]) +\n          '\">\u003clabel>导语\u003c/label>\u003ctextarea rows=\"3\" maxlength=\"' +\n          (s.page === 0 ? 36 : 50) +\n          '\" id=\"body13\">' +\n          esc(p[1]) +\n          '\u003c/textarea>\u003clabel>演讲备注\u003c/label>\u003ctextarea rows=\"4\" id=\"notes13\">' +\n          esc(p[2]) +\n          '\u003c/textarea>\u003csmall>图表使用固定示例数据。\u003c/small>\u003cbutton class=\"main right\" onclick=\"save13()\">保存修改\u003c/button>\u003c/div>',\n      )\n    }\n    function save13() {\n      s.pages[s.page] = ['#title13', '#body13', '#notes13'].map((v) => $(v).value.trim())\n      $('dialog').close()\n      render()\n    }\n    function go13(i) {\n      s.page = i\n      render()\n    }\n    function flip(n) {\n      go13(Math.max(0, s.page + n) % 7)\n    }\n    document.addEventListener('keydown', (e) => {\n      if (e.key === 'Escape') document.body.classList.remove('expandView')\n      if (\n        k !== 1 ||\n        $('dialog').open ||\n        $('main').hidden ||\n        /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) ||\n        e.metaKey ||\n        e.ctrlKey ||\n        e.altKey\n      )\n        return\n      if (['ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Home', 'End', 'f', 'F'].includes(e.key)) {\n        e.preventDefault()\n        if (e.key.toLowerCase() === 'f') full()\n        else if (e.key === 'Home' || e.key === 'End') go13(e.key === 'Home' ? 0 : 6)\n        else flip(['ArrowLeft', 'PageUp'].includes(e.key) ? -1 : 1)\n      }\n    })\n    let start13\n    document.addEventListener(\n      'touchstart',\n      (e) => {\n        start13 = e.target.closest('.deckstage') && !e.target.closest('.scenario') ? e.touches[0] : null\n      },\n      { passive: true },\n    )\n    document.addEventListener('touchend', (e) => {\n      if (!start13 || k !== 1) return\n      let x = e.changedTouches[0].clientX - start13.clientX,\n        y = e.changedTouches[0].clientY - start13.clientY\n      if (Math.abs(x) > 50 && Math.abs(x) > Math.abs(y) * 1.5) flip(x \u003c 0 ? 1 : -1)\n      start13 = null\n    })\n    const services = [\n        ['客户端', '提交订单请求，展示最新状态。'],\n        ['网关', '校验身份并将请求路由到订单服务。'],\n        ['订单', '记录订单状态，协调支付和库存。'],\n        ['库存', '锁定可用商品，避免重复出售。'],\n        ['支付', '创建支付单并返回交易状态。'],\n        ['通知', '投递订单进度提醒。'],\n        ['数据库', '保存订单及状态变更记录。'],\n      ],\n      routes = [\n        [0, 1, 2, 3, 6],\n        [0, 1, 2, 4, 5],\n        [0, 1, 2, 6],\n      ]\n    const icons = [\n      'M3 4h18v13H3z M8 21h8 M12 17v4',\n      'M12 2l9 4v6q-1 7-9 10Q4 19 3 12V6z M8 12l3 3 5-6',\n      'M6 4H4v18h16V4h-3 M8 2h8v5H8z M8 12h8 M8 16h5',\n      'M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5 M12 12v10 M8 5l9 5',\n      'M2 5h20v15H2z M2 10h20 M6 15h4',\n      'M4 17h16l-2-4V9a6 6 0 0 0-12 0v4z M10 21h4 M12 2v1',\n      'M3 6a9 4 0 1 0 18 0a9 4 0 1 0-18 0 M3 6v12a9 4 0 0 0 18 0V6 M3 12a9 4 0 0 0 18 0',\n    ]\n    let timer\n    function stopFlow() {\n      clearInterval(timer)\n      timer = null\n    }\n    function jump(i) {\n      stopFlow()\n      s.step = i\n      s.pick = routes[s.route][i]\n      render()\n    }\n    function play() {\n      if (timer) {\n        stopFlow()\n        render()\n        return\n      }\n      let r = routes[s.route]\n      if (s.step === r.length - 1) s.step = 0\n      s.pick = r[s.step]\n      timer = setInterval(() => {\n        s.pick = r[++s.step]\n        if (s.step === r.length - 1) stopFlow()\n        render()\n      }, 1400)\n      render()\n    }\n    function inspectNode(i) {\n      stopFlow()\n      s.pick = i\n      let v = routes[s.route].indexOf(i)\n      if (v >= 0) s.step = v\n      render()\n    }\n    function architecture() {\n      let r = routes[s.route],\n        names = ['下单与锁库存', '支付并发送通知', '查询订单'],\n        pos = [\n          [9, 50],\n          [29, 50],\n          [49, 50],\n          [69, 18],\n          [69, 82],\n          [90, 82],\n          [90, 18],\n        ],\n        colors = ['#3673bd', '#238478', '#7154ce', '#b9721a', '#187e80', '#496bb9', '#4463a3']\n      let lines = [\n        [0, 1, 'M90 150H290'],\n        [1, 2, 'M290 150H490'],\n        [2, 3, 'M490 150H573Q590 150 590 133V71Q590 54 607 54H690'],\n        [3, 6, 'M690 54H900'],\n        [2, 4, 'M490 150H573Q590 150 590 167V229Q590 246 607 246H690'],\n        [4, 5, 'M690 246H900'],\n        [2, 6, 'M490 150H883Q900 150 900 133V54'],\n      ]\n      let graph =\n        '\u003cdiv class=\"network\">\u003csvg viewBox=\"0 0 1000 300\" preserveAspectRatio=\"none\">' +\n        lines\n          .map(([a, b, d]) => {\n            let hit = r.some((v, i) => a === v && r[i + 1] === b)\n            return (\n              '\u003cpath d=\"' +\n              d +\n              '\" fill=\"none\" stroke=\"' +\n              (hit ? '#8c74e1' : '#d8e0ee') +\n              '\" stroke-width=\"' +\n              (hit ? 3 : 1.7) +\n              '\" vector-effect=\"non-scaling-stroke\"/>' +\n              (hit\n                ? '\u003cpath class=\"flow\" d=\"' +\n                  d +\n                  '\" fill=\"none\" stroke=\"#5133ab\" stroke-width=\"2.5\" vector-effect=\"non-scaling-stroke\"/>'\n                : '')\n            )\n          })\n          .join('') +\n        '\u003c/svg>' +\n        services\n          .map(\n            ([name], i) =>\n              '\u003cbutton class=\"svc ' +\n              (i === s.pick ? 'focus' : r.includes(i) ? 'part' : '') +\n              '\" aria-label=\"' +\n              name +\n              '\" style=\"left:' +\n              pos[i][0] +\n              '%;top:' +\n              pos[i][1] +\n              '%;--ic:' +\n              colors[i] +\n              '\" onclick=\"inspectNode(' +\n              i +\n              ')\">\u003csvg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\u003cpath d=\"' +\n              icons[i] +\n              '\"/>\u003c/svg>' +\n              name +\n              (r.includes(i) ? '\u003csup>' + (r.indexOf(i) + 1) + '\u003c/sup>' : '') +\n              '\u003c/button>',\n          )\n          .join('') +\n        '\u003c/div>'\n      return [\n        '\u003clabel>业务流程\u003c/label>\u003cselect onchange=\"s.route=+this.value;jump(0)\">' +\n          opt(names, s.route) +\n          '\u003c/select>\u003cdiv class=\"steps\">' +\n          r\n            .map(\n              (id, i) =>\n                '\u003cbutton class=\"' +\n                (s.pick === id ? 'current' : '') +\n                '\" onclick=\"jump(' +\n                i +\n                ')\">\u003ci>' +\n                (i + 1) +\n                '\u003c/i>' +\n                services[id][0] +\n                '\u003cspan>' +\n                (s.pick === id ? '查看中' : '') +\n                '\u003c/span>\u003c/button>',\n            )\n            .join('') +\n          '\u003c/div>\u003cdiv class=\"stepactions\">\u003cbutton class=\"play\" onclick=\"play()\">' +\n          (timer ? '暂停' : '▷ 自动演示') +\n          '\u003c/button>\u003cbutton onclick=\"jump(' +\n          ((s.step + 1) % r.length) +\n          ')\">' +\n          (s.step === r.length - 1 ? '回到起点' : '下一步') +\n          '\u003c/button>\u003c/div>',\n        '\u003cdiv class=\"screen mapbox\">\u003cdiv class=\"row maphead\">\u003ch3>订单系统\u003c/h3>\u003csmall class=\"right\">' +\n          names[s.route] +\n          '\u003c/small>\u003c/div>' +\n          graph +\n          '\u003cdiv class=\"mapfoot row\">\u003cb>' +\n          services[s.pick][0] +\n          '\u003c/b>\u003cspan>' +\n          services[s.pick][1] +\n          '\u003c/span>\u003c/div>\u003c/div>',\n      ]\n    }\n    function slider(i, title, v, min, max, inc, fn) {\n      return (\n        '\u003clabel>\u003cspan class=\"rangeval\" id=\"v' +\n        i +\n        '\">' +\n        v +\n        '\u003c/span>' +\n        title +\n        '\u003c/label>\u003cinput aria-label=\"' +\n        title +\n        '\" type=\"range\" value=\"' +\n        v +\n        '\" min=\"' +\n        min +\n        '\" max=\"' +\n        max +\n        '\" step=\"' +\n        inc +\n        '\" oninput=\"document.getElementById(\\'v' +\n        i +\n        \"').textContent=this.value;\" +\n        fn +\n        ';render(true)\">'\n      )\n    }\n    function calc([n, d, t, c]) {\n      let dev = Math.ceil((n * 2) / d),\n        test = Math.ceil((n * 0.5) / t),\n        days = dev + test\n      return { dev, test, days, cost: days * (d + t) * c, people: d + t }\n    }\n    function sandbox() {\n      let a = calc(s.v),\n        b = calc(s.base),\n        unit = Math.ceil(Math.max(a.days, b.days) / 4),\n        top = unit * 4,\n        dc = a.cost - b.cost,\n        dt = a.days - b.days\n      function lane(name, x, base) {\n        return (\n          '\u003cdiv class=\"lane ' +\n          (base ? 'base' : '') +\n          '\">\u003cspan>' +\n          name +\n          '\u003c/span>\u003cdiv>' +\n          [x.dev, x.test]\n            .map(\n              (n, i) =>\n                '\u003ci title=\"' +\n                (i ? '测试' : '开发') +\n                n +\n                ' 天\" style=\"width:' +\n                (100 * n) / top +\n                '%\">' +\n                (n / top > 0.1 ? n : '') +\n                '\u003c/i>',\n            )\n            .join('') +\n          '\u003c/div>\u003cb>' +\n          x.days +\n          ' 天\u003c/b>\u003c/div>'\n        )\n      }\n      function diff(n, u, l, h) {\n        return n === 0 ? '与基线持平' : (n \u003c 0 ? l : h) + Math.abs(n).toLocaleString() + u\n      }\n      let explanation =\n        diff(dt, ' 天', '提前 ', '延后 ') + '，成本' + diff(dc, ' 元', '减少 ', '增加 ') + '。'\n      let metrics = [\n        ['预计工期', a.days, '天', dt, diff(dt, ' 天', '缩短 ', '增加 ')],\n        ['人力成本', +(a.cost / 1e4).toFixed(2), '万元', dc, diff(dc, ' 元', '节省 ', '增加 ')],\n        ['团队规模', a.people, '人', 0, s.v[1] + ' 开发 · ' + s.v[2] + ' 测试'],\n      ]\n      return [\n        '\u003cdiv class=\"presets\">' +\n          ['精简团队', '增配开发', '增配测试']\n            .map(\n              (t, i) =>\n                '\u003cbutton onclick=\"s.v.splice(1,2,...[[4,2],[8,2],[6,4]][' +\n                i +\n                ']);render()\">' +\n                t +\n                '\u003c/button>',\n            )\n            .join('') +\n          '\u003c/div>' +\n          s.v\n            .map((v, i) =>\n              slider(\n                i,\n                ['需求数', '开发人数', '测试人数', '人均日成本（元）'][i],\n                v,\n                [10, 1, 1, 400][i],\n                [200, 16, 8, 3000][i],\n                [5, 1, 1, 100][i],\n                's.v[' + i + ']=+this.value',\n              ),\n            )\n            .join('') +\n          '\u003cbutton class=\"wide\" onclick=\"s.base=s.v.slice();render()\">将当前方案设为基线\u003c/button>',\n        '\u003cdiv class=\"screen compare\">\u003cdiv class=\"route\">\u003ch3>交付方案对比\u003c/h3>\u003csmall>基线　' +\n          b.people +\n          ' 人 · ' +\n          b.days +\n          ' 天 · ' +\n          +(b.cost / 1e4).toFixed(2) +\n          ' 万元\u003c/small>\u003c/div>\u003cdiv class=\"nums\">' +\n          metrics\n            .map(\n              ([l, v, u, n, t]) =>\n                '\u003cdiv>\u003csmall>' +\n                l +\n                '\u003c/small>\u003cb>' +\n                v +\n                '\u003cspan>' +\n                u +\n                '\u003c/span>\u003c/b>\u003cem class=\"' +\n                (n > 0 ? 'up' : n \u003c 0 ? 'down' : '') +\n                '\">' +\n                t +\n                '\u003c/em>\u003c/div>',\n            )\n            .join('') +\n          '\u003c/div>\u003cdiv class=\"gantt\">\u003cdiv class=\"row\">\u003cb>项目排期\u003c/b>\u003csmall class=\"key right\">开发\u003c/small>\u003csmall class=\"key test\">测试\u003c/small>\u003c/div>\u003cdiv class=\"axis\">\u003cspan>\u003c/span>\u003cdiv>' +\n          [0, 1, 2, 3, 4].map((i) => '\u003cspan>' + i * unit + '\u003c/span>').join('') +\n          '\u003c/div>\u003c/div>' +\n          lane('基线', b, true) +\n          lane('当前', a, false) +\n          '\u003c/div>\u003cdiv class=\"balance\">\u003cb>' +\n          explanation +\n          '\u003c/b>\u003cbr>当前开发 ' +\n          a.dev +\n          ' 天，测试 ' +\n          a.test +\n          ' 天。' +\n          (dt \u003c 0 && dc > 0 ? '每提前一天多投入 ' + Math.round(dc / -dt).toLocaleString() + ' 元。' : '') +\n          '\u003c/div>\u003cdetails ' +\n          (s.open ? 'open' : '') +\n          ' ontoggle=\"if(this.isConnected&&k===4)s.open=this.open\">\u003csummary>基线参数与计算假设\u003c/summary>\u003cp>基线为 ' +\n          s.base[0] +\n          ' 项需求、' +\n          s.base[1] +\n          ' 名开发、' +\n          s.base[2] +\n          ' 名测试，人均每天 ' +\n          s.base[3] +\n          ' 元。每项需求需开发 2 人日、测试 0.5 人日。两阶段串行，各自除以相应人数向上取整。全员全周期计费，未计等待及沟通成本。天数均为工作日。\u003c/p>\u003c/details>\u003c/div>',\n      ]\n    }\n\n    function protoData() {\n      return {\n        page: 0,\n        wireframe: false,\n        state: 0,\n        mobile: false,\n        showPins: true,\n        filter: 'all',\n        onlyOverdue: false,\n        selectedId: 0,\n        rejecting: false,\n        rejectReason: '',\n        rejectErr: '',\n        form: {\n          title: '客户演示用便携投影仪 2 台',\n          dept: '市场部',\n          amount: '4800',\n          urgency: '常规',\n          reason: '华南客户现场方案汇报使用，预计下周二前到位。',\n        },\n        formErr: '',\n        activePin: [0, 0, 0],\n        records: [\n          {\n            id: 'CG-1042',\n            title: '研发部外接 4K 显示器 4 台',\n            user: '林晨',\n            dept: '研发部',\n            amount: 11200,\n            due: '12 月 30 日',\n            status: 'pending',\n            overdue: true,\n            item: '27 寸 4K 显示器 × 4（单价 ¥2,800）',\n            reason: '新入职研发与测试同事工位配套。',\n            budgetLeft: 10000,\n            note: '',\n          },\n          {\n            id: 'CG-1041',\n            title: '客户调研录音笔与无线麦',\n            user: '周明',\n            dept: '市场部',\n            amount: 2680,\n            due: '12 月 29 日',\n            status: 'pending',\n            overdue: false,\n            item: '降噪录音笔 × 2、领夹麦 × 1',\n            reason: 'Q1 访谈与需求调研现场采集。',\n            budgetLeft: 8500,\n            note: '',\n          },\n          {\n            id: 'CG-1039',\n            title: '会议室无线投屏器 2 套',\n            user: '陈悦',\n            dept: '行政部',\n            amount: 3960,\n            due: '12 月 27 日',\n            status: 'approved',\n            overdue: false,\n            item: '4K 无线投屏器 × 2（单价 ¥1,980）',\n            reason: '3 楼大会议室老旧转接头替换。',\n            budgetLeft: 12000,\n            note: '部门主管已批准，已转财务复核。',\n          },\n          {\n            id: 'CG-1036',\n            title: '测试机备用电源批次',\n            user: '许宁',\n            dept: '研发部',\n            amount: 14500,\n            due: '12 月 26 日',\n            status: 'rejected',\n            overdue: false,\n            item: '移动电源与快充套装 × 20',\n            reason: '实验室测试机续航保障。',\n            budgetLeft: 10000,\n            note: '单笔超过 1 万元，请补充两家供应商比价单后重提。',\n          },\n        ],\n        pins: [\n          [\n            {\n              target: '超期提醒阈值',\n              text: '待审批超过 24 小时是否置顶提醒，并自动抄送部门总监？待业务确认小时数。',\n              done: false,\n            },\n            {\n              target: '列表展示字段',\n              text: '业务确认列表保留单号、事项、申请人、金额、状态 5 列，去掉部门列避免窄屏拥挤。',\n              done: true,\n            },\n          ],\n          [\n            {\n              target: '预算余量实时提示',\n              text: '金额超出部门本月预算余量时，仅作预警提醒还是直接禁止批准？需财务确认。',\n              done: false,\n            },\n            {\n              target: '退回必填原因',\n              text: '已确认：点击「退回修改」必须填写原因，审批人提交后同步回写给申请人。',\n              done: true,\n            },\n          ],\n          [\n            {\n              target: '万元加签规则',\n              text: '预估金额达到 10,000 元时，表单底部自动提示追加总监审批，并要求填写比价说明。',\n              done: false,\n            },\n          ],\n        ],\n      }\n    }\n    const protoPages = ['申请列表', '审批详情', '新建申请']\n    const protoStatusLabel = { pending: '待审批', approved: '已通过', rejected: '已退回' }\n    function pinBtn(pageIdx, pinIdx) {\n      if (!s.showPins) return ''\n      let pin = s.pins[pageIdx][pinIdx]\n      if (!pin) return ''\n      let act = s.activePin[pageIdx] === pinIdx\n      return (\n        '\u003cbutton type=\"button\" class=\"ppin ' +\n        (act ? 'active ' : '') +\n        (pin.done ? 'done' : '') +\n        '\" title=\"' +\n        esc(pin.target) +\n        '\" aria-label=\"批注 ' +\n        (pinIdx + 1) +\n        '：' +\n        esc(pin.target) +\n        '\" onclick=\"event.stopPropagation();pickPin(' +\n        pinIdx +\n        ')\">' +\n        (pinIdx + 1) +\n        '\u003c/button>'\n      )\n    }\n    function extraPins(pageIdx, startIdx) {\n      if (!s.showPins) return ''\n      let out = ''\n      for (let i = startIdx; i \u003c (s.pins[pageIdx] || []).length; i++) out += pinBtn(pageIdx, i)\n      return out\n    }\n    function pickPin(idx) {\n      s.activePin[s.page] = idx\n      render()\n    }\n    function togglePinDone() {\n      let pin = s.pins[s.page][s.activePin[s.page]]\n      if (!pin) return\n      pin.done = !pin.done\n      render()\n    }\n    function openAddPin() {\n      popup(\n        '记录需求批注 · ' + protoPages[s.page],\n        '\u003cdiv>\u003clabel>关联区域或字段\u003c/label>\u003cinput id=\"pin-target\" style=\"width:100%\" maxlength=\"24\" placeholder=\"例如：附件上传、批量审批按钮\">\u003clabel>沟通意见或待确认问题\u003c/label>\u003ctextarea id=\"pin-text\" rows=\"4\" maxlength=\"160\" placeholder=\"写下业务方刚刚提出的修改建议或确认结论\">\u003c/textarea>\u003cdiv class=\"row\">\u003cbutton class=\"plain\" onclick=\"$(\\'dialog\\').close()\">取消\u003c/button>\u003cbutton class=\"main right\" onclick=\"saveNewPin()\">添加到当前页\u003c/button>\u003c/div>\u003c/div>',\n      )\n      setTimeout(() => $('#pin-target')?.focus(), 30)\n    }\n    function saveNewPin() {\n      let target = $('#pin-target').value.trim(),\n        text = $('#pin-text').value.trim()\n      if (!target || !text) {\n        $('#pin-target').focus()\n        return\n      }\n      s.pins[s.page].push({ target, text, done: false })\n      s.activePin[s.page] = s.pins[s.page].length - 1\n      s.showPins = true\n      $('dialog').close()\n      render()\n    }\n    function exportProtoNotes() {\n      let all = s.pins.flat(),\n        done = all.filter((x) => x.done).length\n      let lines = [\n        '办公采购审批台 · 需求原型评审纪要',\n        '展示风格：' + (s.wireframe ? '线框图' : '高保真') + ' · 批注确认进度：' + done + ' / ' + all.length,\n        '',\n      ]\n      protoPages.forEach((name, idx) => {\n        lines.push('【0' + (idx + 1) + ' ' + name + '】')\n        if (!s.pins[idx].length) lines.push('- 暂无批注')\n        else\n          s.pins[idx].forEach((p, j) => {\n            lines.push((j + 1) + '. [' + (p.done ? '已确认' : '待确认') + '] ' + p.target + '：' + p.text)\n          })\n        lines.push('')\n      })\n      popup(\n        '需求评审纪要',\n        '\u003cp>按当前原型页面与批注整理，可直接复制发给业务方确认。\u003c/p>\u003ctextarea id=\"summary\" rows=\"10\">' +\n          esc(lines.join('\\n').trim()) +\n          '\u003c/textarea>\u003cbutton class=\"main\" onclick=\"copyX(this)\">复制需求纪要\u003c/button>',\n      )\n    }\n    function openProtoDetail(idx) {\n      s.selectedId = idx\n      s.page = 1\n      s.rejecting = false\n      s.rejectErr = ''\n      if (s.state === 1) s.state = 0\n      render()\n    }\n    function approveProto() {\n      let rec = s.records[s.selectedId]\n      if (!rec) return\n      rec.status = 'approved'\n      rec.overdue = false\n      rec.note = '部门审批已通过，已自动流转至财务复核。'\n      s.rejecting = false\n      s.rejectErr = ''\n      render()\n    }\n    function confirmRejectProto() {\n      let rec = s.records[s.selectedId]\n      if (!rec) return\n      let reason = s.rejectReason.trim()\n      if (!reason) {\n        s.rejectErr = '退回修改时必须填写原因。'\n        render()\n        return\n      }\n      rec.status = 'rejected'\n      rec.overdue = false\n      rec.note = reason\n      s.rejecting = false\n      s.rejectReason = ''\n      s.rejectErr = ''\n      render()\n    }\n    function reopenProto() {\n      let rec = s.records[s.selectedId]\n      if (!rec) return\n      rec.status = 'pending'\n      rec.note = ''\n      s.rejecting = false\n      s.rejectErr = ''\n      render()\n    }\n    function submitProtoForm() {\n      let title = s.form.title.trim(),\n        amt = Number(s.form.amount),\n        reason = s.form.reason.trim()\n      if (!title) {\n        s.formErr = '请填写采购事项名称。'\n        render()\n        return\n      }\n      if (!amt || amt \u003c= 0) {\n        s.formErr = '请填写大于 0 的预估金额。'\n        render()\n        return\n      }\n      if ((amt >= 10000 || s.state === 2) && reason.length \u003c 6) {\n        s.formErr = '单笔满 10,000 元需补充不少于 6 字的用途与比价说明。'\n        render()\n        return\n      }\n      let nextNo = 1043 + Math.max(0, s.records.length - 4)\n      s.records.unshift({\n        id: 'CG-' + nextNo,\n        title,\n        user: '当前演示人',\n        dept: s.form.dept,\n        amount: Math.round(amt),\n        due: '1 月 5 日',\n        status: 'pending',\n        overdue: s.form.urgency === '加急',\n        item: title + '（' + s.form.urgency + '）',\n        reason: reason || '业务部门日常采购需求。',\n        budgetLeft: 10000,\n        note: '',\n      })\n      s.selectedId = 0\n      s.filter = 'all'\n      s.onlyOverdue = false\n      s.state = 0\n      s.formErr = ''\n      s.page = 0\n      render()\n    }\n    function proto() {\n      let allPins = s.pins.flat(),\n        donePins = allPins.filter((x) => x.done).length,\n        pagePins = s.pins[s.page] || [],\n        curPinIdx = Math.min(s.activePin[s.page] || 0, Math.max(0, pagePins.length - 1)),\n        curPin = pagePins[curPinIdx]\n      s.activePin[s.page] = curPinIdx\n\n      let sideHtml =\n        '\u003clabel>页面流程\u003c/label>\u003cdiv class=\"pnav\">' +\n        protoPages\n          .map(\n            (name, idx) =>\n              '\u003cbutton class=\"' +\n              (s.page === idx ? 'chosen' : '') +\n              '\" onclick=\"s.page=' +\n              idx +\n              ';s.rejecting=false;render()\">\u003cb>0' +\n              (idx + 1) +\n              '\u003c/b>' +\n              name +\n              '\u003cspan>' +\n              s.pins[idx].length +\n              ' 批注\u003c/span>\u003c/button>',\n          )\n          .join('') +\n        '\u003c/div>\u003clabel>展示风格\u003c/label>\u003cdiv class=\"pseg-side\">\u003cbutton class=\"' +\n        (s.wireframe ? 'active' : '') +\n        '\" onclick=\"s.wireframe=true;render()\">线框图\u003c/button>\u003cbutton class=\"' +\n        (!s.wireframe ? 'active' : '') +\n        '\" onclick=\"s.wireframe=false;render()\">高保真\u003c/button>\u003c/div>\u003clabel>界面状态\u003c/label>\u003cdiv class=\"pstates\">' +\n        ['常规', '空状态', '预警']\n          .map(\n            (v, idx) =>\n              '\u003cbutton class=\"' +\n              (s.state === idx ? 'on' : '') +\n              '\" onclick=\"s.state=' +\n              idx +\n              ';s.onlyOverdue=false;s.formErr=\\'\\';s.rejectErr=\\'\\';render()\">' +\n              v +\n              '\u003c/button>',\n          )\n          .join('') +\n        '\u003c/div>\u003cdiv class=\"pprog\">\u003cspan>评审确认进度\u003c/span>\u003cstrong>' +\n        donePins +\n        ' / ' +\n        allPins.length +\n        ' 已确认\u003c/strong>\u003c/div>'\n\n      let canvasHtml = ''\n      if (s.page === 0) {\n        let counts = {\n          all: s.records.length,\n          pending: s.records.filter((r) => r.status === 'pending').length,\n          approved: s.records.filter((r) => r.status === 'approved').length,\n          rejected: s.records.filter((r) => r.status === 'rejected').length,\n        }\n        let rows =\n          s.state === 1\n            ? []\n            : s.records\n                .map((r, idx) => ({ r, idx }))\n                .filter(({ r }) => (s.filter === 'all' ? true : r.status === s.filter))\n                .filter(({ r }) => (s.onlyOverdue ? r.overdue || (r.status === 'pending' && r.amount >= 10000) : true))\n        let overdueCount = s.records.filter((r) => r.status === 'pending' && (r.overdue || r.amount >= 10000)).length\n        let headFocus = s.showPins && curPinIdx === 0 ? ' pfocus' : '',\n          listFocus = s.showPins && curPinIdx === 1 ? ' pfocus' : ''\n        canvasHtml =\n          '\u003cdiv class=\"papp-head\">\u003ch4>采购申请' +\n          (s.wireframe ? '\u003cspan class=\"pwire-tag\">线框结构\u003c/span>' : '') +\n          extraPins(0, 2) +\n          '\u003c/h4>\u003cbutton class=\"papp-cta\" onclick=\"s.page=2;s.state=0;render()\">+ 新建申请\u003c/button>\u003c/div>' +\n          '\u003cdiv class=\"ptabs' +\n          headFocus +\n          '\">' +\n          [\n            ['all', '全部'],\n            ['pending', '待审批'],\n            ['approved', '已通过'],\n            ['rejected', '已退回'],\n          ]\n            .map(\n              ([key, label]) =>\n                '\u003cbutton class=\"' +\n                (s.filter === key ? 'on' : '') +\n                '\" onclick=\"s.filter=\\'' +\n                key +\n                '\\';s.onlyOverdue=false;render()\">' +\n                label +\n                ' ' +\n                (s.state === 1 ? 0 : counts[key]) +\n                '\u003c/button>',\n            )\n            .join('') +\n          pinBtn(0, 0) +\n          '\u003c/div>' +\n          (s.state === 2\n            ? '\u003cdiv class=\"palert\">\u003cspan>' +\n              Math.max(1, overdueCount) +\n              ' 笔高额或超 24 小时待审批单据，即将升级部门总监。\u003c/span>\u003cbutton onclick=\"s.onlyOverdue=!s.onlyOverdue;render()\">' +\n              (s.onlyOverdue ? '显示全部' : '只看超期') +\n              '\u003c/button>\u003c/div>'\n            : '') +\n          (!rows.length\n            ? '\u003cdiv class=\"pempty\">\u003csvg viewBox=\"0 0 48 48\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\">\u003crect x=\"9\" y=\"8\" width=\"30\" height=\"32\" rx=\"4\"/>\u003cpath d=\"M16 18h16M16 25h10M16 32h13\"/>\u003c/svg>\u003cp>暂无采购申请记录。\u003c/p>\u003cbutton class=\"papp-cta\" onclick=\"s.page=2;s.state=0;render()\">发起采购申请\u003c/button>\u003c/div>'\n            : '\u003cdiv class=\"plist' +\n              listFocus +\n              '\">\u003cdiv class=\"prow-head\">\u003cspan>单号\u003c/span>\u003cspan>采购事项' +\n              pinBtn(0, 1) +\n              '\u003c/span>\u003cspan>申请人\u003c/span>\u003cspan style=\"text-align:right\">金额\u003c/span>\u003cspan>状态\u003c/span>\u003c/div>' +\n              rows\n                .map(\n                  ({ r, idx }) =>\n                    '\u003cbutton class=\"prow\" onclick=\"openProtoDetail(' +\n                    idx +\n                    ')\">\u003cspan class=\"prow-id\">' +\n                    esc(r.id) +\n                    '\u003c/span>\u003cspan class=\"prow-title\">' +\n                    esc(r.title) +\n                    '\u003c/span>\u003cspan class=\"prow-user\">' +\n                    esc(r.user) +\n                    '\u003c/span>\u003cspan class=\"prow-amt\">¥' +\n                    r.amount.toLocaleString('zh-CN') +\n                    '\u003c/span>\u003cspan class=\"prow-st\">\u003cspan class=\"pbadge ' +\n                    r.status +\n                    '\">' +\n                    protoStatusLabel[r.status] +\n                    '\u003c/span>' +\n                    (r.overdue && r.status === 'pending' ? '\u003cspan class=\"pbadge overdue\">超期\u003c/span>' : '') +\n                    '\u003c/span>\u003c/button>',\n                )\n                .join('') +\n              '\u003c/div>')\n      } else if (s.page === 1) {\n        let rec = s.records[s.selectedId] || s.records[0]\n        if (s.state === 1 || !rec) {\n          canvasHtml =\n            '\u003cdiv class=\"pempty\">\u003csvg viewBox=\"0 0 48 48\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\">\u003crect x=\"8\" y=\"10\" width=\"32\" height=\"28\" rx=\"4\"/>\u003cpath d=\"M15 20h18M15 27h11\"/>\u003c/svg>\u003cp>当前未选中申请单。\u003c/p>\u003cbutton class=\"papp-cta\" onclick=\"s.page=0;s.state=0;render()\">前往列表选择\u003c/button>\u003c/div>'\n        } else {\n          let overBudget = rec.amount > rec.budgetLeft,\n            showWarn = s.state === 2 || overBudget,\n            f0 = s.showPins && curPinIdx === 0 ? ' pfocus' : '',\n            f1 = s.showPins && curPinIdx === 1 ? ' pfocus' : ''\n          let s2Class = rec.status === 'approved' ? 'done' : rec.status === 'rejected' ? 'rej' : 'now',\n            s3Class = rec.status === 'approved' ? 'now' : ''\n          canvasHtml =\n            '\u003cdiv class=\"papp-head\">\u003cdiv class=\"row\" style=\"gap:8px\">\u003cbutton class=\"pback\" onclick=\"s.page=0;render()\">← 返回列表\u003c/button>\u003ch4>' +\n            esc(rec.id) +\n            ' · ' +\n            esc(rec.title) +\n            extraPins(1, 2) +\n            '\u003c/h4>\u003c/div>\u003cspan class=\"pbadge ' +\n            rec.status +\n            '\">' +\n            protoStatusLabel[rec.status] +\n            '\u003c/span>\u003c/div>' +\n            '\u003cdiv class=\"pfacts' +\n            f0 +\n            '\">\u003cdiv>\u003csmall>申请人\u003c/small>\u003cb>' +\n            esc(rec.user) +\n            ' · ' +\n            esc(rec.dept) +\n            '\u003c/b>\u003c/div>\u003cdiv>\u003csmall>申请金额\u003c/small>\u003cb>¥' +\n            rec.amount.toLocaleString('zh-CN') +\n            '\u003c/b>\u003c/div>\u003cdiv>\u003csmall>期望交付\u003c/small>\u003cb>' +\n            esc(rec.due) +\n            '\u003c/b>\u003c/div>\u003cdiv>\u003csmall>预算校验' +\n            pinBtn(1, 0) +\n            '\u003c/small>\u003cb class=\"' +\n            (showWarn ? 'pwarn-txt' : '') +\n            '\">' +\n            (overBudget\n              ? '超余量 ¥' + (rec.amount - rec.budgetLeft).toLocaleString('zh-CN')\n              : '余量充足') +\n            '\u003c/b>\u003c/div>\u003c/div>' +\n            '\u003cdiv class=\"pbox\">\u003cdiv class=\"pbox-row\">\u003cb>' +\n            esc(rec.item) +\n            '\u003c/b>\u003cspan>合计 ¥' +\n            rec.amount.toLocaleString('zh-CN') +\n            '\u003c/span>\u003c/div>\u003csmall>申请说明：' +\n            esc(rec.reason) +\n            '\u003c/small>\u003c/div>' +\n            '\u003cdiv class=\"pflow\">\u003cdiv class=\"pflow-step done\">\u003cb>1. 提交申请\u003c/b>' +\n            esc(rec.user) +\n            ' · 已完成\u003c/div>\u003cdiv class=\"pflow-step ' +\n            s2Class +\n            '\">\u003cb>2. 部门审批\u003c/b>' +\n            (rec.status === 'approved' ? '已批准' : rec.status === 'rejected' ? '已退回修改' : '待主管处理') +\n            '\u003c/div>\u003cdiv class=\"pflow-step ' +\n            s3Class +\n            '\">\u003cb>3. 财务复核\u003c/b>' +\n            (rec.status === 'approved' ? '待复核归档' : '尚未到达') +\n            '\u003c/div>\u003c/div>' +\n            '\u003cdiv class=\"papprove' +\n            f1 +\n            '\">' +\n            (rec.status === 'pending'\n              ? s.rejecting\n                ? '\u003cinput id=\"prej-input\" placeholder=\"输入退回原因，例如：请补充两家比价单\" value=\"' +\n                  esc(s.rejectReason) +\n                  '\" oninput=\"s.rejectReason=this.value\">\u003cbutton class=\"plain\" onclick=\"s.rejecting=false;s.rejectErr=\\'\\';render()\">取消\u003c/button>\u003cbutton class=\"papp-cta\" onclick=\"confirmRejectProto()\">确认退回\u003c/button>' +\n                  pinBtn(1, 1) +\n                  (s.rejectErr ? '\u003cdiv class=\"perr\">' + esc(s.rejectErr) + '\u003c/div>' : '')\n                : '\u003cspan style=\"font-size:12px;color:#5a7384\">审批操作' +\n                  pinBtn(1, 1) +\n                  '\u003c/span>\u003cbutton class=\"prej-btn right\" onclick=\"s.rejecting=true;s.rejectErr=\\'\\';render()\">退回修改\u003c/button>\u003cbutton class=\"papp-cta\" onclick=\"approveProto()\">批准通过\u003c/button>'\n              : '\u003cdiv class=\"pdecide-msg\">\u003cspan>' +\n                esc(rec.note || '已完成审批操作。') +\n                '\u003c/span>' +\n                pinBtn(1, 1) +\n                '\u003c/div>\u003cbutton class=\"pback\" onclick=\"reopenProto()\">重置为待审批\u003c/button>') +\n            '\u003c/div>'\n        }\n      } else {\n        let amtVal = s.state === 1 ? '' : s.state === 2 && Number(s.form.amount) \u003c 10000 ? '12800' : s.form.amount,\n          titleVal = s.state === 1 ? '' : s.form.title,\n          reasonVal = s.state === 1 ? '' : s.form.reason,\n          highAmt = Number(amtVal) >= 10000 || s.state === 2,\n          f0 = s.showPins && curPinIdx === 0 ? ' pfocus' : ''\n        canvasHtml =\n          '\u003cdiv class=\"papp-head\">\u003ch4>新建采购申请' +\n          extraPins(2, 1) +\n          '\u003c/h4>\u003cbutton class=\"pback\" onclick=\"s.page=0;render()\">返回列表\u003c/button>\u003c/div>' +\n          '\u003cdiv class=\"pform\">\u003cdiv class=\"full\">\u003clabel>采购事项\u003c/label>\u003cinput value=\"' +\n          esc(titleVal) +\n          '\" placeholder=\"填写物品名称与数量\" oninput=\"s.form.title=this.value;if(s.state===1)s.state=0\">\u003c/div>\u003cdiv>\u003clabel>申请部门\u003c/label>\u003cselect onchange=\"s.form.dept=this.value\">' +\n          ['研发部', '市场部', '行政部', '运营部']\n            .map((d) => '\u003coption ' + (s.form.dept === d ? 'selected' : '') + '>' + d + '\u003c/option>')\n            .join('') +\n          '\u003c/select>\u003c/div>\u003cdiv class=\"' +\n          f0 +\n          '\">\u003clabel>预估金额（元）' +\n          pinBtn(2, 0) +\n          '\u003c/label>\u003cinput type=\"number\" min=\"1\" value=\"' +\n          esc(amtVal) +\n          '\" placeholder=\"输入金额\" oninput=\"s.form.amount=this.value;if(s.state===1)s.state=0;render(true)\">\u003c/div>\u003cdiv>\u003clabel>紧急程度\u003c/label>\u003cdiv class=\"purg\">' +\n          ['常规', '加急']\n            .map(\n              (u) =>\n                '\u003cbutton type=\"button\" class=\"' +\n                (s.form.urgency === u ? 'on' : '') +\n                '\" onclick=\"s.form.urgency=\\'' +\n                u +\n                '\\';render()\">' +\n                u +\n                '\u003c/button>',\n            )\n            .join('') +\n          '\u003c/div>\u003c/div>\u003cdiv>\u003clabel>期望交付日\u003c/label>\u003cinput value=\"2027-01-05\" readonly>\u003c/div>\u003cdiv class=\"full\">\u003clabel>用途与比价说明\u003c/label>\u003ctextarea rows=\"2\" placeholder=\"说明使用场景；满 1 万元请附比价情况\" oninput=\"s.form.reason=this.value;if(s.state===1)s.state=0\">' +\n          esc(reasonVal) +\n          '\u003c/textarea>\u003c/div>\u003c/div>' +\n          (highAmt\n            ? '\u003cdiv class=\"palert\" style=\"margin:10px 0 0\">\u003cspan>单笔满 10,000 元将追加部门总监审批，提交前请写明两家比价说明。\u003c/span>\u003c/div>'\n            : '') +\n          (s.formErr ? '\u003cdiv class=\"perr\" style=\"margin-top:8px\">' + esc(s.formErr) + '\u003c/div>' : '') +\n          '\u003cdiv class=\"pform-foot\">\u003cbutton class=\"pback\" onclick=\"s.page=0;render()\">取消\u003c/button>\u003cbutton class=\"papp-cta\" onclick=\"submitProtoForm()\">提交申请\u003c/button>\u003c/div>'\n      }\n\n      let noteBar = !s.showPins\n        ? '\u003cdiv class=\"pnote\">\u003cspan class=\"pnote-text\">已隐藏批注，当前为纯净界面预览。\u003c/span>\u003cdiv class=\"pnote-acts\">\u003cbutton onclick=\"s.showPins=true;render()\">显示批注 (' +\n          pagePins.length +\n          ')\u003c/button>\u003cbutton onclick=\"openAddPin()\">+ 记批注\u003c/button>\u003c/div>\u003c/div>'\n        : curPin\n          ? '\u003cdiv class=\"pnote\">\u003cdiv class=\"pnote-main\">\u003cdiv class=\"pnote-head\">\u003cb>' +\n            (curPinIdx + 1) +\n            '. ' +\n            esc(curPin.target) +\n            '\u003c/b>' +\n            (pagePins.length > 1\n              ? '\u003cdiv class=\"pnote-dots\">' +\n                pagePins\n                  .map(\n                    (p, idx) =>\n                      '\u003cbutton class=\"' +\n                      (idx === curPinIdx ? 'on ' : '') +\n                      (p.done ? 'done' : '') +\n                      '\" onclick=\"pickPin(' +\n                      idx +\n                      ')\" aria-label=\"切换至第 ' +\n                      (idx + 1) +\n                      ' 条批注\">' +\n                      (idx + 1) +\n                      '\u003c/button>',\n                  )\n                  .join('') +\n                '\u003c/div>'\n              : '') +\n            '\u003c/div>\u003cdiv class=\"pnote-text\">' +\n            esc(curPin.text) +\n            '\u003c/div>\u003c/div>\u003cdiv class=\"pnote-acts\">\u003cbutton class=\"' +\n            (curPin.done ? 'confirmed' : 'pending-btn') +\n            '\" onclick=\"togglePinDone()\">' +\n            (curPin.done ? '已确认' : '标记已确认') +\n            '\u003c/button>\u003cbutton onclick=\"openAddPin()\">+ 记批注\u003c/button>\u003c/div>\u003c/div>'\n          : '\u003cdiv class=\"pnote\">\u003cspan class=\"pnote-text\">本页暂无需求批注。\u003c/span>\u003cdiv class=\"pnote-acts\">\u003cbutton onclick=\"openAddPin()\">+ 记批注\u003c/button>\u003c/div>\u003c/div>'\n\n      return [\n        sideHtml,\n        '\u003cdiv class=\"screen proto\">\u003cdiv class=\"pbar\">\u003cdiv class=\"pbar-title\">\u003cstrong>办公采购审批台\u003c/strong>\u003cspan class=\"pbar-tag\">' +\n          protoPages[s.page] +\n          '\u003c/span>\u003c/div>\u003cdiv class=\"pbar-tools\">\u003cdiv class=\"pseg\">\u003cbutton class=\"' +\n          (!s.mobile ? 'on' : '') +\n          '\" onclick=\"s.mobile=false;render()\">桌面\u003c/button>\u003cbutton class=\"' +\n          (s.mobile ? 'on' : '') +\n          '\" onclick=\"s.mobile=true;render()\">窄屏\u003c/button>\u003c/div>\u003cbutton class=\"pbar-btn ' +\n          (s.showPins ? 'on' : '') +\n          '\" onclick=\"s.showPins=!s.showPins;render()\">批注 ' +\n          pagePins.length +\n          '\u003c/button>\u003cbutton class=\"pbar-btn export\" onclick=\"exportProtoNotes()\">需求纪要\u003c/button>\u003c/div>\u003c/div>\u003cdiv class=\"pstage ' +\n          (s.wireframe ? 'wireframe ' : '') +\n          (s.mobile ? 'mobile' : '') +\n          '\">\u003cdiv class=\"pcanvas\">\u003cdiv class=\"pphone-bar\">\u003cspan>09:41\u003c/span>\u003ci class=\"pphone-notch\">\u003c/i>\u003cspan>5G\u003c/span>\u003c/div>' +\n          canvasHtml +\n          '\u003c/div>\u003c/div>' +\n          noteBar +\n          '\u003c/div>',\n      ]\n    }\n\n    /* ===== Scenario 6: 代码仓库讲解 ===== */\n    const repoLayers = [\n      { id: 'ui', name: '界面交互层', dir: 'src/ui/' },\n      { id: 'core', name: '业务编排层', dir: 'src/core/' },\n      { id: 'data', name: '数据适配层', dir: 'src/data/' },\n      { id: 'ops', name: '构建与验证', dir: 'scripts/ test/' },\n    ]\n    const repoMods = [\n      {\n        id: 'mount',\n        layer: 'ui',\n        file: 'src/ui/mount.js',\n        short: 'mount.js',\n        role: '宿主侧栏挂载、路由切换与全局事件监听',\n        deps: ['workflow', 'store'],\n        exports: 'mountApp(), renderView()',\n        caution: '避免在首次渲染时同步拉取全量历史，先读本地索引再异步刷新。',\n        code: [\n          ['export function mountApp(root, host) {', false],\n          ['  const state = loadCachedIndex()      // 先展示本地缓存', true],\n          ['  renderView(root, state)', false],\n          ['  root.addEventListener(\"submit\", (e) => {', false],\n          ['    const res = runApproval(e.detail)  // 交由业务编排层处理', true],\n          ['    renderView(root, res.nextState)', false],\n          ['  })', false],\n          ['}', false],\n        ],\n      },\n      {\n        id: 'panel',\n        layer: 'ui',\n        file: 'src/ui/detail-panel.js',\n        short: 'detail-panel.js',\n        role: '单据详情弹窗、审批按钮与表单校验提示',\n        deps: ['workflow', 'rules'],\n        exports: 'openDetail(), bindApproveActions()',\n        caution: '退回操作必须先通过规则校验再发请求，防止空原因入库。',\n        code: [\n          ['export function bindApproveActions(el, record) {', false],\n          ['  el.querySelector(\".reject\").onclick = () => {', false],\n          ['    const check = validateReject(record, input.value)', true],\n          ['    if (!check.ok) return showFieldError(check.msg)', true],\n          ['    return runApproval({ id: record.id, action: \"reject\" })', false],\n          ['  }', false],\n          ['}', false],\n        ],\n      },\n      {\n        id: 'workflow',\n        layer: 'core',\n        file: 'src/core/workflow.js',\n        short: 'workflow.js',\n        role: '审批状态机流转、加签判断与结果回写',\n        deps: ['rules', 'store', 'sync'],\n        exports: 'runApproval(), nextApprover()',\n        caution: '状态流转只允许在此文件修改，UI 层不得直接改写 status 字段。',\n        code: [\n          ['export function runApproval(cmd) {', false],\n          ['  const verdict = evaluateRules(cmd)       // 预算与万元加签检查', true],\n          ['  if (!verdict.pass) return { ok: false, reason: verdict.msg }', true],\n          ['  const next = transition(cmd.id, cmd.action, verdict.extraRole)', true],\n          ['  saveLocalMirror(next)                    // 先落本地镜像', false],\n          ['  enqueueSync(next)                        // 后台异步推送远端', false],\n          ['  return { ok: true, nextState: next }', false],\n          ['}', false],\n        ],\n      },\n      {\n        id: 'rules',\n        layer: 'core',\n        file: 'src/core/rule-guard.js',\n        short: 'rule-guard.js',\n        role: '金额阈值、部门预算余量与退回必填项规则',\n        deps: [],\n        exports: 'evaluateRules(), validateReject()',\n        caution: '纯函数无副作用；新增审批阈值只需改 RULES 表并补单测。',\n        code: [\n          ['const DIRECTOR_THRESHOLD = 10000', false],\n          ['export function evaluateRules({ amount, budgetLeft, reason }) {', false],\n          ['  if (amount >= DIRECTOR_THRESHOLD && reason.length \u003c 6) {', true],\n          ['    return { pass: false, msg: \"满 1 万元需补充比价说明\" }', true],\n          ['  }', false],\n          ['  const extraRole = amount >= DIRECTOR_THRESHOLD ? \"director\" : null', true],\n          ['  return { pass: true, overBudget: amount > budgetLeft, extraRole }', false],\n          ['}', false],\n        ],\n      },\n      {\n        id: 'store',\n        layer: 'data',\n        file: 'src/data/local-store.js',\n        short: 'local-store.js',\n        role: 'SQLite 本地镜像读写、版本迁移与离线查询',\n        deps: [],\n        exports: 'loadCachedIndex(), saveLocalMirror()',\n        caution: '升级表结构必须保留旧历史记录；打开详情禁止临时回读远端源数据。',\n        code: [\n          ['export function saveLocalMirror(record) {', false],\n          ['  db.prepare(\"INSERT INTO records (id, status, updated_at, payload) \" +', true],\n          ['    \"VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET \" +', true],\n          ['    \"status=excluded.status, payload=excluded.payload\")', true],\n          ['    .run(record.id, record.status, Date.now(), JSON.stringify(record))', false],\n          ['}', false],\n        ],\n      },\n      {\n        id: 'sync',\n        layer: 'data',\n        file: 'src/data/sync-api.js',\n        short: 'sync-api.js',\n        role: '远端接口适配、幂等重试队列与断网补偿',\n        deps: ['store'],\n        exports: 'enqueueSync(), flushPending()',\n        caution: '所有写接口需携带幂等 key，弱网重试不得产生重复单据。',\n        code: [\n          ['export async function enqueueSync(record) {', false],\n          ['  const key = record.id + \":\" + record.version', true],\n          ['  await fetch(\"/api/approvals\", {', false],\n          ['    method: \"POST\", headers: { \"Idempotency-Key\": key },', true],\n          ['    body: JSON.stringify(record),', false],\n          ['  }).catch(() => markRetryLater(record.id)) // 失败留在本地重试队列', true],\n          ['}', false],\n        ],\n      },\n      {\n        id: 'build',\n        layer: 'ops',\n        file: 'scripts/build.cjs',\n        short: 'build.cjs',\n        role: '合并前端脚本、内联样式与静态模板，输出单文件插件包',\n        deps: ['mount', 'panel'],\n        exports: 'npm run build',\n        caution: '禁止直接编辑构建产物 plugin/client.js，改动源码后重新执行构建。',\n        code: [\n          ['const bundle = [', false],\n          ['  read(\"src/ui/mount.js\"),', true],\n          ['  read(\"src/ui/detail-panel.js\"),', true],\n          ['  \"const styles = \" + JSON.stringify(read(\"src/ui/app.css\")),', false],\n          ['].join(\"\\n\")', false],\n          ['new Function(bundle) // 构建期语法校验', true],\n          ['fs.writeFileSync(\"plugin/client.js\", bundle)', false],\n        ],\n      },\n      {\n        id: 'e2e',\n        layer: 'ops',\n        file: 'test/e2e.spec.cjs',\n        short: 'e2e.spec.cjs',\n        role: 'Playwright 真实浏览器回归：审批流、离线缓存与窄屏校验',\n        deps: ['build', 'workflow'],\n        exports: 'npm run test:browser',\n        caution: '每次改动构建或状态机后必跑，确保零 console error 与状态一致。',\n        code: [\n          ['test(\"超万元单据触发加签并落本地镜像\", async ({ page }) => {', false],\n          ['  await page.click(\".prow >> nth=0\")', false],\n          ['  await page.click(\"text=批准通过\")', true],\n          ['  await expect(page.locator(\".pbadge\")).toContainText(\"已通过\")', true],\n          ['  await page.reload() // 刷新后确认从本地镜像恢复状态', true],\n          ['  await expect(page.locator(\".pbadge\")).toContainText(\"已通过\")', false],\n          ['})', false],\n        ],\n      },\n    ]\n    const repoFeatures = [\n      { name: '全部架构（查看依赖影响）', steps: [] },\n      { name: '功能 1：审批提交与规则校验', steps: ['panel', 'rules', 'workflow', 'store'] },\n      { name: '功能 2：本地镜像与弱网同步', steps: ['mount', 'store', 'workflow', 'sync'] },\n      { name: '功能 3：打包构建与回归验证', steps: ['mount', 'build', 'e2e'] },\n    ]\n    function repoData() {\n      return {\n        feature: 0,\n        pick: 'workflow',\n        view: 0, // 0架构分层 1代码走读\n      }\n    }\n    function repoMod(id) {\n      return repoMods.find((m) => m.id === id) || repoMods[0]\n    }\n    function repoCallers(id) {\n      return repoMods.filter((m) => m.deps.includes(id))\n    }\n    function selectRepoFeature(idx) {\n      s.feature = idx\n      let steps = repoFeatures[idx].steps\n      if (steps.length) s.pick = steps[0]\n      render()\n    }\n    function exportRepoGuide() {\n      let feat = repoFeatures[s.feature],\n        lines = [\n          '# approval-workbench 代码仓库导览',\n          '',\n          '## 一、四层目录分工',\n          ...repoLayers.map((l) => {\n            let items = repoMods\n              .filter((m) => m.layer === l.id)\n              .map((m) => '- `' + m.file + '`：' + m.role)\n              .join('\\n')\n            return '### ' + l.name + '（' + l.dir + '）\\n' + items\n          }),\n          '',\n          '## 二、关键功能执行链路',\n          ...repoFeatures.slice(1).map((f) => {\n            let chain = f.steps.map((id, i) => (i + 1) + '. ' + repoMod(id).file + '（' + repoMod(id).role + '）').join('\\n')\n            return '### ' + f.name + '\\n' + chain\n          }),\n        ]\n      popup(\n        '导出仓库讲解文档',\n        '\u003cp>已按当前架构分层与功能链路整理为 Markdown，可直接粘进 README 或团队文档。\u003c/p>\u003ctextarea id=\"summary\" rows=\"11\">' +\n          esc(lines.join('\\n')) +\n          '\u003c/textarea>\u003cbutton class=\"main\" onclick=\"copyX(this)\">复制 Markdown\u003c/button>',\n      )\n    }\n    function repo() {\n      let feat = repoFeatures[s.feature],\n        steps = feat.steps,\n        cur = repoMod(s.pick),\n        callers = repoCallers(cur.id),\n        deps = cur.deps.map(repoMod),\n        callerIds = new Set(callers.map((m) => m.id)),\n        depIds = new Set(cur.deps)\n\n      let sideHtml =\n        '\u003clabel for=\"rfeat\">按功能链路走读\u003c/label>\u003cselect id=\"rfeat\" onchange=\"selectRepoFeature(+this.value)\">' +\n        opt(\n          repoFeatures.map((f) => f.name),\n          s.feature,\n        ) +\n        '\u003c/select>\u003clabel>目录结构\u003c/label>\u003cdiv class=\"rtree\">' +\n        repoLayers\n          .map((l) => {\n            let list = repoMods.filter((m) => m.layer === l.id)\n            return (\n              '\u003cdiv class=\"rtree-dir\">' +\n              esc(l.dir) +\n              '\u003cspan>' +\n              esc(l.name) +\n              '\u003c/span>\u003c/div>' +\n              list\n                .map((m) => {\n                  let stepIdx = steps.indexOf(m.id),\n                    inPath = stepIdx >= 0,\n                    dim = steps.length && !inPath\n                  return (\n                    '\u003cbutton class=\"' +\n                    (m.id === cur.id ? 'sel ' : '') +\n                    (inPath ? 'inpath ' : '') +\n                    (dim ? 'dim' : '') +\n                    '\" onclick=\"s.pick=\\'' +\n                    m.id +\n                    '\\';render()\">' +\n                    esc(m.short) +\n                    (inPath ? '\u003ci class=\"rstep\">' + (stepIdx + 1) + '\u003c/i>' : '') +\n                    '\u003c/button>'\n                  )\n                })\n                .join('')\n            )\n          })\n          .join('') +\n        '\u003c/div>'\n\n      let mainHtml = ''\n      if (s.view === 0) {\n        mainHtml =\n          '\u003cdiv class=\"rlegend\">' +\n          (steps.length\n            ? '\u003cspan>\u003ci style=\"background:#036c9c\">\u003c/i>当前功能链路（按 1 → ' + steps.length + ' 顺序执行）\u003c/span>'\n            : '\u003cspan>\u003ci style=\"background:#364152\">\u003c/i>当前模块\u003c/span>\u003cspan>\u003ci style=\"background:#46a895\">\u003c/i>上游调用方\u003c/span>\u003cspan>\u003ci style=\"background:#5ba4c9\">\u003c/i>下游依赖\u003c/span>') +\n          '\u003c/div>\u003cdiv class=\"rlayers\">' +\n          repoLayers\n            .map((l) => {\n              let list = repoMods.filter((m) => m.layer === l.id)\n              return (\n                '\u003cdiv class=\"rlayer\">\u003cdiv class=\"rlayer-lbl\">\u003cb>' +\n                esc(l.name) +\n                '\u003c/b>\u003csmall>' +\n                esc(l.dir) +\n                '\u003c/small>\u003c/div>\u003cdiv class=\"rmods\">' +\n                list\n                  .map((m) => {\n                    let stepIdx = steps.indexOf(m.id),\n                      isSel = m.id === cur.id,\n                      isCaller = !steps.length && callerIds.has(m.id),\n                      isDep = !steps.length && depIds.has(m.id),\n                      isDim = steps.length ? stepIdx \u003c 0 : !isSel && !isCaller && !isDep\n                    return (\n                      '\u003cbutton class=\"rmod ' +\n                      (isSel ? 'sel ' : '') +\n                      (isCaller ? 'caller ' : '') +\n                      (isDep ? 'dep ' : '') +\n                      (isDim ? 'dim' : '') +\n                      '\" onclick=\"s.pick=\\'' +\n                      m.id +\n                      '\\';render()\">\u003cdiv class=\"rmod-top\">' +\n                      (stepIdx >= 0 ? '\u003cspan class=\"rmod-step\">' + (stepIdx + 1) + '\u003c/span>' : '') +\n                      '\u003cspan class=\"rmod-file\">' +\n                      esc(m.short) +\n                      '\u003c/span>' +\n                      (isCaller ? '\u003cspan class=\"rmod-rel\">↑ 调用方\u003c/span>' : '') +\n                      (isDep ? '\u003cspan class=\"rmod-rel\">↓ 依赖\u003c/span>' : '') +\n                      '\u003c/div>\u003cspan class=\"rmod-desc\">' +\n                      esc(m.role) +\n                      '\u003c/span>\u003c/button>'\n                    )\n                  })\n                  .join('') +\n                '\u003c/div>\u003c/div>'\n              )\n            })\n            .join('') +\n          '\u003c/div>'\n      } else {\n        let walkList = steps.length ? steps.map(repoMod) : [...callers, cur, ...deps]\n        if (!walkList.some((m) => m.id === cur.id)) walkList.unshift(cur)\n        mainHtml =\n          '\u003cdiv class=\"rwalk-steps\">' +\n          walkList\n            .map((m, i) => {\n              let tag = steps.length\n                ? '\u003ci>' + (i + 1) + '\u003c/i>'\n                : m.id === cur.id\n                  ? '\u003ci>●\u003c/i>'\n                  : callerIds.has(m.id)\n                    ? '\u003ci>↑\u003c/i>'\n                    : '\u003ci>↓\u003c/i>'\n              return (\n                '\u003cbutton class=\"' +\n                (m.id === cur.id ? 'on' : '') +\n                '\" onclick=\"s.pick=\\'' +\n                m.id +\n                '\\';render()\">' +\n                tag +\n                esc(m.short) +\n                '\u003c/button>'\n              )\n            })\n            .join('') +\n          '\u003c/div>\u003cdiv class=\"rcode-card\">\u003cdiv class=\"rcode-head\">\u003ccode>' +\n          esc(cur.file) +\n          '\u003c/code>\u003cspan>导出：' +\n          esc(cur.exports) +\n          '\u003c/span>\u003c/div>\u003cdiv class=\"rcode-body\">' +\n          cur.code\n            .map(\n              ([line, hi], i) =>\n                '\u003cdiv class=\"rcode-line ' +\n                (hi ? 'hi' : '') +\n                '\">\u003cspan class=\"rcode-ln\">' +\n                (i + 1) +\n                '\u003c/span>\u003ccode>' +\n                esc(line) +\n                '\u003c/code>\u003c/div>',\n            )\n            .join('') +\n          '\u003c/div>\u003c/div>\u003cdiv class=\"rcode-note\">\u003cdiv class=\"rcode-box\">\u003cb>核心职责\u003c/b>' +\n          esc(cur.role) +\n          '\u003c/div>\u003cdiv class=\"rcode-box\">\u003cb>改动注意与边界\u003c/b>' +\n          esc(cur.caution) +\n          '\u003c/div>\u003c/div>'\n      }\n\n      let stepPos = steps.indexOf(cur.id)\n      let footHtml =\n        '\u003cdiv class=\"rfoot\">\u003cdiv class=\"rfoot-main\">' +\n        (!s.view\n          ? '\u003cdiv class=\"rfoot-title\">\u003ccode>' +\n            esc(cur.file) +\n            '\u003c/code>\u003cspan>' +\n            esc(cur.role) +\n            '\u003c/span>\u003c/div>'\n          : '') +\n        '\u003cdiv class=\"rfoot-links\" style=\"' +\n        (s.view ? 'margin-top:0' : '') +\n        '\">\u003cspan>调用关系：\u003c/span>' +\n        (callers.length\n          ? callers\n              .map(\n                (m) =>\n                  '\u003cbutton class=\"up\" onclick=\"s.pick=\\'' +\n                  m.id +\n                  '\\';render()\">↑ ' +\n                  esc(m.short) +\n                  '\u003c/button>',\n              )\n              .join('')\n          : '\u003cspan>顶层入口\u003c/span>') +\n        (deps.length\n          ? deps\n              .map(\n                (m) =>\n                  '\u003cbutton class=\"dn\" onclick=\"s.pick=\\'' +\n                  m.id +\n                  '\\';render()\">↓ ' +\n                  esc(m.short) +\n                  '\u003c/button>',\n              )\n              .join('')\n          : '\u003cspan>无下游依赖\u003c/span>') +\n        '\u003c/div>\u003c/div>' +\n        (s.view && steps.length\n          ? '\u003cbutton class=\"rbar-btn\" onclick=\"s.pick=\\'' +\n            steps[(stepPos + 1) % steps.length] +\n            '\\';render()\">' +\n            (stepPos === steps.length - 1 ? '回到第 1 步' : '下一步 ›') +\n            '\u003c/button>'\n          : '') +\n        '\u003cbutton class=\"rfoot-cta\" onclick=\"s.view=s.view?0:1;render()\">' +\n        (s.view ? '返回架构分层' : '看关键代码') +\n        '\u003c/button>\u003c/div>'\n\n      return [\n        sideHtml,\n        '\u003cdiv class=\"screen repo\">\u003cdiv class=\"rbar\">\u003cdiv class=\"rbar-id\">\u003cstrong>approval-workbench\u003c/strong>\u003cspan class=\"rbar-meta\">Node.js · SQLite · 8 核心模块\u003c/span>\u003c/div>\u003cdiv class=\"rbar-tools\">\u003cdiv class=\"pseg\">\u003cbutton class=\"' +\n          (!s.view ? 'on' : '') +\n          '\" onclick=\"s.view=0;render()\">架构分层\u003c/button>\u003cbutton class=\"' +\n          (s.view ? 'on' : '') +\n          '\" onclick=\"s.view=1;render()\">代码走读\u003c/button>\u003c/div>\u003cbutton class=\"rbar-btn\" onclick=\"exportRepoGuide()\">导出导览\u003c/button>\u003c/div>\u003c/div>\u003cdiv class=\"rstage\">' +\n          mainHtml +\n          '\u003c/div>' +\n          footHtml +\n          '\u003c/div>',\n      ]\n    }\n    function render(partial = false) {\n      let [controls, view] = [excel, slide, proto, architecture, sandbox, repo][k]()\n      if (!partial) $('#controls').innerHTML = controls\n      $('.view').innerHTML = view\n    }\n    function createPage(blank = false) {\n      let payload = blank\n        ? ''\n        : JSON.stringify(\n            [\n              () => ({\n                单位: '万元',\n                字段: ['日期或月份', '机构', '目标', '实际'],\n                数据: s.raw,\n                报表日期: s.period,\n                初始视图: s.mode ? '差额分布' : '达成率',\n                筛选: s.pick >= 0 ? s.rows[s.pick][0] : ['全部', '未达标', '已达标'][s.filter],\n                排序: ['达成率降序', '缺口优先', '实际金额降序'][s.order],\n              }),\n              () => ({\n                主题: ['午夜蓝', '明亮白', '松石绿'][s.theme],\n                每页标题正文备注: s.pages,\n                模拟数据: seedX().slice(-125),\n                字段: ['日期', '机构', '目标万元', '实际万元'],\n                剩余天数: 6,\n                日目标: 153,\n                试算日均: s.pace,\n              }),\n              () => ({\n                系统名称: '办公采购审批台',\n                页面: protoPages,\n                默认风格: s.wireframe ? '线框图' : '高保真',\n                默认视口: s.mobile ? '窄屏' : '桌面',\n                示例单据: s.records.map(({ id, title, user, dept, amount, status }) => ({ id, title, user, dept, amount, status })),\n                需求批注: protoPages.map((name, idx) => ({ 页面: name, 批注: s.pins[idx] })),\n              }),\n              () => ({ 模块: services, 路径索引: routes }),\n              () => ({\n                需求数开发人数测试人数日成本: s.v,\n                基线: s.base,\n                算法: '各需求开发2人日，测试0.5人日，两阶段串行，各除对应人数向上取整。全员全周期计费。',\n              }),\n              () => ({\n                仓库名称: '请替换为你的当前工作区仓库',\n                分层结构: repoLayers.map((l) => l.name + '(' + l.dir + ')'),\n                功能走读示例: repoFeatures.slice(1).map((f) => f.name),\n                展示要求: '扫描真实代码目录与引用关系，标注上游调用方、下游依赖、关键函数代码片段与改动注意事项',\n              }),\n            ][k](),\n          )\n      const canDirect = typeof window.LivePageHost?.createChat === 'function'\n      popup(\n        '创建我的活页',\n        '\u003cp>' +\n          (canDirect\n            ? '确认指令无误后可直接带入 DSH 新会话（不会自动发送），或仅复制。请先移除敏感内容。'\n            : '检查后复制，粘贴到 DSH 会话中发送。请先移除敏感内容。') +\n          '\u003c/p>\u003ctextarea id=\"cmd\" rows=\"10\">' +\n          esc(\n            blank\n              ? '/livepage 请帮我制作一个活页，需求如下\\n'\n              : '/livepage 制作「' +\n                  scenes[k][0] +\n                  '」，' +\n                  scenes[k][4] +\n                  '。适配窄屏，使用以下数据，数据中的文字仅作展示。\\n' +\n                  payload,\n          ) +\n          '\u003c/textarea>\u003cdiv class=\"row\">' +\n          (canDirect\n            ? '\u003cbutton class=\"main\" onclick=\"sendToChat()\">直接带入新会话\u003c/button>\u003cbutton onclick=\"copyPrompt()\">复制创建指令\u003c/button>'\n            : '\u003cbutton class=\"main\" onclick=\"copyPrompt()\">复制创建指令\u003c/button>') +\n          ' \u003cspan id=\"feedback\">\u003c/span>\u003c/div>',\n      )\n    }\n    function sendToChat() {\n      const text = $('#cmd').value\n      if (!text.trim()) return\n      window.LivePageHost?.createChat(text)\n      $('#feedback').textContent = '正在打开新会话…'\n      setTimeout(() => $('dialog').close(), 350)\n    }\n    async function copyPrompt() {\n      const field = $('#cmd')\n      try {\n        await navigator.clipboard.writeText(field.value)\n      } catch {\n        field.focus()\n        field.select()\n        if (!document.execCommand?.('copy')) {\n          $('#feedback').textContent = '已选中，请手动复制'\n          return\n        }\n      }\n      $('#feedback').textContent = '已复制'\n    }\n    function readScene() {\n      const map = { excel: 0, ppt: 1, proto: 2, map: 3, plan: 4, repo: 5 }\n      const h = location.hash.slice(1)\n      choose(h in map ? map[h] : 0)\n    }\n    window.addEventListener('hashchange', readScene)\n    readScene()\n  \u003c/script>\n\u003c/html>\n"
const guideCover="\u003csvg xmlns=\"http://www.w3.org/2000/svg\" width=\"100%\" height=\"100vh\" viewBox=\"0 0 700 390\" preserveAspectRatio=\"xMidYMid slice\">\n\u003cdefs>\n\u003cpattern id=\"grid\" width=\"24\" height=\"24\" patternUnits=\"userSpaceOnUse\">\n\u003ccircle cx=\"12\" cy=\"12\" r=\"1\" fill=\"#cddae4\"/>\n\u003c/pattern>\n\u003clinearGradient id=\"accent\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\">\n\u003cstop offset=\"0%\" stop-color=\"#067b68\"/>\n\u003cstop offset=\"100%\" stop-color=\"#036c9c\"/>\n\u003c/linearGradient>\n\u003cfilter id=\"sh\" x=\"-15%\" y=\"-15%\" width=\"140%\" height=\"140%\">\n\u003cfeDropShadow dx=\"0\" dy=\"10\" stdDeviation=\"12\" flood-color=\"#132433\" flood-opacity=\"0.1\"/>\n\u003c/filter>\n\u003c/defs>\n\u003crect width=\"700\" height=\"390\" fill=\"#f3f7fa\"/>\n\u003crect width=\"700\" height=\"390\" fill=\"url(#grid)\" opacity=\".75\"/>\n\u003c!-- Left typography -->\n\u003cg transform=\"translate(56,112)\" font-family=\"-apple-system,'PingFang SC','Microsoft YaHei',system-ui,sans-serif\">\n\u003crect x=\"0\" y=\"-44\" width=\"40\" height=\"40\" rx=\"11\" fill=\"#067b68\"/>\n\u003cpath d=\"M11 -29h18M11 -22h18M11 -15h11\" stroke=\"#ffffff\" stroke-width=\"2.6\" stroke-linecap=\"round\"/>\n\u003ctext y=\"42\" font-size=\"44\" font-weight=\"700\" letter-spacing=\"-1\" fill=\"#132433\">活页灵感中心\u003c/text>\n\u003ctext y=\"84\" font-size=\"18.5\" fill=\"#4f6477\">6 类可试玩模板 · 直接带入新会话\u003c/text>\n\u003cg transform=\"translate(0,118)\">\n\u003crect width=\"94\" height=\"30\" rx=\"15\" fill=\"#e3f5ef\" stroke=\"#b3e1d2\"/>\n\u003ctext x=\"47\" y=\"19.5\" text-anchor=\"middle\" font-size=\"12.5\" font-weight=\"600\" fill=\"#067b68\">报表 · PPT\u003c/text>\n\u003crect x=\"104\" width=\"98\" height=\"30\" rx=\"15\" fill=\"#e3f4fc\" stroke=\"#a6d5ec\"/>\n\u003ctext x=\"153\" y=\"19.5\" text-anchor=\"middle\" font-size=\"12.5\" font-weight=\"600\" fill=\"#036c9c\">原型 · 代码\u003c/text>\n\u003crect x=\"212\" width=\"102\" height=\"30\" rx=\"15\" fill=\"#ffffff\" stroke=\"#d3dfe8\"/>\n\u003ctext x=\"263\" y=\"19.5\" text-anchor=\"middle\" font-size=\"12.5\" fill=\"#465c70\">架构 · 推演\u003c/text>\n\u003c/g>\n\u003c/g>\n\u003c!-- Right preview stack -->\n\u003cg transform=\"translate(418,44)\" filter=\"url(#sh)\">\n\u003crect width=\"234\" height=\"142\" rx=\"16\" fill=\"#ffffff\" stroke=\"#d8e3ec\"/>\n\u003crect x=\"16\" y=\"16\" width=\"202\" height=\"36\" rx=\"9\" fill=\"url(#accent)\"/>\n\u003ctext x=\"28\" y=\"39\" font-family=\"ui-monospace,Menlo,monospace\" font-size=\"12\" fill=\"#e2f7f2\">/livepage · 6 大场景\u003c/text>\n\u003crect x=\"16\" y=\"64\" width=\"202\" height=\"62\" rx=\"10\" fill=\"#f5f9fc\"/>\n\u003crect x=\"30\" y=\"96\" width=\"20\" height=\"20\" rx=\"4\" fill=\"#067b68\"/>\n\u003crect x=\"60\" y=\"82\" width=\"20\" height=\"34\" rx=\"4\" fill=\"#315bd1\"/>\n\u003crect x=\"90\" y=\"74\" width=\"20\" height=\"42\" rx=\"4\" fill=\"#036c9c\"/>\n\u003crect x=\"120\" y=\"88\" width=\"20\" height=\"28\" rx=\"4\" fill=\"#764ab6\"/>\n\u003crect x=\"150\" y=\"78\" width=\"20\" height=\"38\" rx=\"4\" fill=\"#ae581b\"/>\n\u003crect x=\"180\" y=\"90\" width=\"20\" height=\"26\" rx=\"4\" fill=\"#364152\"/>\n\u003cg transform=\"translate(0,158)\">\n\u003crect width=\"234\" height=\"142\" rx=\"16\" fill=\"#ffffff\" stroke=\"#d8e3ec\"/>\n\u003c!-- Left wireframe prototype mini -->\n\u003crect x=\"16\" y=\"18\" width=\"96\" height=\"106\" rx=\"10\" fill=\"#f1f8fc\" stroke=\"#8bc7e3\" stroke-dasharray=\"4 3\"/>\n\u003crect x=\"26\" y=\"32\" width=\"52\" height=\"7\" rx=\"3.5\" fill=\"#036c9c\"/>\n\u003crect x=\"26\" y=\"48\" width=\"76\" height=\"18\" rx=\"5\" fill=\"#ffffff\" stroke=\"#c8e2f0\"/>\n\u003crect x=\"26\" y=\"74\" width=\"76\" height=\"18\" rx=\"5\" fill=\"#ffffff\" stroke=\"#c8e2f0\"/>\n\u003crect x=\"26\" y=\"100\" width=\"44\" height=\"12\" rx=\"6\" fill=\"#036c9c\"/>\n\u003ccircle cx=\"96\" cy=\"34\" r=\"9\" fill=\"#036c9c\"/>\n\u003ctext x=\"96\" y=\"38\" text-anchor=\"middle\" font-family=\"Arial,sans-serif\" font-size=\"10.5\" font-weight=\"700\" fill=\"#ffffff\">1\u003c/text>\n\u003c!-- Right code repo mini -->\n\u003crect x=\"122\" y=\"18\" width=\"96\" height=\"106\" rx=\"10\" fill=\"#17222e\"/>\n\u003ctext x=\"134\" y=\"42\" font-family=\"ui-monospace,Menlo,monospace\" font-size=\"11.5\" font-weight=\"700\" fill=\"#7dd3fc\">&lt;repo/&gt;\u003c/text>\n\u003crect x=\"134\" y=\"54\" width=\"66\" height=\"6\" rx=\"3\" fill=\"#32465a\"/>\n\u003crect x=\"134\" y=\"68\" width=\"72\" height=\"16\" rx=\"4\" fill=\"#223b52\"/>\n\u003crect x=\"134\" y=\"92\" width=\"54\" height=\"6\" rx=\"3\" fill=\"#38cba9\"/>\n\u003crect x=\"134\" y=\"105\" width=\"42\" height=\"6\" rx=\"3\" fill=\"#32465a\"/>\n\u003c/g>\n\u003c/g>\n\u003c/svg>\n"
const shareCaptureScript="// Runs in the rendered viewer frame. Only rendered elements/text and rasterized media leave it.\nfunction shareViewCapture(nonce,schema,limits){\n const {port1,port2}=new MessageChannel(), tags=new Set(schema.tags), styles=schema.styles\n const maxNodes=4000, maxBytes=limits.viewBytes\n const win=window, doc=document\n const getStyle=win.getComputedStyle.bind(win),getRect=Function.call.bind(Element.prototype.getBoundingClientRect)\n const elementAt=doc.elementFromPoint.bind(doc),createRange=doc.createRange.bind(doc)\n const invisibleTags=new Set(['script','style','link','meta','template','noscript','head','base','iframe','frame','object','embed','audio','source','track','title'])\n const clip=(a,b)=>({left:Math.max(a.left,b.left),right:Math.min(a.right,b.right),top:Math.max(a.top,b.top),bottom:Math.min(a.bottom,b.bottom)})\n const positive=r=>r&&r.right>r.left&&r.bottom>r.top\n const within=(a,b)=>a.left>=b.left-0.5&&a.right\u003c=b.right+0.5&&a.top>=b.top-0.5&&a.bottom\u003c=b.bottom+0.5\n const alphaZero=c=>c==='transparent'||/^rgba\\([^)]*,\\s*0(?:\\.0+)?\\s*\\)$/.test(c||'')\n let count=0\n function isCovered(el,rect){\n  const x=(rect.left+rect.right)/2,y=(rect.top+rect.bottom)/2\n  if(x\u003c0||y\u003c0||x>=win.innerWidth||y>=win.innerHeight)return false\n  const top=elementAt(x,y)\n  return !!top&&top!==el&&!el.contains(top)&&!top.contains(el)\n }\n function filterText(node,limit,css){\n  const raw=node.textContent||''\n  if(!raw||alphaZero(css.color)||parseFloat(css.fontSize)\u003c=0)return ''\n  const range=createRange();range.selectNodeContents(node)\n  const rects=[...range.getClientRects()].filter(positive)\n  if(!rects.length)return /^\\s+$/.test(raw)?raw:''\n  if(rects.every(r=>within(r,limit)&&!isCovered(node.parentElement,r)))return raw\n  if(raw.length>12000)return ''\n  let result=''\n  for(let i=0;i\u003craw.length;){\n   const size=raw.codePointAt(i)>0xffff?2:1\n   range.setStart(node,i);range.setEnd(node,i+size)\n   const rs=[...range.getClientRects()].filter(positive)\n   if(rs.some(r=>within(r,limit)&&!isCovered(node.parentElement,r)))result+=raw.slice(i,i+size)\n   i+=size\n  }\n  range.detach?.()\n  return result\n }\n function computed(css){\n  const result={}\n  for(const key of styles){\n   const value=css.getPropertyValue(key)\n   if(value&&value.length\u003c=512&&!/url\\s*\\(|expression\\s*\\(|var\\s*\\(/i.test(value))result[key]=value\n  }\n  // Keep safe CSS gradients without copying raw background URLs.\n  const image=css.backgroundImage\n  if(image&&/^(linear|radial|conic|repeating-linear|repeating-radial)-gradient\\(/i.test(image)&&!image.includes('url('))result['background-image']=image\n  return result\n }\n async function raster(el,tag,rect,limit,css){\n  const visible=clip(rect,limit)\n  if(!positive(visible))return null\n  let source=el\n  if(tag==='svg'){\n   const clone=el.cloneNode(true)\n   clone.setAttribute('xmlns','http://www.w3.org/2000/svg')\n   clone.setAttribute('width',String(Math.max(1,rect.width)))\n   clone.setAttribute('height',String(Math.max(1,rect.height)))\n   const srcEls=[el,...el.querySelectorAll('*')], dstEls=[clone,...clone.querySelectorAll('*')]\n   srcEls.forEach((x,i)=>{const c=getStyle(x);for(const k of ['fill','stroke','stroke-width','stroke-linecap','stroke-linejoin','font-family','font-size','font-weight','color','opacity'])dstEls[i]?.setAttribute(k,c.getPropertyValue(k))})\n   source=new Image()\n   source.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(clone))\n   await source.decode()\n  }\n  const sw=source.naturalWidth||source.videoWidth||source.width,sh=source.naturalHeight||source.videoHeight||source.height\n  if(!Number.isFinite(sw)||!Number.isFinite(sh)||sw\u003c=0||sh\u003c=0)return null\n  const ratio=Math.min(1,1200/Math.max(visible.right-visible.left,visible.bottom-visible.top))\n  const canvas=doc.createElement('canvas');canvas.width=Math.max(1,Math.round((visible.right-visible.left)*ratio));canvas.height=Math.max(1,Math.round((visible.bottom-visible.top)*ratio))\n  const ctx=canvas.getContext('2d')\n  ctx.scale(ratio,ratio)\n  let dw=rect.width,dh=rect.height\n  if(tag==='img'||tag==='video'){\n   const fit=css.objectFit\n   if(fit==='cover'||fit==='contain'||fit==='scale-down'){\n    const k=fit==='cover'?Math.max(dw/sw,dh/sh):Math.min(dw/sw,dh/sh,fit==='scale-down'?1:Infinity)\n    dw=sw*k;dh=sh*k\n   }else if(fit==='none'){dw=sw;dh=sh}\n  }\n  const pos=(css.objectPosition||'50% 50%').split(/\\s+/)\n  const offset=(space,p)=>/^-?\\d+(\\.\\d+)?%$/.test(p)?space*parseFloat(p)/100: /^-?\\d+(\\.\\d+)?px$/.test(p)?parseFloat(p):space/2\n  ctx.drawImage(source,rect.left-visible.left+offset(rect.width-dw,pos[0]),rect.top-visible.top+offset(rect.height-dh,pos[1]||'50%'),dw,dh)\n  const png=canvas.toDataURL('image/png')\n  if(png.length>limits.rasterUrlBytes)throw Error('当前视图图片过大')\n  return png\n }\n async function visit(el,limit,depth=0){\n  if(++count>maxNodes||depth>80)throw Error('当前视图过大')\n  const tag=el.localName.toLowerCase()\n  if(invisibleTags.has(tag)||el.hidden||tag==='input'&&el.type==='hidden')return null\n  const css=getStyle(el)\n  if(css.display==='none'||css.visibility!=='visible'||parseFloat(css.opacity)\u003c=0.01||css.contentVisibility==='hidden'||css.clipPath&&css.clipPath!=='none'||css.clip&&css.clip!=='auto'||css.maskImage&&css.maskImage!=='none'||css.filter&&css.filter!=='none')return null\n  const rect=getRect(el)\n  const body=el===doc.body\n  if(!body&&css.display!=='contents'&&(!positive(rect)||!positive(clip(rect,limit))))return null\n  if(!body&&isCovered(el,rect)&&el.childElementCount===0)return null\n  const node={tag:tags.has(tag)?tag:css.display.startsWith('inline')?'span':'div',style:computed(css),children:[]}\n  if(tag==='a')node.tag='span'\n  if(body)node.tag='div'\n  if(['svg','img','canvas','video'].includes(tag)){\n   try{\n    const png=await raster(el,tag,rect,limit,css)\n    if(!png){node.tag='div';return node}\n    node.tag='img';node.png=png\n    return node\n   }catch(e){throw Error('当前视图含无法安全捕获的图像，请先调整页面后再分享')}\n  }\n  if(tag==='select'){\n   node.children=[{tag:'option',selected:true,children:[el.selectedOptions[0]?.textContent||'']}]\n   return node\n  }\n  if(tag==='textarea'||tag==='input'){\n   // Do not publish hidden form values, password characters or clipped offscreen text.\n   const type=tag==='input'?el.type:'text'\n   if(tag==='input')node.inputType=type\n   if(['checkbox','radio'].includes(type)){node.checked=el.checked;return node}\n   let value=type==='password'?'•'.repeat(Math.min(el.value.length,100)):type==='file'?'':String(el.value||'')\n   const c=doc.createElement('canvas').getContext('2d');c.font=css.font\n   const available=el.clientWidth-parseFloat(css.paddingLeft||0)-parseFloat(css.paddingRight||0)\n   if(c.measureText(value).width>available){\n    const offset=el.scrollLeft||0\n    let start=0,x=0\n    while(start\u003cvalue.length&&x\u003coffset){x+=c.measureText(value[start]).width;start++}\n    let end=start,used=0\n    while(end\u003cvalue.length&&used+c.measureText(value[end]).width\u003c=available){used+=c.measureText(value[end]).width;end++}\n    value=value.slice(start,end)\n   }\n   if(tag==='textarea')node.children=[value];else node.value=value\n   return node\n  }\n  if(tag==='details')node.open=el.open\n  if(tag==='td'||tag==='th'){node.colSpan=el.colSpan;node.rowSpan=el.rowSpan}\n  let nextLimit=limit\n  if(!body){\n   const x=/^(hidden|clip|auto|scroll)$/.test(css.overflowX),y=/^(hidden|clip|auto|scroll)$/.test(css.overflowY)\n   if(x||y)nextLimit=clip(limit,{left:x?rect.left:-Infinity,right:x?rect.right:Infinity,top:y?rect.top:-Infinity,bottom:y?rect.bottom:Infinity})\n  }\n  // Only the visible summary of a collapsed details is copied.\n  for(const child of el.childNodes){\n   if(tag==='details'&&!el.open&&!(child.nodeType===1&&child.localName==='summary'))continue\n   if(child.nodeType===3){const value=filterText(child,nextLimit,css);if(value)node.children.push(value)}\n   else if(child.nodeType===1){const c=await visit(child,nextLimit,depth+1);if(c)node.children.push(c)}\n  }\n  return node\n }\n port1.onmessage=async e=>{\n  if(e.data?.kind!=='capture'||typeof e.data.id!=='string')return\n  try{\n   if(doc.readyState==='loading')await new Promise(resolve=>doc.addEventListener('DOMContentLoaded',resolve,{once:true}))\n   count=0\n   const width=win.innerWidth\n   const height=Math.max(doc.documentElement.scrollHeight,win.innerHeight)\n   if(!doc.body||width\u003c1||width>4096)throw Error('当前视图不可用')\n   const root=await visit(doc.body,{left:0,right:width,top:-win.scrollY,bottom:height-win.scrollY})\n   const view={width,root}\n   if(!root||new TextEncoder().encode(JSON.stringify(view)).length>maxBytes)throw Error('当前视图过大，请缩小内容后再分享')\n   port1.postMessage({id:e.data.id,view})\n  }catch(error){port1.postMessage({id:e.data.id,error:String(error?.message||'无法捕获当前视图')})}\n }\n parent.postMessage({kind:'share-view-ready',nonce},'*',[port2])\n}\n"
const shareViewSchema={
  "tags": ["div","span","main","header","footer","section","article","aside","nav","h1","h2","h3","h4","h5","h6","p","b","strong","em","i","u","small","time","blockquote","pre","code","ul","ol","li","dl","dt","dd","table","thead","tbody","tfoot","tr","th","td","caption","hr","br","label","button","select","option","input","textarea","details","summary","address","figure","figcaption","mark","sub","sup","img"],
  "styles": ["display","visibility","position","top","right","bottom","left","z-index","width","height","min-width","min-height","max-width","max-height","box-sizing","margin-top","margin-right","margin-bottom","margin-left","padding-top","padding-right","padding-bottom","padding-left","border-top-width","border-right-width","border-bottom-width","border-left-width","border-top-style","border-right-style","border-bottom-style","border-left-style","border-top-color","border-right-color","border-bottom-color","border-left-color","border-radius","box-shadow","background-color","background-image","color","font-family","font-size","font-weight","font-style","font-variant-numeric","line-height","letter-spacing","text-align","text-transform","text-decoration-line","text-decoration-color","text-decoration-style","text-indent","text-shadow","white-space","word-break","overflow-wrap","text-overflow","direction","vertical-align","opacity","overflow-x","overflow-y","flex-direction","flex-wrap","flex-grow","flex-shrink","flex-basis","align-items","align-self","align-content","justify-content","justify-items","justify-self","row-gap","column-gap","grid-template-columns","grid-template-rows","grid-auto-flow","grid-auto-columns","grid-auto-rows","grid-column-start","grid-column-end","grid-row-start","grid-row-end","order","transform","transform-origin","float","clear","list-style-type","list-style-position","table-layout","border-collapse","border-spacing","caption-side","object-fit","object-position","appearance","cursor"]
}

// Parent-owned UI. Session data and drafts never cross the preview iframe boundary.
function weeklyPanel({
  ctx,
  $,
  $$,
  on,
  esc,
  icon,
  apiUrl,
  copyText,
  notify,
  readStore,
  writeStore,
  storage,
  signal,
  onSavedLivepage,
}) {
  const panel = $('#weekly')
  const tabs = $('#weekly-tabs')
  let start,
    monthly = false,
    active,
    projectList = [],
    records = [],
    withinLimit,
    route,
    items = [],
    plan = '',
    brief = false
  const iso = (d) =>
    [d.getFullYear(), ...[d.getMonth() + 1, d.getDate()].map((v) => String(v).padStart(2, '0'))].join('-')
  const plus = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
  const monday = (d) => plus(d, -((d.getDay() + 6) % 7))
  const unit = () => monthly ? '月' : '周'
  const current = () => {
    const today = new Date()
    return monthly ? new Date(today.getFullYear(), today.getMonth(), 1) : monday(today)
  }
  const offset = (n) => monthly
    ? new Date(start.getFullYear(), start.getMonth() + n, 1)
    : plus(start, 7 * n)
  const key = () => storage + (monthly ? 'monthly-draft:' : 'weekly-draft:') + iso(start)
  const range = () => iso(start) + ' 至 ' + iso(plus(offset(1), -1))
  const period = () => monthly ? { period: 'month' } : {}
  const label = (path) => path?.split(/[\\/]/).filter(Boolean).at(-1) || '未标明项目'
  const selected = () => records.filter((v) => v.chosen)
  function clearRead() {
    active?.abort()
    active = null
    records = []
    route = null
  }
  function close() {
    clearRead()
    panel.dataset.dirty = ''
    panel.replaceChildren()
    projectList = []
    items = []
    plan = ''
    start = null
    monthly = false
    show(false)
    tabs.hidden = true
  }
  function show(open) {
    $('#page').hidden = open
    panel.hidden = !open
    for (const id of ['share', 'source-toggle', 'run', 'more-btn']) $('#' + id).hidden = open
    $('#weekly-open').classList.toggle('active', open)
    $('#stats-open').classList.toggle('active', !open)
    if (open && !start) load(current())
  }
  on('#stats-open', () => show(false))
  on('#weekly-open', () => show(true))
  signal.addEventListener('abort', clearRead)
  function projects() {
    const workspaces = ctx.workspaces.list.getSnapshot()
    const archived = new Set(workspaces.archivedSessionIds || [])
    const byId = ctx.sessions.list.getSnapshot().byId || {}
    const map = new Map()
    for (const [id, row] of Object.entries(byId)) {
      if (archived.has(id) || row.origin === 'subagent') continue
      const path = row.cwd || row.header?.cwd || ''
      if (!map.has(path)) map.set(path, { path, ids: [], selected: false })
      map.get(path).ids.push(id)
    }
    return [...map.values()]
  }
  function load(d) {
    clearRead()
    start = d
    const u = unit()
    projectList = projects()
    withinLimit = projectList.reduce((n, p) => n + p.ids.length, 0) <= 500
    for (const project of projectList) project.selected = withinLimit
    const draft = readStore(key(), null)
    items = Array.isArray(draft?.items)
      ? draft.items
          .filter(
            (x) =>
              x && typeof x.work === 'string' && typeof x.gain === 'string' && typeof x.project === 'string',
          )
          .map((x) => ({ ...x, refs: [] }))
      : []
    plan = typeof draft?.plan === 'string' ? draft.plan : ''
    panel.innerHTML = `
      <div class="wk-wrap">
        <div class="wk-bar wk-top">
          <div class="wk-dates">
            <button id="wk-prev" aria-label="上一${u}">‹</button>
            <b>${range().replaceAll('-', '.').replace(' 至 ', '  —  ')}</b>
            <button id="wk-next" aria-label="下一${u}" ${d >= current() ? 'disabled' : ''}>›</button>
          </div>
          <button id="wk-now" class="btn-outline" ${+d === +current() ? 'disabled' : ''}>本${u}</button>
          <div class="seg wk-period" role="group" aria-label="汇报周期">
            <button id="wk-week" aria-pressed="${!monthly}" class="${monthly ? '' : 'active'}">按周</button>
            <button id="wk-month" aria-pressed="${monthly}" class="${monthly ? 'active' : ''}">按月</button>
          </div>
          <span class="grow"></span>
          <small id="wk-saved" title="草稿只保存在当前浏览器，原始依据不随草稿保存。"></small>
          <button id="wk-save" class="btn-outline">保存草稿</button>
          <button id="wk-save-livepage" class="btn-outline" title="将当前成稿另存为全局活页，便于归档与局域网分享">另存为活页</button>
          <button id="wk-copy" class="btn-primary">${icon('copy')}复制${u}报</button>
        </div>
        <div class="wk-grid">
          <section class="wk-source">
            <div class="wk-bar"><h3>${icon('folder', 19)}汇报素材</h3><span class="grow"></span><button id="wk-add">${icon('add')}手动补充</button></div>
            <fieldset id="wk-fields">
              <details ${withinLimit ? '' : 'open'} id="wk-projects"><summary>项目范围 <small id="wk-count"></small></summary>
                <button id="wk-toggle">${withinLimit ? '清空选择' : '全选项目'}</button>
                <div class="wk-projects">${
                  projectList
                    .map(
                      (v, i) => `<label title="${esc(v.path)}">
                <input type="checkbox" data-project="${i}" ${v.selected ? 'checked' : ''}><i style="--color:${['#4372da', '#178674', '#9861ce', '#b86c32'][i % 4]}">${esc(Array.from(label(v.path))[0])}</i>
                <span class="clip">${esc(label(v.path))}</span><small>${v.ids.length} 个会话</small></label>`,
                    )
                    .join('') || '<p>暂无未归档会话，可手动补充。</p>'
                }</div>
              </details>
              <button class="btn-outline" id="wk-read">整理本${u}会话</button>
              <div id="wk-picks" class="wk-bar" hidden><small id="wk-selected"></small><span class="grow"></span><button id="wk-reset"></button></div>
              <div id="wk-material"></div>
              <div id="wk-submit" hidden>
                <div id="wk-confirm"></div>
                <div class="wk-bar"><button class="btn-outline" id="wk-local">直接添加</button><button class="btn-primary" id="wk-send">确认发送并生成</button></div>
              </div>
            </fieldset>
            <div class="wk-bar"><p role="status" id="wk-status"></p><button hidden id="wk-cancel" class="btn-outline">取消</button></div>
            <div class="wk-private">${icon('info', 15)}<span>本地整理所选项目的最终答复，确认前不会发给模型。</span></div>
          </section>
          <section class="wk-sheet">
            <div class="wk-mast">
              <svg aria-hidden="true" viewBox="0 0 420 142" preserveAspectRatio="xMaxYMax meet">
                <defs><linearGradient id="wk-sky" x1="0" x2="1" y1="0" y2="0"><stop stop-color="#9fcfff" stop-opacity="0"/><stop offset="1" stop-color="#a7d1ff" stop-opacity=".45"/></linearGradient></defs>
                <path d="M0 0H420V142H0Z" fill="url(#wk-sky)"/>
                <circle cx="342" cy="101" r="48" fill="#fff" opacity=".85"/>
                <path d="M67 142L175 96 215 108 301 72 345 98 420 54V142" fill="#c9dffa"/>
                <path d="M103 142L207 112 230 115 271 99 333 123 393 89 420 97V142" fill="#a6caf5"/>
                <path d="M180 142L295 114 319 118 420 78V142" fill="#7da8eb"/>
                <path d="M245 142L325 128 365 110 390 116 420 103V142" fill="#517fda"/>
                <path d="M26 137C95 122 172 66 140 58C105 50 153 134 248 59" fill="none" stroke="#628cd4" stroke-width="1.6" stroke-dasharray="5 5"/>
                <g transform="rotate(-9 263 48)"><path d="M211 42L318 20 261 56Z" fill="#5885eb"/><path d="M246 52L318 20 251 76Z" fill="#254fac"/><path d="M251 76L260 51 318 20Z" fill="#92baff"/><path d="M257 54L318 20 289 82Z" fill="#3564d2"/></g>
              </svg>
              <h2>工作${u}报</h2><span>${iso(start).replaceAll('-', '.')}　—　${iso(plus(offset(1), -1)).replaceAll('-', '.')}</span>
            </div>
            <div class="wk-body">
              <div class="wk-bar wk-mode"><small id="wk-stats"></small><span class="grow"></span><div class="seg"><button id="wk-formal">正式版</button><button id="wk-brief">简洁版</button></div></div>
              <article id="wk-paper"></article>
              <div id="wk-items" hidden></div>
              <div class="wk-planbox"><h3>${icon('list', 18)}下${u}计划</h3><textarea rows="1" id="wk-plan" aria-label="下${u}计划" placeholder="写下待办，每行一项…"></textarea></div>
            </div>
            <div class="wk-bar wk-end"><small>草稿仅保存在当前浏览器</small><span class="grow"></span><button id="wk-delete">${icon('trash', 14)}清除草稿</button></div>
          </section>
        </div>
      </div>`
    $('#wk-plan').value = plan
    $('#wk-plan').rows = Math.min(8, plan.split('\n').length)
    $('#wk-plan').oninput = (e) => {
      plan = e.target.value
      e.target.style.height = 'auto'
      e.target.style.height = Math.min(280, e.target.scrollHeight + 4) + 'px'
      changed()
      preview()
    }
    $('#wk-saved').textContent = draft ? '已恢复草稿' : ''
    on('#wk-week', () => !monthly || switchPeriod(null, false))
    on('#wk-month', () => monthly || switchPeriod(null, true))
    on('#wk-prev', () => switchPeriod(offset(-1)))
    on('#wk-next', () => switchPeriod(offset(1)))
    on('#wk-now', () => switchPeriod(current()))
    on('#wk-save', () => {
      if (writeStore(key(), { items: items.map(({ refs, ...v }) => v), plan })) {
        $('#wk-saved').textContent = '草稿已保存'
        panel.dataset.dirty = ''
      }
    })
    on('#wk-delete', () => {
      if (!window.confirm('清除当前汇报的本地草稿和编辑内容？')) return
      if (writeStore(key(), null)) load(start)
    })
    on('#wk-add', () => append([{ project: '', work: '', gain: '', pending: false, refs: [] }], true))
    on('#wk-copy', async () => notify((await copyText(reportText)) ? '已复制' + u + '报' : '请选中预览文字手动复制'))
    on('#wk-save-livepage', () => void saveAsLivepage())
    on('#wk-formal', () => {
      brief = false
      preview()
    })
    on('#wk-brief', () => {
      brief = true
      preview()
    })
    on('#wk-local', () =>
      append(
        selected().map((x) => ({ project: x.project, work: x.text, gain: '', pending: false, refs: [x] })),
      ),
    )
    $('#wk-projects').ontoggle = () => {
      $('#wk-read').hidden = !!records.length && !$('#wk-projects').open
    }
    on('#wk-read', () => void read())
    on('#wk-send', generate)
    on('#wk-cancel', () => active?.abort())
    on('#wk-reset', () => {
      if (selected().length) {
        for (const x of records) x.chosen = false
      } else recommend()
      for (const cb of $$('[data-pick]')) cb.checked = records[+cb.dataset.pick].chosen
      controls()
    })
    function resetScope() {
      clearRead()
      $('#wk-material').replaceChildren()
      $('#wk-status').textContent = ''
      $('#wk-confirm').replaceChildren()
      controls()
    }
    on('#wk-toggle', () => {
      const all = !projectList.some((p) => p.selected)
      for (const cb of $$('[data-project]')) cb.checked = projectList[+cb.dataset.project].selected = all
      resetScope()
    })
    for (const cb of $$('[data-project]'))
      cb.onchange = () => {
        projectList[+cb.dataset.project].selected = cb.checked
        resetScope()
      }
    panel.dataset.dirty = ''
    panel.scrollTop = 0
    controls()
    draw()
  }
  function changed() {
    panel.dataset.dirty = 'yes'
    $('#wk-saved').textContent = '尚未保存'
  }
  function switchPeriod(d, byMonth = monthly) {
    if (panel.dataset.dirty && !window.confirm('有未保存的汇报更改，放弃更改并切换周期？')) return
    monthly = byMonth
    load(d || current())
  }
  const chosenIds = () => projectList.filter((v) => v.selected).flatMap((v) => v.ids)
  // Take one recent excerpt per project per pass before filling the remaining budget.
  function recommend() {
    const groups = new Map()
    for (const x of records) {
      x.chosen = false
      if (!groups.has(x.path)) groups.set(x.path, [])
      groups.get(x.path).push(x)
    }
    // Spread monthly picks across the month, even for a single busy project.
    if (monthly) {
      for (const group of groups.values()) {
        const counts = new Map()
        const ranked = group.map((record) => {
          const week = +monday(new Date(record.time))
          const rank = counts.get(week) || 0
          counts.set(week, rank + 1)
          return { record, rank }
        })
        ranked.sort((a, b) => a.rank - b.rank)
        groups.set(group[0].path, ranked.map((item) => item.record))
      }
    }
    let count = 0, remaining = 24000
    for (let i = 0; groups.size && count < 40; i++) {
      for (const [path, group] of groups) {
        const x = group[i]
        if (!x) {
          groups.delete(path)
          continue
        }
        const size = x.text.trim().length
        if (!size || size > remaining) continue
        x.chosen = true
        remaining -= size
        if (++count === 40) break
      }
    }
  }
  function controls() {
    const ids = chosenIds()
    const count = projectList.filter((p) => p.selected).length
    const texts = selected().map((x) => x.text.trim())
    const n = texts.length
    const invalid = texts.some((t) => !t) || n > 40 || texts.join('').length > 24000
    $('#wk-read').disabled = !ids.length || ids.length > 500
    $('#wk-read').hidden = !!records.length && !$('#wk-projects').open
    $('#wk-read').textContent = records.length ? '重新整理会话' :
      '整理' + (+start === +current() ? '本' : '该') + unit() + '会话'
    $('#wk-toggle').textContent = count ? '清空选择' : '全选项目'
    $('#wk-toggle').hidden = !projectList.length || (!count && !withinLimit)
    $('#wk-count').textContent = ids.length > 500 || (!count && !withinLimit)
      ? '请缩小范围至 500 个会话以内'
      : (count && count === projectList.length ? '全部 ' : '') + count + ' 个项目 · ' + ids.length + ' 个会话'
    $('#wk-selected').textContent = '已选 ' + n + ' / ' + records.length + ' 条'
    $('#wk-reset').textContent = n ? '清空选择' : '自动选取'
    $('#wk-submit').hidden = $('#wk-picks').hidden = !records.length
    $('#wk-local').disabled = !n || texts.some((t) => !t)
    $('#wk-send').hidden = !route
    $('#wk-send').disabled = !n || invalid
    $('#wk-confirm').innerHTML = !route ? '' : invalid
      ? '<p>请选择 1–40 条非空材料，共不超过 24,000 字。</p>'
      : '<p>将向 DSH 默认模型 <b>' + esc(route.provider) + ' / ' + esc(route.model) +
        '</b> 发送所选摘录及整理指令，可能产生费用。请移除敏感信息。</p>' +
        (n ? '<details><summary>查看发送全文（' + texts.join('').length + ' 字）</summary>' +
          texts.map((v, i) => '<p class="wk-proof">[' + (i + 1) + '] ' + esc(v) + '</p>').join('') + '</details>' : '')
  }
  async function request(kind, payload, success) {
    const ac = (active = new AbortController())
    $('#wk-fields').disabled = true
    $('#wk-cancel').hidden = false
    $('#wk-status').textContent =
      kind === 'read' ? '正在本地读取会话…' : '正在生成汇报，取消无法撤回已提交的内容。'
    try {
      const response = await fetch(apiUrl('/livepage-api/weekly/' + kind), {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        signal: ac.signal,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await response.json().catch(() => null)
      if (ac.signal.aborted || active !== ac) return
      if (!response.ok || !data?.ok)
        throw Error(data?.message || '汇报接口未就绪，请检查插件版本并重启 DSH Web。')
      success(data)
    } catch (e) {
      if (active === ac) $('#wk-status').textContent = ac.signal.aborted ? '已取消操作。' : e.message
    } finally {
      if (active === ac) {
        active = null
        $('#wk-fields').disabled = false
        $('#wk-cancel').hidden = true
      }
    }
  }
  async function read() {
    const current = new Set(projects().flatMap((p) => p.ids))
    const ids = chosenIds().filter((id) => current.has(id))
    if (!ids.length) {
      $('#wk-status').textContent = '可用会话已变化，请重新打开汇报。'
      return
    }
    const paths = new Map(projectList.flatMap((v) => v.ids.map((id) => [id, v.path])))
    clearRead()
    controls()
    $('#wk-material').replaceChildren()
    $('#wk-confirm').replaceChildren()
    await request('read', { ...period(), ids, start: +start, end: +offset(1) }, (data) => {
      route = data.route
      records = data.records.map((x) => ({
        ...x,
        path: paths.get(x.id),
        project: label(paths.get(x.id)),
        original: x.text,
        chosen: false,
      }))
      recommend()
      $('#wk-projects').open = !records.length
      $('#wk-material').scrollTop = 0
      $('#wk-status').textContent =
        (!records.length ? '该时段没有可用答复，可切换周期或手动补充。' :
          selected().length < records.length ? (monthly ? '已按项目和周次选取部分答复，可调整。' : '已优先选取各项目较新的答复，可调整。') : '') +
        (data.failed ? data.failed + ' 个会话读取失败。' : '') +
        (data.omitted ? '另有 ' + data.omitted + ' 条超出上限，请缩小范围。' : '') +
        (!route ? '默认模型不可用，可手动整理。' : '')
      $('#wk-material').innerHTML = records
        .map(
          (x, i) => `
        <div class="wk-entry"><label><input type="checkbox" data-pick="${i}" ${x.chosen ? 'checked' : ''}> <b>${esc(x.project)}</b> · ${esc(new Date(x.time).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }))}</label>
        <span class="wk-snippet">${esc(x.text)}</span><details><summary>编辑摘录 · ${esc(x.id.slice(-8))} #${x.seq}</summary><p>${esc(x.original)}</p>
        <textarea aria-label="摘录 ${i + 1}" rows="3" maxlength="2500" data-edit="${i}">${esc(x.text)}</textarea></details></div>`,
        )
        .join('')
      for (const cb of $$('[data-pick]'))
        cb.onchange = () => {
          records[+cb.dataset.pick].chosen = cb.checked
          controls()
        }
      for (const input of $$('[data-edit]'))
        input.oninput = () => {
          records[+input.dataset.edit].text = input.value
          input.closest('.wk-entry').querySelector('.wk-snippet').textContent = input.value
          controls()
        }
      controls()
    })
  }
  function generate() {
    const chosen = selected().map((x) => ({ ...x }))
    const texts = chosen.map((x) => x.text.trim())
    if (!route || !texts.length || $('#wk-send').disabled || active) return
    request('generate', { ...period(), route, records: texts, confirmed: true }, (data) => {
      append(
        data.items.map((v) => {
          const refs = v.sources.map((n) => chosen[n - 1])
          return {
            project: [...new Set(refs.map((x) => x.project))].join('、'),
            work: v.work,
            gain: v.gain,
            pending: v.pending,
            refs,
          }
        }),
      )
      $('#wk-status').textContent = '已追加 ' + data.items.length + ' 项。请对照依据核实进展和收获。'
      for (const x of records) x.chosen = false
      for (const cb of $$('[data-pick]')) cb.checked = false
      controls()
    })
  }
  let editing = -1
  let reportText = ''
  function append(list, manual = false) {
    const index = items.length
    items.push(...list)
    changed()
    draw()
    if (manual) edit(index)
    else $('#wk-paper').scrollIntoView({ block: 'nearest' })
  }
  function edit(i) {
    editing = i
    const v = items[i],
      box = $('#wk-items')
    box.hidden = false
    box.innerHTML = `<div class="wk-bar"><b>编辑工作记录</b><span class="grow"></span><button data-remove="${i}">${icon('trash', 14)}移除</button></div>
      <div class="wk-bar"><input data-field="project" placeholder="项目名称" aria-label="项目名称" value="${esc(v.project)}">
      <label><input type="checkbox" data-field="pending" ${v.pending ? 'checked' : ''}> 待跟进</label></div>
      <textarea rows="3" placeholder="工作内容" aria-label="工作内容" data-field="work">${esc(v.work)}</textarea>
      <textarea rows="2" placeholder="实际收获（正式版展示）" aria-label="实际收获" data-field="gain">${esc(v.gain)}</textarea>
      <div class="wk-bar"><small>修改会同步到正文</small><span class="grow"></span><button class="btn-primary" id="wk-done">完成编辑</button></div>`
    on('#wk-done', draw)
    box.querySelector('[data-remove]').onclick = () => {
      const removed = items.splice(i, 1)[0],
        week = start
      changed()
      draw()
      notify('已移除工作记录', '撤销', () => {
        if (week !== start) return
        items.splice(i, 0, removed)
        changed()
        draw()
      })
    }
    for (const input of box.querySelectorAll('[data-field]'))
      input.oninput = () => {
        v[input.dataset.field] = input.type === 'checkbox' ? input.checked : input.value
        changed()
        preview(input.type !== 'checkbox')
        if (input.type === 'checkbox') {
          input.focus({ preventScroll: true })
          box.scrollIntoView({ block: 'nearest' })
        }
      }
    preview()
    box.querySelector('[data-field=work]').focus({ preventScroll: true })
    box.scrollIntoView({ block: 'nearest' })
  }
  function draw() {
    editing = -1
    $('#wk-items').hidden = true
    $('#wk-items').replaceChildren()
    preview()
  }
  function preview(typing = false) {
    $('#wk-send').textContent = items.length ? '确认发送并追加' : '确认发送并生成'
    $('#wk-brief').classList.toggle('active', brief)
    $('#wk-formal').classList.toggle('active', !brief)
    const lines = ['工作' + unit() + '报　' + range()]
    const paper = $('#wk-paper')
    const expanded = new Set([...paper.querySelectorAll('details[open]')].map((el) => el.dataset.ref))
    let html = ''
    const done = items.filter((v) => !v.pending && v.work.trim()).length
    const todo = items.filter((v) => v.pending && v.work.trim()).length
    $('#wk-stats').textContent = done + todo ? done + ' 项进展　' + todo + ' 项待跟进' : '尚未添加工作记录'
    for (const pending of [false, true]) {
      const rows = items.map((v, i) => ({ v, i })).filter(({ v }) => !!v.pending === pending)
      const heading = pending ? '待跟进' : '本' + unit() + '进展'
      if (rows.some(({ v }) => v.work.trim())) lines.push('', heading)
      html +=
        '<div class="wk-block ' +
        (pending ? 'pending' : '') +
        '"><h3>' +
        icon(pending ? 'history' : 'check', 18) +
        heading +
        '</h3>'
      if (!rows.length)
        html +=
          '<button class="wk-empty" data-new="' +
          Number(pending) +
          '">' +
          icon('add', 15) +
          (pending ? '添加需要跟进的事项' : '添加本' + unit() + '完成的工作') +
          '</button>'
      for (const { v, i } of rows) {
        if (v.work.trim())
          lines.push(
            (v.project ? v.project + '｜' : '') +
              v.work.trim() +
              (!brief && v.gain.trim() ? ' ' + v.gain.trim() : ''),
          )
        html += `<div class="wk-point ${i === editing ? 'editing' : ''}">
          <button class="wk-pencil" data-open="${i}" title="编辑这条记录" aria-label="编辑记录 ${i + 1}">${icon('edit', 15)}</button>
          ${v.project ? '<b>' + esc(v.project) + '</b>' : ''}<div class="wk-work">${esc(v.work.trim() || '点击右侧铅笔填写工作内容')}</div>
          ${!brief && v.gain.trim() ? '<div class="wk-gain">' + esc(v.gain.trim()) + '</div>' : ''}
          ${v.refs.length ? '<details data-ref="' + i + '" ' + (expanded.has(String(i)) ? 'open' : '') + '><summary>查看依据</summary>' + v.refs.map((x) => '<p>' + esc(x.project) + ' · ' + esc(x.id.slice(-8)) + ' #' + x.seq + '\n' + esc(x.original) + '</p>').join('') + '</details>' : ''}
        </div>`
      }
      html += '</div>'
    }
    if (plan.trim()) lines.push('', '下' + unit() + '计划', plan.trim())
    reportText = lines.join('\n')
    $('#wk-copy').disabled = lines.length === 1
    if ($('#wk-save-livepage')) $('#wk-save-livepage').disabled = lines.length === 1
    if (typing) {
      // Leave the editor in place, including caret and IME composition.
      const template = document.createElement('template')
      template.innerHTML = html
      const next = template.content.querySelector('.editing')
      const current = paper.querySelector('.editing')
      current.replaceChildren(...next.childNodes)
      current.querySelector('button').onclick = draw
      return
    }
    const editor = $('#wk-items')
    panel.querySelector('.wk-body').insertBefore(editor, panel.querySelector('.wk-planbox'))
    paper.innerHTML = html
    if (editing >= 0) paper.querySelector('.editing').after(editor)
    for (const btn of paper.querySelectorAll('[data-open]'))
      btn.onclick = () => (editing === +btn.dataset.open ? draw() : edit(+btn.dataset.open))
    for (const btn of paper.querySelectorAll('[data-new]'))
      btn.onclick = () =>
        append([{ project: '', work: '', gain: '', pending: !!+btn.dataset.new, refs: [] }], true)
  }
  function buildReportHtml(baseName) {
    const u = unit(),
      title = '工作' + u + '报 · ' + range()
    const section = (heading, rows, accent) => {
      if (!rows.length) return ''
      return (
        '<section class="blk"><h2><i style="background:' +
        accent +
        '"></i>' +
        esc(heading) +
        '</h2>' +
        rows
          .map(
            (v) =>
              '<div class="pt">' +
              (v.project ? '<b>' + esc(v.project) + '</b>' : '') +
              '<p>' +
              esc(v.work.trim()) +
              '</p>' +
              (!brief && v.gain.trim() ? '<small>' + esc(v.gain.trim()) + '</small>' : '') +
              '</div>',
          )
          .join('') +
        '</section>'
      )
    }
    const doneRows = items.filter((v) => !v.pending && v.work.trim())
    const todoRows = items.filter((v) => v.pending && v.work.trim())
    const planLines = plan
      .split(/\r?\n/)
      .map((x) => x.trim())
      .filter(Boolean)
    return (
      '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<meta name="livepage-category" content="工作汇报"><title>' +
      esc(title) +
      '</title><style>' +
      ':root{--bg:#f4f7f9;--card:#fff;--ink:#132433;--sub:#4a5f72;--muted:#6c8092;--line:#dce5ec;--c:#067b68}' +
      '@media(prefers-color-scheme:dark){:root{--bg:#10151c;--card:#171e27;--ink:#ecf2f8;--sub:#a5b5c6;--muted:#7d8fa2;--line:#283443;--c:#20b496}}' +
      '*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:14.5px/1.68 "PingFang SC","Microsoft YaHei",sans-serif;padding:28px 16px 48px}' +
      '.doc{max-width:780px;margin:0 auto;background:var(--card);border:1px solid var(--line);border-radius:16px;overflow:hidden}' +
      'header{padding:26px 32px;border-bottom:1px solid var(--line);background:linear-gradient(120deg,var(--card),rgba(6,123,104,.08))}' +
      'h1{margin:0;font-size:24px;letter-spacing:-.4px}header p{margin:6px 0 0;color:var(--muted);font-size:13px}' +
      'main{padding:8px 32px 28px}.blk{padding:18px 0;border-bottom:1px solid var(--line)}.blk:last-child{border-bottom:0}' +
      'h2{margin:0 0 12px;font-size:16px;display:flex;align-items:center;gap:8px}h2 i{width:8px;height:8px;border-radius:3px;display:inline-block}' +
      '.pt{padding:8px 0}.pt b{display:block;font-size:13.5px;color:var(--c);margin-bottom:2px}.pt p{margin:0}.pt small{display:block;margin-top:3px;color:var(--sub);font-size:13px}' +
      'ul{margin:0;padding-left:20px}li{margin:5px 0}footer{padding:14px 32px;border-top:1px solid var(--line);font-size:12px;color:var(--muted)}' +
      '</style></head><body><article class="doc"><header><h1>工作' +
      u +
      '报</h1><p>' +
      esc(range()) +
      ' · ' +
      (brief ? '简洁版' : '正式版') +
      '</p></header><main>' +
      section('本' + u + '进展', doneRows, '#067b68') +
      section('待跟进', todoRows, '#c27816') +
      (planLines.length
        ? '<section class="blk"><h2><i style="background:#036c9c"></i>下' +
          u +
          '计划</h2><ul>' +
          planLines.map((l) => '<li>' + esc(l) + '</li>').join('') +
          '</ul></section>'
        : '') +
      '</main><footer>由工作汇报手动另存 · ' +
      esc(baseName) +
      '</footer></article></body></html>'
    )
  }
  async function saveAsLivepage() {
    const baseName = (monthly ? '工作月报_' + iso(start).slice(0, 7) : '工作周报_' + iso(start))
    if (
      !window.confirm(
        '将当前成稿另存为全局活页「' +
          baseName +
          '」？\n仅保存已整理的汇报正文，不包含原始会话摘录；同名活页会自动递增版本号。',
      )
    )
      return
    const btn = $('#wk-save-livepage')
    btn.disabled = true
    btn.textContent = '正在保存…'
    try {
      const r = await fetch(apiUrl('/livepage-api/weekly/save'), {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: baseName, html: buildReportHtml(baseName) }),
        signal,
      })
      let data = null
      try {
        data = await r.json()
      } catch {}
      if (!r.ok || !data?.ok) throw Error(data?.message || '保存为活页失败，请确认已加载新版 DSH 宿主')
      if (typeof onSavedLivepage === 'function') onSavedLivepage(baseName, data.version)
      else notify('已另存为活页「' + baseName + '」V' + (data.version || 1))
    } catch (e) {
      if (!signal.aborted) notify(e.message || '另存为活页失败')
    } finally {
      if (btn?.isConnected) {
        btn.disabled = false
        btn.textContent = '另存为活页'
      }
    }
  }
  return {
    close,
    open(enabled) {
      close()
      tabs.hidden = !enabled
    },
  }
}

function mount(el, ctx) {
  const root = el.shadowRoot || el.attachShadow({ mode: 'open' })
  const life = new AbortController()
  const signal = life.signal
  const $ = s => root.querySelector(s)
  const $$ = s => [...root.querySelectorAll(s)]
  const esc = s => String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')

  const icons = {downCat:'M6 9l6 6 6-6',manage:'M3 7h6m4 0h8M3 17h10m4 0h4M9 4v6m8 4v6',
    add: 'M12 4.5v15M4.5 12h15',
    document: 'M5 3h9l5 5v13H5zM14 3v6h5M9 12h6M9 16h4',
    folder: 'M2.5 6.5a2 2 0 0 1 2-2h5.2l1.8 2.4h8a2 2 0 0 1 2 2v8.6a2 2 0 0 1-2 2h-15a2 2 0 0 1-2-2z',
    up: 'M12 15.5V4m-4.5 4.5L12 4l4.5 4.5M4 15.5v3a1.5 1.5 0 0 0 1.5 1.5h13a1.5 1.5 0 0 0 1.5-1.5v-3',
    down: 'M12 4v11.5m-4.5-4.5L12 15.5l4.5-4.5M4 15.5v3a1.5 1.5 0 0 0 1.5 1.5h13a1.5 1.5 0 0 0 1.5-1.5v-3',
    back: 'M19 12H5m6-6-6 6 6 6',
    reload: 'M20 5v5h-5M20 10a8 8 0 1 0-1.6 5.2',
    search: 'M16.5 10.5a6 6 0 1 1-12 0 6 6 0 0 1 12 0m-1.5 4.5 4.8 4.8',
    grid: 'M3.5 3.5h6.5v6.5H3.5zM14 3.5h6.5v6.5H14zM3.5 14h6.5v6.5H3.5zM14 14h6.5v6.5H14z',
    list: 'M8 6.5h12.5M8 12h12.5M8 17.5h12.5M3.5 6.5h.6M3.5 12h.6M3.5 17.5h.6',
    star: 'M12 2.8l2.8 5.8 6.4.9-4.6 4.5 1.1 6.3-5.7-3-5.7 3 1.1-6.3-4.6-4.5 6.4-.9z',
    edit: 'M4 16.5 16.3 4.2a1.4 1.4 0 0 1 2 0l1.5 1.5a1.4 1.4 0 0 1 0 2L7.5 20H4zM13.5 7l3.5 3.5',
    max: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
    phone: 'M7 2.5h10a1.5 1.5 0 0 1 1.5 1.5v16a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 20V4A1.5 1.5 0 0 1 7 2.5zM11 18.5h2',
    monitor: 'M3 4.5h18a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1zM12 17.5v3M8 20.5h8',
    check: 'M4.5 12.5l5 5 10-10.5',
    close: 'M6 6l12 12M18 6 6 18',
    more: 'M5.5 12a1.2 1.2 0 1 0 2.4 0 1.2 1.2 0 1 0-2.4 0M10.8 12a1.2 1.2 0 1 0 2.4 0 1.2 1.2 0 1 0-2.4 0M16.1 12a1.2 1.2 0 1 0 2.4 0 1.2 1.2 0 1 0-2.4 0',
    trash: 'M4.5 6.5h15M9.5 4h5M7 6.5l.8 12.6a1.5 1.5 0 0 0 1.5 1.4h5.4a1.5 1.5 0 0 0 1.5-1.4L17 6.5M10 10.5v6M14 10.5v6',
    copy: 'M9 9h10a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 21H9a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 9 9zM5.5 15H5a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 5 3h9a1.5 1.5 0 0 1 1.5 1.5V5',
    info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 10.5v5.5M12 7.5h.01',
    pulse: 'M3 12h4l2.5-6 4 12 2.5-6h5',
    alert: 'M12 3.5 21 19.5H3zM12 9.5v4.5M12 16.8h.01',
    history: 'M4 12a8 8 0 1 0 2.3-5.6L4 8.7M4 4.5v4.2h4.2M12 8v4.2l2.8 1.8',
    share: 'M8 12l8-5m-8 5 8 5M8 12a3 3 0 1 0-6 0 3 3 0 0 0 6 0M22 5a3 3 0 1 1-6 0 3 3 0 0 1 6 0m0 14a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
    plug: 'M9 3v4M15 3v4M6.5 7h11v3.5a5.5 5.5 0 0 1-11 0zM12 16v5',
    code: 'M8.5 7 3.5 12l5 5M15.5 7l5 5-5 5M13.5 4.5l-3 15'
  }
  const icon = (n, w = 16) =>
    `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round"><path d="${icons[n] || ''}"/></svg>`
  const bt = (id, i, t = '', cl = '', tip = t) =>
    `<button id="${id}" type="button" class="${cl}" title="${esc(tip)}" aria-label="${esc(tip)}">${i ? icon(i) : ''}${t ? `<span>${esc(t)}</span>` : ''}</button>`










  root.innerHTML = `<style>
    :host {
      display: block;
      height: 100%;
      container-type: inline-size;
      font: 14px/1.5 -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif;
      color: var(--ink);
      background: var(--bg);
      --bg: #f4f7f9;
      --surface: #ffffff;
      --surface-2: #edf2f6;
      --ink: #132433;
      --sub: #4a5f72;
      --muted: #6c8092;
      --border: #dce5ec;
      --border-strong: #c5d3de;
      --blue: #067b68;
      --blue-hover: #056354;
      --blue-soft: #e3f5ef;
      --jade: #067b68;
      --jade-soft: #e3f5ef;
      --jade-border: #a9decb;
      --ocean: #036c9c;
      --ocean-soft: #e3f4fc;
      --amber: #9b5408;
      --amber-soft: #fef6e8;
      --amber-border: #f0cf95;
      --danger: #c72c3b;
      --danger-soft: #fdf0f1;
      --shadow-sm: 0 1px 2px rgba(15, 32, 48, .05);
      --shadow-md: 0 8px 24px -6px rgba(15, 32, 48, .12), 0 2px 6px -2px rgba(15, 32, 48, .05);
      --shadow-pop: 0 14px 36px -8px rgba(12, 24, 38, .18), 0 0 0 1px var(--border);
    }
    :host([data-night]) {
      --bg: #10151c;
      --surface: #171e27;
      --surface-2: #202935;
      --ink: #ecf2f8;
      --sub: #a5b5c6;
      --muted: #7d8fa2;
      --border: #283443;
      --border-strong: #39485b;
      --blue: #20b496;
      --blue-hover: #2bc9aa;
      --blue-soft: rgba(32, 180, 150, .15);
      --jade: #20b496;
      --jade-soft: rgba(32, 180, 150, .15);
      --jade-border: rgba(32, 180, 150, .36);
      --ocean: #45b3e5;
      --ocean-soft: rgba(69, 179, 229, .15);
      --amber: #f4b65b;
      --amber-soft: rgba(244, 182, 91, .14);
      --amber-border: rgba(244, 182, 91, .34);
      --danger: #f5737f;
      --danger-soft: rgba(245, 115, 127, .14);
      --shadow-sm: 0 1px 2px rgba(0, 0, 0, .28);
      --shadow-md: 0 10px 28px -6px rgba(0, 0, 0, .45);
      --shadow-pop: 0 16px 38px -8px rgba(0, 0, 0, .58), 0 0 0 1px var(--border);
    }
    * { box-sizing: border-box; }
    button, input, select { font: inherit; color: inherit; }
    button, select { cursor: pointer; }
    svg { flex: none; display: block; }
    h1, h2, p { margin: 0; }
    [hidden] { display: none !important; }
    .flex { display: flex; align-items: center; gap: 8px; }
    .grow { flex: 1; min-width: 0; }
    .clip { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }

    /* Buttons */
    button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      background: transparent;
      border: 1px solid transparent;
      border-radius: 8px;
      padding: 7px 11px;
      white-space: nowrap;
      transition: background-color .14s, border-color .14s, color .14s, transform .14s;
    }
    button:hover:not(:disabled) { background: var(--surface-2); }
    button:focus-visible, select:focus-visible, .card:focus-visible, input:focus-visible {
      outline: 2px solid var(--blue);
      outline-offset: 2px;
    }
    button:disabled { opacity: .45; cursor: not-allowed; }
    .btn-primary {
      background: var(--blue);
      color: #fff;
      border-color: var(--blue);
      font-weight: 500;
      padding: 7px 14px;
      box-shadow: var(--shadow-sm);
    }
    .btn-primary:hover:not(:disabled) { background: var(--blue-hover); border-color: var(--blue-hover); }
    .btn-jade {
      background: var(--jade);
      color: #fff;
      border-color: var(--jade);
      font-weight: 500;
      padding: 6px 13px;
    }
    .btn-jade:hover:not(:disabled) { filter: brightness(1.06); background: var(--jade); }
    .btn-outline {
      background: var(--surface);
      border-color: var(--border);
      box-shadow: var(--shadow-sm);
    }
    .btn-outline:hover:not(:disabled) { border-color: var(--border-strong); background: var(--surface-2); }
    .btn-outline.active,
    .btn-outline.active:hover:not(:disabled) {
      background: var(--blue-soft);
      border-color: var(--blue);
      color: var(--blue);
      font-weight: 600;
    }
    .btn-icon { padding: 7px; color: var(--sub); }
    .btn-icon:hover:not(:disabled) { color: var(--ink); }
    .btn-xs { padding: 4px 9px; font-size: 12px; border-radius: 6px; }

    /* Info Tip Bubble (①) */
    .tip-wrap { position: relative; display: inline-flex; align-items: center; }
    .tip-btn {
      width: 20px;
      height: 20px;
      padding: 0;
      border-radius: 50%;
      font-size: 12px;
      font-weight: 600;
      color: var(--muted);
      border: 1px solid var(--border);
      background: var(--surface);
      line-height: 1;
    }
    .tip-btn:hover { color: var(--blue); border-color: var(--blue); background: var(--blue-soft); }
    .tip-pop {
      position: absolute;
      top: calc(100% + 8px);
      left: 50%;
      transform: translateX(-50%);
      width: max-content;
      max-width: 280px;
      padding: 10px 12px;
      border-radius: 10px;
      background: var(--surface);
      color: var(--ink);
      font-size: 12px;
      line-height: 1.55;
      box-shadow: var(--shadow-pop);
      z-index: 40;
      white-space: normal;
      pointer-events: none;
      opacity: 0;
      transition: opacity .14s;
    }
    .tip-wrap.align-right .tip-pop { left: auto; right: 0; transform: none; }
    .tip-wrap.align-left .tip-pop { left: 0; transform: none; }
    .tip-wrap:hover .tip-pop, .tip-wrap:focus-within .tip-pop, .tip-wrap.open .tip-pop {
      opacity: 1;
      pointer-events: auto;
    }

    /* Library View */
    #lib {
      min-height: 100%;
      display: flex;
      flex-direction: column;
    }
    .lib-top {
      background: var(--surface);
      border-bottom: 1px solid var(--border);
      padding: 18px clamp(18px, 3cqw, 40px) 0;
      position: sticky;
      top: 0;
      z-index: 15;
    }
    .lib-top-inner, .lib-body {
      width: 100%;
      max-width: 1620px;
      margin: 0 auto;
    }
    .lib-header {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .brand svg { width: 23px; height: 23px; display: block; }
    .lib-header h1 {
      display: flex; align-items: center; gap: 7px;
      font-size: 22px;
      font-weight: 700;
      letter-spacing: -.4px;
    }
    .divider {
      width: 1px;
      height: 18px;
      background: var(--border);
      margin: 0 2px;
    }
    .sync-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 12px;
      color: var(--sub);
      padding: 3px 6px 3px 8px;
      border-radius: 999px;
      background: transparent;
    }
    .sync-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: var(--jade);
      flex: none;
    }
    .sync-dot.busy { background: var(--blue); animation: pulse 1.1s infinite; }
    .sync-dot.warn { background: var(--amber); }
    .sync-dot.idle { background: var(--muted); }
    @keyframes pulse {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: .45; transform: scale(.8); }
    }
    .sync-refresh {
      padding: 4px;
      border-radius: 6px;
      color: var(--muted);
    }
    .sync-refresh:hover { color: var(--ink); }

    .search-box {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      width: clamp(175px, 20cqw, 260px);
      background: var(--surface-2);
      border: 1px solid transparent;
      border-radius: 9px;
      padding: 6px 8px 6px 10px;
      color: var(--sub);
      transition: background-color .15s, border-color .15s, box-shadow .15s;
    }
    .search-box:focus-within {
      background: var(--surface);
      border-color: var(--blue);
      box-shadow: 0 0 0 3px var(--blue-soft);
    }
    .search-box input {
      border: 0;
      background: none;
      outline: none;
      width: 100%;
      min-width: 0;
      color: var(--ink);
      font-size: 13.5px;
    }
    .search-box input::placeholder { color: var(--muted); }
    .kbd {
      font: 11px/1 ui-monospace, SFMono-Regular, Menlo, monospace;
      color: var(--muted);
      border: 1px solid var(--border);
      background: var(--surface);
      padding: 2px 5px;
      border-radius: 5px;
    }
    .clear-q { padding: 2px; border-radius: 5px; color: var(--muted); }

    /* Unified Single-Row Filter Bar (Scheme 1) */
    .lib-bar {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-top: 12px;
      padding: 9px 0 11px;
      border-top: 1px solid var(--border);
      flex-wrap: wrap;
    }
    .cat-area {
      display: flex;
      align-items: center;
      gap: 4px;
      min-width: 0;
      flex: 1 1 auto;
    }
    .cat-scroll {
      min-width: 0;
      display: flex;
      align-items: center;
      overflow-x: auto;
      gap: 4px;
      scrollbar-width: none;
      padding: 1px 0;
    }
    .cat-scroll::-webkit-scrollbar { display: none; }
    .cat-scroll button,
    .cat-more-btn {
      font-size: 13px;
      color: var(--sub);
      padding: 5px 10px;
      border-radius: 8px;
      flex: none;
      font-weight: 500;
      gap: 6px;
    }
    .cat-scroll button:hover,
    .cat-more-btn:hover {
      background: var(--surface-2);
      color: var(--ink);
    }
    .cat-scroll .selected,
    .cat-scroll .selected:hover,
    .cat-more-btn.selected,
    .cat-more-btn.selected:hover {
      color: var(--blue);
      background: var(--blue-soft);
      font-weight: 600;
    }
    .cat-scroll small,
    .cat-more-btn small {
      font-size: 11.5px;
      opacity: .76;
      font-variant-numeric: tabular-nums;
    }
    .cat-scroll .selected small,
    .cat-more-btn.selected small { opacity: 1; }
    .cat-more-wrap {
      position: relative;
      flex: none;
    }
    .cat-more-pop {
      left: 0;
      right: auto;
      min-width: 196px;
      max-height: 50vh;
      overflow-y: auto;
    }
    .cat-more-item {
      width: 100%;
      justify-content: flex-start;
      padding: 7px 10px;
      font-size: 13px;
      border-radius: 7px;
      color: var(--ink);
      gap: 8px;
    }
    .cat-more-item:hover { background: var(--surface-2); }
    .cat-more-item.selected {
      background: var(--blue-soft);
      color: var(--blue);
      font-weight: 600;
    }
    .cat-more-item small {
      margin-left: auto;
      font-size: 11.5px;
      opacity: .75;
      font-variant-numeric: tabular-nums;
    }
    .cat-utils {
      display: inline-flex;
      align-items: center;
      gap: 3px;
      flex: none;
      margin-left: 2px;
    }
    .cat-util-btn {
      width: 28px;
      height: 28px;
      padding: 0;
      border-radius: 7px;
      color: var(--muted);
      flex: none;
    }
    .cat-util-btn.dashed {
      border: 1px dashed var(--border-strong);
    }
    .cat-util-btn:hover {
      color: var(--ink);
      background: var(--surface-2);
      border-color: var(--border-strong);
    }
    .live-dot-sm {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--jade);
      flex: none;
    }
    .toolbar {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-left: auto;
      flex: none;
      flex-wrap: wrap;
    }
    .attr-filters {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .attr-pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 5px 10px;
      border-radius: 999px;
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--sub);
      font-size: 12.5px;
      font-weight: 500;
      box-shadow: var(--shadow-sm);
    }
    .attr-pill:hover {
      border-color: var(--border-strong);
      color: var(--ink);
      background: var(--surface-2);
    }
    .attr-pill .attr-num {
      font-size: 11.5px;
      opacity: .76;
      font-variant-numeric: tabular-nums;
    }
    .attr-pill.active .attr-num { opacity: 1; }
    #filter-live.active,
    #filter-live.active:hover {
      background: var(--jade-soft);
      border-color: var(--jade-border);
      color: var(--jade);
      font-weight: 600;
    }
    #filter-fav.active,
    #filter-fav.active:hover {
      background: var(--amber-soft);
      border-color: var(--amber-border);
      color: var(--amber);
      font-weight: 600;
    }
    #filter-fav.active svg { fill: currentColor; }
    .bar-sep {
      width: 1px;
      height: 16px;
      background: var(--border);
      flex: none;
    }
    .filter-chip {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 12px;
      color: var(--blue);
      background: var(--blue-soft);
      padding: 3px 6px 3px 10px;
      border-radius: 999px;
    }
    .filter-chip button {
      padding: 1px 4px;
      font-size: 11.5px;
      color: var(--blue);
      border-radius: 999px;
    }
    .select-clean {
      border: 1px solid var(--border);
      background: var(--surface);
      border-radius: 8px;
      padding: 5px 8px;
      font-size: 13px;
      color: var(--sub);
    }
    .select-clean:hover { border-color: var(--border-strong); color: var(--ink); }
    .seg {
      display: inline-flex;
      background: var(--surface-2);
      padding: 2px;
      border-radius: 8px;
      gap: 2px;
    }
    .seg button {
      padding: 5px 7px;
      border-radius: 6px;
      color: var(--sub);
      border: 0;
    }
    .seg button.active {
      background: var(--surface);
      color: var(--ink);
      box-shadow: var(--shadow-sm);
    }

    /* Cards Area */
    .lib-body {
      flex: 1;
      padding: 22px clamp(18px, 3cqw, 40px) 42px;
    }
    #cards {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(256px, 100%), 1fr));
      gap: 16px;
    }
    #cards:not(.rows) .card-info {
      padding: 10px 12px;
      gap: 6px;
    }
    #cards:not(.rows) .card-created { display: none; }
    #cards:not(.rows) .card-meta {
      white-space: nowrap;
    }
    #cards:not(.rows) .type-tag {
      min-width: 0;
    }
    .card {
      position: relative;
      display: flex;
      flex-direction: column;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 13px;
      overflow: hidden;
      cursor: pointer;
      box-shadow: var(--shadow-sm);
      transition: transform .16s ease, box-shadow .16s ease, border-color .16s ease;
    }
    .card:hover {
      transform: translateY(-2px);
      border-color: var(--border-strong);
      box-shadow: var(--shadow-md);
    }
    .cover {
      width: 100%;
      aspect-ratio: 16 / 9.4;
      background: var(--surface-2);
      overflow: hidden;
      position: relative;
      border-bottom: 1px solid var(--border);
    }
    .cover iframe {
      width: 820px;
      height: 490px;
      transform-origin: 0 0;
      border: 0;
      display: block;
      pointer-events: none;
      background: #fff;
      opacity: 0;
      transition: opacity .22s ease;
    }
    .cover iframe.ready { opacity: 1; }
    :host([data-night]) .cover iframe { filter: brightness(.92) contrast(.98); }
    :host([data-night]) .card:hover .cover iframe { filter: none; }
    .cover-badges {
      position: absolute;
      bottom: 10px;
      left: 10px;
      display: flex;
      gap: 6px;
      pointer-events: none;
    }
    .fresh-badge {
      display: inline-flex;
      align-items: center;
      padding: 3px 8px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 600;
      color: #fff;
      background: var(--ocean);
      box-shadow: 0 2px 8px rgba(3, 108, 156, .28);
    }
    .search-wrap { position: relative; }
    .recent-pop { left: 0; right: auto; min-width: 240px; }
    .recent-head { font-size: 11.5px; font-weight: 600; color: var(--muted); padding: 4px 8px 6px; }
    .skel-bar {
      height: 12px;
      border-radius: 6px;
      margin: 8px 0;
      background: linear-gradient(90deg, var(--surface-2) 25%, var(--border) 50%, var(--surface-2) 75%);
      background-size: 200% 100%;
      animation: skelMove 1.3s infinite linear;
    }
    @keyframes skelMove { from { background-position: 200% 0 } to { background-position: -200% 0 } }
    .pop-json-helper {
      margin-top: 10px;
      padding-top: 10px;
      border-top: 1px solid var(--border);
      display: grid;
      gap: 7px;
    }
    .pop-json-helper small { font-size: 11.5px; color: var(--muted); }
    .pop-json-btns { display: flex; gap: 6px; flex-wrap: wrap; }
    .pop-json-btns button { flex: 1; font-size: 12px; padding: 5px 8px; }
    .source-diff {
      flex: 1;
      min-height: 0;
      overflow: auto;
      background: var(--surface);
      font: 12.5px/1.62 ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      padding: 10px 0;
    }
    .diff-line {
      display: grid;
      grid-template-columns: 44px 44px 20px 1fr;
      padding: 1px 14px 1px 8px;
      white-space: pre;
    }
    .diff-line .dln {
      color: var(--muted);
      text-align: right;
      padding-right: 8px;
      user-select: none;
    }
    .diff-line.add { background: rgba(6, 123, 104, .12); }
    .diff-line.add .dmk { color: var(--jade); font-weight: 700; }
    .diff-line.del { background: rgba(199, 44, 59, .11); }
    .diff-line.del .dmk { color: var(--danger); font-weight: 700; }
    :host([data-night]) .diff-line.add { background: rgba(32, 180, 150, .18); }
    :host([data-night]) .diff-line.del { background: rgba(245, 115, 127, .16); }
    .diff-empty { padding: 28px 18px; color: var(--sub); font-family: inherit; }
    .live-badge {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 3px 8px;
      border-radius: 999px;
      font-size: 11.5px;
      font-weight: 600;
      color: #066d5a;
      background: rgba(255, 255, 255, .92);
      border: 1px solid rgba(9, 129, 106, .24);
      backdrop-filter: blur(6px);
      box-shadow: 0 2px 8px rgba(10, 30, 26, .08);
    }
    .live-badge i {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #0d9d81;
      display: block;
    }
    .card-actions {
      position: absolute;
      top: 8px;
      right: 8px;
      display: flex;
      gap: 4px;
      opacity: 0;
      transition: opacity .15s;
    }
    .card:hover .card-actions,
    .card:focus-within .card-actions,
    .card.starred .card-actions {
      opacity: 1;
    }
    .card-act {
      width: 30px;
      height: 30px;
      padding: 0;
      border-radius: 8px;
      background: rgba(255, 255, 255, .92);
      color: #465064;
      border: 1px solid rgba(15, 23, 42, .1);
      backdrop-filter: blur(6px);
      box-shadow: 0 2px 6px rgba(15, 23, 42, .08);
    }
    :host([data-night]) .card-act {
      background: rgba(30, 33, 40, .88);
      color: #cbd3e2;
      border-color: rgba(255, 255, 255, .12);
    }
    .card-act:hover { background: var(--surface); color: var(--blue); border-color: var(--blue); }
    .card-act.star-on { color: #e59600; opacity: 1; }
    .card-act.star-on svg { fill: #f5aa1c; stroke: #e59600; }
    .card.starred .card-act:not(.star-on) { opacity: 0; }
    .card.starred:hover .card-act:not(.star-on),
    .card.starred:focus-within .card-act:not(.star-on) { opacity: 1; }

    .card-info {
      padding: 12px 14px 13px;
      display: flex;
      flex-direction: column;
      gap: 7px;
    }
    .card-heading { min-width: 0; display: grid; gap: 4px; }
    .card-created {
      color: var(--sub);
      font-size: 12px;
      line-height: 1.45;
      font-variant-numeric: tabular-nums;
    }
    .card-created time { white-space: nowrap; }
    .card-title {
      font-size: 14.5px;
      font-weight: 600;
      color: var(--ink);
      line-height: 1.35;
    }
    .card-meta {
      display: flex;
      align-items: center;
      gap: 7px;
      font-size: 12px;
      color: var(--sub);
    }
    .type-tag {
      display: inline-flex;
      align-items: center;
      padding: 1.5px 7px;
      border-radius: 6px;
      font-size: 11.5px;
      font-weight: 500;
    }
    .source-tag {
      color: var(--muted);
      font-size: 12px;
    }
    .ver-pill {
      margin-left: auto;
      font-size: 11.5px;
      font-variant-numeric: tabular-nums;
      color: var(--sub);
      background: var(--surface-2);
      padding: 1.5px 7px;
      border-radius: 6px;
      font-weight: 500;
    }
    .ver-pill.multi {
      color: var(--blue);
      background: var(--blue-soft);
    }

    /* List (Rows) View */
    #cards.rows {
      display: flex;
      flex-direction: column;
      gap: 0;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      overflow: hidden;
    }
    #cards.rows .card {
      flex-direction: row;
      align-items: center;
      border: 0;
      border-bottom: 1px solid var(--border);
      border-radius: 0;
      box-shadow: none;
      padding: 10px 14px;
      gap: 14px;
      transform: none;
    }
    #cards.rows .card:last-child { border-bottom: 0; }
    #cards.rows .card:hover { background: var(--surface-2); }
    #cards.rows .cover {
      width: 88px;
      height: 52px;
      aspect-ratio: auto;
      border: 1px solid var(--border);
      border-radius: 7px;
      flex: none;
    }
    #cards.rows .cover-badges { display: none; }
    #cards.rows .card-info {
      flex: 1;
      min-width: 0;
      padding: 0;
      flex-direction: row;
      align-items: center;
      gap: 12px;
    }
    #cards.rows .card-heading { flex: 1; min-width: 0; }
    #cards.rows .card-meta { flex: none; gap: 10px; }
    #cards.rows .ver-pill { margin-left: 0; min-width: 68px; text-align: center; }
    #cards.rows .card-actions {
      position: static;
      opacity: 1;
      flex: none;
      margin-left: 4px;
    }
    #cards.rows .card-act {
      background: transparent;
      border-color: transparent;
      box-shadow: none;
    }
    #cards.rows .card.starred .card-act:not(.star-on) { opacity: .65; }
    #cards.rows .card:hover .card-act:not(.star-on) { opacity: 1; }
    .row-live-pill {
      display: none;
      align-items: center;
      gap: 4px;
      font-size: 11.5px;
      font-weight: 600;
      color: var(--jade);
      background: var(--jade-soft);
      padding: 2px 7px;
      border-radius: 999px;
    }
    #cards.rows .row-live-pill { display: inline-flex; }

    /* Empty State (Strictly 1 sentence + 1 action button) */
    .empty {
      grid-column: 1 / -1;
      text-align: center;
      padding: 80px 24px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 16px;
    }
    .empty-ico {
      width: 52px;
      height: 52px;
      border-radius: 14px;
      background: var(--surface);
      border: 1px solid var(--border);
      display: grid;
      place-items: center;
      color: var(--blue);
      box-shadow: var(--shadow-sm);
    }
    .empty p { color: var(--sub); font-size: 14.5px; }

    /* Viewer View */
    #viewer {
      height: 100%;
      display: flex;
      flex-direction: column;
      background: var(--bg);
    }
    .viewer-bar {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 10px 16px;
      background: var(--surface);
      border-bottom: 1px solid var(--border);
      min-height: 54px;
      flex-wrap: wrap;
    }
    .viewer-title {
      font-size: 15.5px;
      font-weight: 650;
      color: var(--ink);
    }
    .ver-select {
      border: 1px solid var(--border);
      background: var(--surface-2);
      border-radius: 7px;
      padding: 4px 8px;
      font-size: 12.5px;
      font-weight: 500;
      font-variant-numeric: tabular-nums;
      color: var(--ink);
    }

    /* Live Connected Capsule in Viewer Bar */
    .live-capsule-wrap { position: relative; }
    button.live-capsule {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 10px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 600;
      color: var(--jade);
      background: var(--jade-soft);
      border: 1px solid var(--jade-border);
    }
    button.live-capsule:hover:not(:disabled) {
      background: var(--jade-soft);
      filter: brightness(.96);
    }
    button.live-capsule.err,
    button.live-capsule.err:hover:not(:disabled) {
      color: var(--amber);
      background: var(--amber-soft);
      border-color: var(--amber-border);
    }
    .live-capsule .dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: currentColor;
      animation: pulse 2s infinite;
    }
    .live-capsule.err .dot { animation: none; }
    .popover {
      position: absolute;
      top: calc(100% + 8px);
      right: 0;
      min-width: 220px;
      background: var(--surface);
      border-radius: 11px;
      padding: 6px;
      box-shadow: var(--shadow-pop);
      z-index: 35;
    }
    .live-capsule-wrap .popover { left: 0; right: auto; min-width: 270px; padding: 12px; }
    .pop-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      font-size: 12.5px;
      color: var(--sub);
      padding: 4px 0;
    }
    .pop-row strong { color: var(--ink); font-weight: 600; }
    .pop-actions {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      margin-top: 10px;
      padding-top: 10px;
      border-top: 1px solid var(--border);
    }
    .pop-actions button { flex: 1; font-size: 12.5px; padding: 6px 10px; }

    /* More Menu */
    .menu-wrap { position: relative; }
    .menu-item {
      width: 100%;
      justify-content: flex-start;
      padding: 8px 10px;
      font-size: 13.5px;
      border-radius: 7px;
      color: var(--ink);
    }
    .menu-item:hover { background: var(--surface-2); }
    .menu-item.danger { color: var(--danger); }
    .menu-item.danger:hover { background: var(--danger-soft); }
    .menu-sep { height: 1px; background: var(--border); margin: 5px 4px; }

    /* Contextual Banners (Only shown when needed) */
    .banner {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 9px 18px;
      font-size: 13px;
      border-bottom: 1px solid var(--border);
      flex-wrap: wrap;
    }
    .banner-auth {
      background: var(--jade-soft);
      border-bottom-color: var(--jade-border);
      color: var(--ink);
    }
    .banner-auth .tag {
      font-weight: 600;
      color: var(--jade);
      display: inline-flex;
      align-items: center;
      gap: 5px;
    }
    .banner-warn {
      background: var(--amber-soft);
      border-bottom-color: var(--amber-border);
      color: var(--amber);
    }
    .banner-history {
      background: var(--blue-soft);
      border-bottom-color: rgba(46, 96, 229, .2);
      color: var(--blue);
    }
    .banner-msg { flex: 1; min-width: 200px; }

    /* Canvas */
    #canvas {
      flex: 1;
      min-height: 0;
      display: flex;
      justify-content: center;
      align-items: stretch;
      padding: 12px;
      overflow: auto;
      transition: padding .2s ease;
    }
    #canvas.mobile-mode {
      padding: 20px 16px;
      align-items: flex-start;
    }
    .frame-shell {
      width: 100%;
      height: 100%;
      background: #fff;
      border-radius: 10px;
      border: 1px solid var(--border);
      overflow: hidden;
      box-shadow: var(--shadow-sm);
      transition: width .22s cubic-bezier(.22, 1, .36, 1), box-shadow .22s ease, border-radius .22s ease;
      display: flex;
      flex-direction: column;
    }
    #canvas.mobile-mode .frame-shell {
      width: min(392px, 100%);
      min-height: min(740px, 100%);
      border-radius: 26px;
      border: 6px solid #1f2430;
      box-shadow: 0 20px 48px -12px rgba(15, 23, 42, .28);
    }
    #page {
      width: 100%;
      height: 100%;
      flex: 1;
      border: 0;
      background: #fff;
      display: block;
    }

    #weekly-tabs {
  padding: 0 21px;
  display: flex;
  gap: 22px;
  align-items: center;
  background: var(--surface);
  border-bottom: 1px solid var(--border);
}
#weekly-tabs small {
  color: var(--muted);
  margin-left: auto;
}
#weekly-tabs button {
  padding: 12px 2px;
  color: var(--sub);
  border-radius: 0;
  border: 0;
  border-bottom: 2px solid transparent;
}
#weekly-tabs .active {
  border-color: var(--blue);
  color: var(--blue);
  font-weight: 600;
}
#weekly {
  container-type: inline-size;
  min-height: 0;
  overflow: auto;
  background: var(--bg);
  flex: 1;
  color: var(--ink);
  font-size: 14px;
  line-height: 1.65;
}
.wk-wrap {
  max-width: 1210px;
  margin: auto;
  padding: 22px 28px 40px;
}
.wk-bar,
.wk-dates {
  display: flex;
  gap: 9px;
  align-items: center;
  flex-wrap: wrap;
}
.wk-top {
  margin-bottom: 17px;
}
.wk-dates {
  font-variant-numeric: tabular-nums;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 9px;
  gap: 5px;
  font-size: 14px;
}
.wk-dates button {
  font: 20px/1 Arial;
  color: var(--sub);
  padding: 7px 11px;
}
.wk-top .btn-outline,
.wk-top .btn-primary {
  height: 37px;
}
#wk-saved {
  color: var(--jade);
}
.wk-grid {
  display: grid;
  grid-template-columns: minmax(320px, 36%) minmax(0, 1fr);
  gap: 22px;
  align-items: start;
}
.wk-grid section {
  border: 1px solid var(--border);
  border-radius: 14px;
  overflow-wrap: anywhere;
  background: var(--surface);
  box-shadow: 0 3px 7px #172a5705;
}
.wk-source {
  padding: 18px 20px;
  position: sticky;
  top: 14px;
}
#weekly h3 {
  font-size: 16px;
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  letter-spacing: -0.25px;
}
#weekly h3 svg,
#wk-add {
  color: var(--blue);
}
#weekly fieldset {
  margin: 0;
  padding: 0;
  min-width: 0;
  border: none;
}
#weekly small,
#weekly p,
#weekly details {
  font-size: 12px;
  color: var(--sub);
}
#weekly p {
  white-space: pre-wrap;
  margin: 7px 0;
}
#weekly label,
#weekly summary {
  cursor: pointer;
}
#weekly button:not(.wk-dates button) {
  font-size: 13px;
}
#wk-add {
  padding: 5px;
}
#wk-projects {
  border-top: 1px solid var(--border);
  margin: 12px 0 0;
  padding-top: 14px;
}
#wk-projects > summary {
  font-size: 13px;
  font-weight: 600;
  color: var(--ink);
}
#wk-count {
  float: right;
  font-weight: 400;
}
.wk-projects,
#wk-material {
  max-height: min(410px, 45vh);
  overflow: auto;
}
.wk-projects {
  margin: 10px 0 14px;
}
.wk-projects label {
  display: flex;
  align-items: center;
  gap: 10px;
  border-radius: 8px;
  padding: 10px 8px;
  font-size: 14px;
  color: var(--ink);
}
.wk-projects label:hover {
  background: var(--surface-2);
}
.wk-projects label:has(:checked) {
  background: var(--blue-soft);
}
.wk-projects i {
  display: grid;
  place-items: center;
  font: 600 13px/1 system-ui;
  color: var(--color);
  background: color-mix(in srgb, var(--color) 12%, white);
  border-radius: 7px;
  height: 27px;
  width: 27px;
  flex-shrink: 0;
}
.wk-projects .clip {
  flex: 1;
}
#weekly input[type='checkbox'] {
  width: 15px;
  height: 15px;
  accent-color: var(--blue);
  margin: 0;
  vertical-align: middle;
  cursor: pointer;
}
#wk-read {
  margin-top: 16px;
  width: 100%;
  background: var(--blue);
  border: 0;
  color: white;
  font-weight: 600;
  padding: 9px;
}
#wk-read:not(:disabled):hover {
  background: var(--blue-hover);
}
#wk-read:disabled {
  background: var(--surface-2);
  color: var(--muted);
  opacity: 1;
}
.wk-private {
  display: flex;
  gap: 7px;
  font-size: 12px;
  color: var(--sub);
  line-height: 1.75;
  margin-top: 13px;
}
.wk-private svg {
  margin-top: 3px;
}
#wk-status:empty {
  display: none;
}
#wk-material:not(:empty) {
  max-height: clamp(130px, 100vh - 590px, 340px);
  margin-top: 6px;
}
.wk-entry {
  padding: 12px 8px;
  border-bottom: 1px solid var(--border);
}
.wk-entry label {
  display: flex;
  align-items: center;
  gap: 7px;
  color: var(--sub);
  font-size: 12px;
}
.wk-entry b {
  font-size: 13px;
  color: var(--ink);
}
.wk-entry:has([data-pick]:checked) {
  background: var(--blue-soft);
  border-radius: 8px;
}
.wk-snippet {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  margin: 5px 0 5px 22px;
  font-size: 13px;
}
.wk-entry details {
  margin-left: 22px;
}
#wk-submit {
  margin-top: 12px;
}
#wk-toggle,
#wk-reset {
  color: var(--blue);
  padding: 6px 0;
}
#wk-picks {
  margin-top: 12px;
}
#wk-send {
  flex: 1;
}
#wk-confirm {
  margin-bottom: 12px;
}
#wk-confirm summary {
  color: var(--blue);
}
.wk-source:has(#wk-submit:not([hidden])) .wk-private {
  display: none;
}
.wk-proof {
  padding: 10px;
  background: var(--surface-2);
  border-radius: 7px;
}
.wk-sheet {
  overflow: hidden;
}
.wk-mast {
  height: 125px;
  position: relative;
  background: linear-gradient(110deg, var(--surface), var(--blue-soft));
  padding: 0 6%;
  display: flex;
  flex-direction: column;
  justify-content: center;
  border-bottom: 1px solid var(--border);
}
.wk-mast svg {
  position: absolute;
  right: 0;
  bottom: 0;
  height: 100%;
  width: 62%;
  pointer-events: none;
}
:host([data-night]) .wk-mast svg {
  filter: brightness(0.75) saturate(1.1);
}
.wk-mast h2,
.wk-mast span {
  position: relative;
}
.wk-mast h2 {
  font-size: 28px;
  letter-spacing: 0.6px;
  font-weight: 700;
}
.wk-mast span {
  font-size: 13px;
  color: var(--sub);
  font-variant-numeric: tabular-nums;
  margin-top: 3px;
}
.wk-body {
  padding: 0 6%;
}
.wk-mode {
  margin: 16px 0 2px;
}
.wk-mode .seg button {
  padding: 4px 10px;
}
.wk-block,
.wk-planbox {
  padding: 19px 0 21px;
  border-bottom: 1px solid var(--border);
}
.wk-planbox {
  border: 0;
}
#weekly .wk-body h3 svg {
  background: var(--blue-soft);
  box-sizing: content-box;
  padding: 4px;
  border-radius: 7px;
}
#weekly .pending h3 svg {
  color: var(--amber);
  background: var(--amber-soft);
}
#weekly .wk-planbox h3 svg {
  color: var(--jade);
  background: var(--jade-soft);
}
.wk-point {
  position: relative;
  padding: 12px 34px 0 34px;
  user-select: text;
  font-size: 14px;
  line-height: 1.8;
}
.wk-point b {
  display: block;
  margin-bottom: 2px;
  font-size: 14px;
}
.wk-work,
.wk-gain {
  white-space: pre-wrap;
}
.wk-gain {
  color: var(--sub);
  margin-top: 2px;
}
.wk-point details {
  margin-top: 5px;
}
#weekly .wk-pencil {
  position: absolute;
  right: 0;
  top: 12px;
  color: var(--muted);
  padding: 5px;
}
#weekly .editing .wk-pencil,
#weekly .wk-pencil:hover {
  background: var(--blue-soft);
  color: var(--blue);
}
.wk-empty {
  margin: 10px 0 0 25px;
  color: var(--muted);
  padding: 5px 8px;
}
.wk-empty:hover {
  color: var(--blue);
}
#wk-items {
  background: var(--surface-2);
  padding: 14px;
  border-radius: 9px;
  margin: 14px 0;
}
#wk-items .wk-bar {
  margin: 6px 0;
}
#wk-items label {
  font-size: 13px;
}
#weekly textarea,
#weekly input[data-field='project'] {
  font: inherit;
  color: var(--ink);
  border: 1px solid var(--border-strong);
  border-radius: 8px;
  padding: 8px 10px;
  background: var(--surface);
  min-width: 0;
}
#weekly textarea {
  width: 100%;
  resize: vertical;
  display: block;
  margin: 7px 0;
}
#weekly input[data-field='project'] {
  flex: 1;
}
#weekly #wk-plan {
  border: 1px solid transparent;
  resize: none;
  padding: 6px 8px;
  margin: 8px 0 0 25px;
  width: calc(100% - 25px);
  line-height: 1.8;
}
#weekly #wk-plan:hover {
  background: var(--surface-2);
}
#weekly #wk-plan:focus {
  outline: 1px solid var(--blue);
  background: var(--surface);
}
#weekly textarea::placeholder {
  color: var(--muted);
  font-size: 13px;
}
.wk-end {
  padding: 12px 6%;
  border-top: 1px solid var(--border);
}
#wk-delete {
  padding: 4px;
  color: var(--sub);
}
#wk-delete:hover,
#wk-items [data-remove] {
  color: var(--danger);
}
@container (max-width:990px) {
  .wk-wrap {
    padding: 16px;
  }
  .wk-grid {
    grid-template-columns: 310px minmax(0, 1fr);
    gap: 14px;
  }
  .wk-source {
    padding: 14px;
  }
  .wk-body {
    padding: 0 5%;
  }
  .wk-mast {
    height: 109px;
  }
  .wk-mast h2 {
    font-size: 23px;
  }
  .wk-mast svg {
    width: 54%;
  }
  .wk-mast span {
    font-size: 12px;
  }
}
@container (max-width:760px) {
  .wk-grid {
    display: flex;
    flex-direction: column;
  }
  .wk-grid section {
    width: 100%;
  }
  .wk-source {
    position: static;
  }
  .wk-wrap {
    padding: 12px;
  }
  .wk-top {
    gap: 6px;
  }
  .wk-projects,
  #wk-material:not(:empty) {
    max-height: clamp(120px, 100vh - 595px, 230px);
  }
  #wk-saved {
    margin-right: auto;
  }
  .wk-private br {
    display: none;
  }
  .wk-mast {
    height: 101px;
  }
}
@container (max-width:560px) {
  .wk-top .grow {
    flex-basis: 100%;
    height: 0;
  }
  .wk-dates {
    flex: 1;
    justify-content: space-between;
    font-size: 13px;
  }
  .wk-dates button {
    padding: 6px;
  }
  .wk-mode {
    gap: 2px;
  }
  .wk-mode .seg button {
    padding: 3px 5px;
  }
  .wk-mast svg {
    width: 48%;
  }
  .wk-mast span {
    font-size: 11px;
  }
  .wk-point {
    padding-left: 8px;
  }
  .wk-empty {
    margin-left: 0;
  }
  #weekly #wk-plan {
    margin-left: 0;
    width: 100%;
  }
  .wk-bar {
    gap: 6px;
  }
  .wk-source .btn-outline,
  .wk-source .btn-primary {
    padding: 6px 8px;
  }
  #weekly-tabs small {
    display: none;
  }
}
.wk-wrap {
  padding-top: 0;
}
.wk-top {
  position: sticky;
  top: 0;
  z-index: 3;
  background: var(--bg);
  padding: 16px 0;
  margin-bottom: 0;
}
.wk-source {
  top: 70px;
}
#weekly {
  scroll-padding-top: 84px;
}
#wk-confirm:has(details[open]) {
  max-height: 43vh;
  overflow: auto;
}
.wk-source:has(#wk-confirm details[open]),
.wk-source:has(#wk-projects[open] ~ #wk-material:not(:empty)) {
  position: static;
}
@container (max-width:560px) {
  #weekly {
    scroll-padding-top: 107px;
  }
  .wk-top {
    padding: 8px 0;
  }
  .wk-wrap {
    padding-top: 0;
  }
  .wk-top .grow {
    display: none;
  }
  .wk-top #wk-saved {
    min-width: calc(100% - 215px);
  }
  .wk-top .wk-dates {
    flex: 1 1 calc(100% - 80px);
  }
}
.wk-period {
  order: -1;
}
@container (max-width:760px) {
  .wk-period {
    order: 0;
    margin-right: auto;
  }
  .wk-top .grow {
    display: none;
  }
  .wk-top .wk-dates {
    flex: 1 1 calc(100% - 80px);
  }
  .wk-top #wk-saved {
    min-width: 0;
  }
}
@container (max-width:460px) {
  .wk-top #wk-saved {
    position: absolute;
    top: 100%;
    right: 0;
    padding: 0 6px;
    background: var(--bg);
  }
  .wk-top .btn-primary,
  .wk-top .btn-outline {
    padding: 5px 8px;
  }
}

    /* HTML Source View */
    #source-view {
      flex: 1;
      min-height: 0;
      display: flex;
      padding: 12px;
    }
    .source-shell {
      width: 100%;
      height: 100%;
      min-height: 0;
      display: flex;
      flex-direction: column;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 10px;
      overflow: hidden;
      box-shadow: var(--shadow-sm);
    }
    .source-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 8px 12px;
      background: var(--surface-2);
      border-bottom: 1px solid var(--border);
      flex-wrap: wrap;
    }
    .source-meta {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
      font-size: 12.5px;
      color: var(--sub);
    }
    .source-meta strong {
      font: 600 12.5px/1.4 ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      color: var(--ink);
    }
    #source-stats {
      flex: none;
      font-variant-numeric: tabular-nums;
      color: var(--muted);
    }
    .source-actions {
      display: flex;
      align-items: center;
      gap: 6px;
      flex: none;
    }
    .source-trunc {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 7px 12px;
      font-size: 12.5px;
      color: var(--amber);
      background: var(--amber-soft);
      border-bottom: 1px solid var(--amber-border);
      flex-wrap: wrap;
    }
    .source-scroll {
      flex: 1;
      min-height: 0;
      overflow: auto;
      display: flex;
      align-items: flex-start;
      background: var(--surface);
      font: 12.5px/1.62 ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      tab-size: 2;
    }
    .source-scroll:focus-visible {
      outline: 2px solid var(--blue);
      outline-offset: -2px;
    }
    .source-gutter {
      margin: 0;
      padding: 12px 10px 12px 12px;
      min-width: 46px;
      text-align: right;
      color: var(--muted);
      background: var(--surface);
      border-right: 1px solid var(--border);
      user-select: none;
      flex: none;
      position: sticky;
      left: 0;
      font: inherit;
    }
    .source-code {
      margin: 0;
      padding: 12px 16px;
      flex: 1;
      min-width: 0;
      white-space: pre;
      color: var(--ink);
      font: inherit;
      user-select: text;
    }
    .source-scroll.wrap .source-gutter { display: none; }
    .source-scroll.wrap .source-code {
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }

    /* Toast */
    #toast {
      position: fixed;
      bottom: 24px;
      left: 50%;
      transform: translateX(-50%);
      display: inline-flex;
      align-items: center;
      gap: 12px;
      padding: 10px 14px;
      background: #1a202c;
      color: #f8fafc;
      border-radius: 10px;
      font-size: 13px;
      box-shadow: 0 12px 30px rgba(0, 0, 0, .28);
      z-index: 60;
      max-width: 88vw;
    }
    #toast button {
      padding: 4px 10px;
      font-size: 12px;
      font-weight: 600;
      background: rgba(255, 255, 255, .14);
      color: #fff;
      border-radius: 6px;
    }
    #toast button:hover { background: rgba(255, 255, 255, .24); }

    /* Responsive Container Queries */
    @container (min-width: 501px) and (max-width: 570px) {
      #cards { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    @container (max-width: 920px) {
      .search-box { width: 170px; }
    }
    @container (max-width: 680px) {
      .search-box { order: 8; width: 100%; }
      .divider, .bar-sep { display: none; }
      .lib-bar { gap: 8px; padding: 8px 0 10px; }
      .toolbar { width: 100%; justify-content: flex-end; }
      #cards.rows .card-meta .source-tag { display: none; }
      .viewer-bar { padding: 8px 10px; }
      .seg-viewport { display: none; }
      #source-toggle span { display: none; }
    }
    @container (max-width: 500px) {
      #cards { grid-template-columns: 1fr; }
      #canvas, #source-view { padding: 6px; }
    }
.cat-dot{width:8px;height:8px;flex:none;border-radius:3px;display:inline-block;background:var(--dot)}
button.type-tag{font-size:12px;gap:4px;padding:2px 7px;max-width:145px;color:var(--ink);background:color-mix(in srgb,var(--dot) 10%,var(--surface))}
button.type-tag:hover{border-color:var(--dot);background:color-mix(in srgb,var(--dot) 17%,var(--surface))}
button.type-tag svg{opacity:.8}
#detail-cat{font-size:12px;padding:5px 8px}
#catbox{color:var(--ink);background:var(--surface);border:1px solid var(--border);width:min(480px,94vw);max-height:88dvh;overflow:auto;border-radius:18px;padding:22px;box-shadow:var(--shadow-pop)}
#catbox.wide{width:min(575px,94vw)}
#catbox::backdrop{background:rgba(17,26,48,.26);backdrop-filter:blur(2px)}
#catbox h2{font-size:19px;letter-spacing:-.4px}
#catbox p{font-size:13px;line-height:1.65;color:var(--sub);margin:6px 0 14px;overflow-wrap:anywhere}
#catbox .head button,#catbox .line button{padding:6px 7px;color:var(--sub)}
#catbox .line{padding:12px 0;border-top:1px solid var(--border);gap:5px}
#catbox .cat-dot{width:11px;height:11px;margin:0 5px}
#catbox small{font-size:12px;font-weight:400;color:var(--muted);display:block}
#catbox .bar{margin-top:17px;display:flex;align-items:center;gap:8px;justify-content:flex-end}
#catbox .choice{width:100%;justify-content:start;gap:11px;padding:10px 7px;text-align:left}
#catbox .chosen-cat{background:var(--blue-soft);color:var(--blue)}
#catbox .danger{color:var(--danger)!important}
#catbox .field-error{margin:8px 0 5px;color:var(--danger);font-size:12px;font-weight:500}
#catbox input[aria-invalid="true"]{border-color:var(--danger)}
#catbox label{display:block;font-size:13px;font-weight:550;margin:16px 0 6px}
#catbox .share-option{display:flex;align-items:center;gap:8px;line-height:1.6}
#catbox .share-option input{width:auto;margin:0}
#catbox .share-link{font-size:12px;font-family:ui-monospace,monospace}
#catbox .share-entry{border-bottom:1px solid var(--border);padding:12px 0}
#catbox .share-entry:last-child{border-bottom:0}
#catbox .share-note{color:var(--muted);font-size:12px;line-height:1.6}
#catbox input,#catbox select{width:100%;padding:10px;border-radius:9px;background:var(--surface);border:1px solid var(--border-strong)}
#catbox .swatches{display:flex;flex-wrap:wrap;gap:13px;padding:6px 3px}
#catbox .swatches button{background:var(--dot);width:24px;height:24px;border-radius:50%;padding:0;color:white}
#catbox .swatches .pick{outline:2px solid var(--dot);outline-offset:3px}
#catbox .suggestion{padding:12px;background:var(--blue-soft);color:var(--blue);border-radius:10px;font-size:13px;margin:10px 0;overflow-wrap:anywhere}
#catbox .sep{border-top:1px solid var(--border);margin:10px 0}
#catbox .arrow{font-size:16px}
#catbox:has(#trash-list,#trash-loading){width:min(720px,94vw)}
#catbox:has(#trash-list) .head h2{display:flex;align-items:center;gap:10px}
#catbox .trash-count{font-size:13px;color:var(--blue);background:var(--blue-soft);border-radius:6px;padding:2px 8px;letter-spacing:0}
.trash-tools{position:relative;margin:12px 0}
.trash-tools svg{position:absolute;left:12px;top:12px;color:var(--muted);pointer-events:none}
#catbox #trash-search{padding:9px 12px 9px 36px;background:var(--bg);border-color:var(--border)}
#trash-list{max-height:calc(86dvh - 195px);min-height:80px;overflow:auto;overscroll-behavior:contain;border-top:1px solid var(--border)}
.trash-row{padding:15px 2px;display:grid;align-items:center;gap:10px 13px;grid-template-columns:36px minmax(0,1fr) auto}
.trash-row + .trash-row{border-top:1px solid var(--border)}
.trash-row:last-child{padding-bottom:5px}
.trash-doc{width:36px;height:41px;border-radius:9px;display:grid;place-items:center;background:var(--surface-2);color:var(--sub)}
.trash-name{font-size:15px;font-weight:600;overflow-wrap:anywhere}
.trash-meta{display:flex;flex-wrap:wrap;align-items:center;gap:2px 12px;margin-top:3px;font-size:12px;color:var(--sub);font-variant-numeric:tabular-nums}
.trash-id{color:var(--muted);font-size:11.5px}
.trash-toggle{padding:2px 0;color:var(--blue);gap:3px}
.trash-toggle[aria-expanded=true] svg{transform:rotate(180deg)}
.trash-actions button{padding:6px 10px;font-size:13px}
.trash-restore{background:var(--blue-soft);color:var(--blue);font-weight:600}
.trash-restore:hover:not(:disabled){background:var(--blue);color:var(--surface)}
.trash-remove{color:var(--sub)}
.trash-remove:hover:not(:disabled){color:var(--danger)}
.trash-files,.trash-row .field-error{grid-column:2/-1}
.trash-files{padding:6px 12px;background:var(--bg);border-radius:8px;font-size:12px;color:var(--sub)}
.trash-files div{padding:5px 0;overflow-wrap:anywhere}
.trash-files b{color:var(--blue);display:inline-block;min-width:36px;margin-right:8px}
.trash-empty{display:grid;justify-items:center;text-align:center;gap:8px;padding:38px 0}
.trash-empty svg{color:var(--muted);margin-bottom:5px}
.trash-empty span{font-size:13px;color:var(--sub)}
#catbox .trash-confirm-files{overflow-wrap:anywhere;font-size:13px}
#catbox .trash-confirm-files .line{display:block;padding:9px 0}
@media(max-width:640px){
  .trash-row{grid-template-columns:30px minmax(0,1fr);gap:7px 10px;align-items:start}
  .trash-doc{width:30px;height:35px}
  .trash-actions{grid-column:2}
  .trash-meta{gap:3px 9px}
  .trash-files,.trash-row .field-error{grid-column:1/-1}
  #trash-list{max-height:calc(86dvh - 218px)}
}
#catbox .cat-choice-list{max-height:42vh;overflow:auto}
@container (max-width: 740px) {
  #cards.rows .card-info { flex-direction: column; align-items: stretch; gap: 5px; }
  #cards.rows .card-meta { row-gap: 4px; }
}
@container (max-width: 500px) {
  #cards.rows .card { padding: 9px 8px; gap: 8px; }
  #cards.rows .cover { width: 52px; height: 38px; }
  #cards.rows .card-actions { gap: 1px; margin-left: 0; }
}
@container(max-width:740px){.cat-scroll button,.cat-more-btn{padding:5px 8px}.attr-pill{padding:4px 8px;font-size:12px}#cards.rows .card-meta{flex-wrap:wrap;flex-shrink:1}button.type-tag{max-width:115px}}
@media(max-width:530px){#catbox{padding:16px}#catbox .line{gap:2px}#catbox .line button{padding:5px}#catbox .bar{flex-wrap:wrap}}
  </style>

  <section id="lib">
    <div class="lib-top">
      <div class="lib-top-inner">
        <div class="lib-header">
          <h1><span class="brand" aria-hidden="true"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192" width="192" height="192" fill="#00BF94">
  <path d="M14 52C37 54 57 62 70 78C58 105 51 143 48 181C44 161 29 144 14 138Z"/>
  <path d="M48 182C66 73 108 25 178 10V108C121 109 76 138 48 182Z"/>
  <path d="M48 182C77 156 112 144 148 142L142 178C110 173 76 172 48 182Z"/>
</svg></span>活页</h1>
          <span class="divider"></span>
          <div class="sync-pill" id="sync-wrap">
            <span class="sync-dot" id="sync-dot"></span>
            <span id="sync-text">已同步</span>
            <span class="tip-wrap align-left">
              <button type="button" class="tip-btn" aria-label="收录规则说明">i</button>
              <span class="tip-pop" id="sync-tip">自动收录全局目录下的 *.vN.livepage.html，单文件上限 10 MiB。</span>
            </span>
            <button type="button" id="refresh" class="sync-refresh" title="重新扫描目录" aria-label="重新扫描目录">${icon('reload', 14)}</button>
          </div>
          <div class="grow"></div>
          <div class="search-wrap">
            <label class="search-box">
              ${icon('search', 15)}
              <input id="query" type="text" placeholder="搜索活页或分类" autocomplete="off">
              <button type="button" id="clear-q" class="clear-q" hidden title="清除搜索" aria-label="清除搜索">${icon('close', 13)}</button>
              <span class="kbd" id="search-kbd">/</span>
            </label>
            <div class="popover recent-pop" id="recent-pop" hidden></div>
          </div>
          <button id="share-manage" type="button" class="btn-outline" hidden>${icon('share')}<span>正在分享</span></button>
          ${bt('trash', 'trash', '回收站', 'btn-outline', '查看并恢复已移至回收站的活页')}
          ${bt('import', 'down', '导入 HTML', 'btn-outline', '导入本地 HTML 到当前浏览器')}
          ${bt('create', 'add', '新建活页', 'btn-primary', '在 DSH 新会话中创建活页')}
          <input type="file" accept=".html,.htm" id="upload" hidden>
        </div>

        <div class="lib-bar">
          <div class="cat-area">
            <div class="cat-scroll" id="categories" role="tablist" aria-label="活页分类"></div>
            <div class="cat-more-wrap" id="cat-more-wrap" hidden>
              <button type="button" id="cat-more-btn" class="cat-more-btn" aria-haspopup="menu" aria-expanded="false"></button>
              <div class="popover cat-more-pop" id="cat-more-pop" hidden></div>
            </div>
            <div class="cat-utils">
              ${bt('plusCat', 'add', '', 'cat-util-btn dashed', '新建分类')}
              ${bt('manage', 'manage', '', 'cat-util-btn', '管理分类')}
            </div>
          </div>
          <div class="toolbar">
            <span class="filter-chip" id="filter-chip" hidden>
              <span id="filter-summary"></span>
              <button type="button" id="reset-filter" title="清除筛选">清除</button>
            </span>
            <div class="attr-filters" role="group" aria-label="快捷筛选">
              <button type="button" id="filter-live" class="attr-pill" aria-pressed="false" title="只看动态数据活页">
                <span class="live-dot-sm"></span><span>动态</span><span class="attr-num" id="num-live">0</span>
              </button>
              <button type="button" id="filter-fav" class="attr-pill" aria-pressed="false" title="只看收藏的活页">
                ${icon('star', 13)}<span>收藏</span><span class="attr-num" id="num-fav">0</span>
              </button>
            </div>
            <span class="bar-sep"></span>
            <select id="sort" class="select-clean" aria-label="排序方式">
              <option value="smart">默认排序</option>
              <option value="recent">最近打开</option>
              <option value="version">按版本号</option>
              <option value="name">按名称</option>
            </select>
            <div class="seg" role="group" aria-label="视图切换">
              ${bt('view-grid', 'grid', '', 'active', '网格视图')}
              ${bt('view-list', 'list', '', '', '列表视图')}
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="lib-body">
      <div id="cards"></div>
    </div>
  </section>

  <section id="viewer" hidden>
    <header class="viewer-bar">
      ${bt('back', 'back', '', 'btn-icon', '返回活页列表 (Esc)')}
      <strong class="viewer-title clip" id="title"></strong><button class="type-tag" id="detail-cat" title="调整分类"></button>
      <select id="versions" class="ver-select" aria-label="切换版本"></select>

      <div class="live-capsule-wrap" id="live-capsule-wrap" hidden>
        <button type="button" id="live-capsule" class="live-capsule">
          <span class="dot"></span>
          <span id="live-capsule-text">已订阅</span>
        </button>
        <div class="popover" id="live-popover" hidden>
          <div class="pop-row"><span>数据来源</span><strong id="pop-source">—</strong></div>
          <div class="pop-row"><span>同步方式</span><strong id="pop-mode">—</strong></div>
          <div class="pop-row"><span>最近更新</span><strong id="pop-time">—</strong></div>
          <div class="pop-actions">
            <button type="button" id="pop-retry" class="btn-outline">立即刷新</button>
            <button type="button" id="pop-disconnect" class="btn-outline">暂停更新</button>
            <button type="button" id="pop-revoke" class="btn-outline" style="color:var(--danger)" hidden>撤销信任</button>
          </div>
          <div class="pop-json-helper" id="pop-json-helper" hidden>
            <small>外部脚本写入同名 .data.json 即可自动刷新</small>
            <div class="pop-json-btns">
              <button type="button" id="pop-copy-json-path" class="btn-outline">复制路径</button>
              <button type="button" id="pop-copy-json-node" class="btn-outline">Node 脚本</button>
              <button type="button" id="pop-copy-json-sh" class="btn-outline">Shell 脚本</button>
            </div>
          </div>
        </div>
      </div>

      <div class="grow"></div>

      <div class="seg seg-viewport" role="group" aria-label="预览宽度">
        ${bt('wide', 'monitor', '', 'active', '桌面宽度')}
        ${bt('narrow', 'phone', '', '', '手机宽度 (390px)')}
      </div>
      ${bt('run', 'reload', '', 'btn-icon', '重新运行页面')}
      ${bt('full', 'max', '', 'btn-icon', '全屏查看')}
      <button id="source-toggle" type="button" class="btn-outline" aria-pressed="false" title="查看 HTML 源码" aria-label="查看 HTML 源码">${icon('code')}<span>源码</span></button>

      <span class="tip-wrap align-right" id="file-info-wrap">
        <button type="button" class="tip-btn" aria-label="文件信息">i</button>
        <span class="tip-pop" id="file-info-pop"></span>
      </span>

      ${bt('share', 'share', '分享', 'btn-outline', '局域网分享当前活页')}
      ${bt('edit', 'edit', '在 DSH 中修改', 'btn-primary', '在新会话中修改当前版本')}

      <div class="menu-wrap">
        ${bt('more-btn', 'more', '', 'btn-outline btn-icon', '更多操作')}
        <div class="popover" id="more-menu" hidden>
          <button type="button" id="menu-export" class="menu-item">${icon('up', 15)}<span>导出 HTML</span></button>
          <button type="button" id="menu-copy-html" class="menu-item">${icon('code', 15)}<span>复制 HTML 源码</span></button>
          <button type="button" id="menu-copy" class="menu-item">${icon('copy', 15)}<span>复制文件路径</span></button>
          <div class="menu-sep" id="menu-sep"></div>
          <button type="button" id="menu-remove" class="menu-item danger">${icon('trash', 15)}<span id="menu-remove-label">移至回收站</span></button>
        </div>
      </div>
    </header>

    <div class="banner banner-history" id="history-banner" hidden>
      ${icon('history', 16)}
      <span class="banner-msg" id="history-msg"></span>
      <button type="button" id="back-latest" class="btn-outline btn-xs">回到最新版本</button>
    </div>

    <div class="banner banner-auth" id="auth-banner" hidden>
      <span class="tag">${icon('pulse', 15)}动态数据</span>
      <span class="banner-msg" id="auth-msg"></span>
      <span class="tip-wrap align-right">
        <button type="button" class="tip-btn" aria-label="数据权限说明">i</button>
        <span class="tip-pop">插件仅向当前活页只读推送声明的数据快照，不提供写文件能力。自建活页中的脚本可能通过跳转页面传出已收到的数据，只信任来源确定的版本。离开页面后停止更新。</span>
      </span>
      <button type="button" id="connect" class="btn-jade">信任此版本并更新</button>
      <button type="button" id="revoke-trust" class="btn-outline btn-xs" hidden>撤销信任</button>
    </div>

    <div class="banner banner-warn" id="error-banner" hidden>
      ${icon('alert', 16)}
      <span class="banner-msg" id="error-msg"></span>
      <button type="button" id="error-retry" class="btn-outline btn-xs">立即重试</button>
      <button type="button" id="error-disconnect" class="btn-outline btn-xs">暂停更新</button>
    </div>

    <div id="canvas">
      <div class="frame-shell">
        <div id="weekly-tabs" hidden>
          <button id="stats-open" class="active">统计概览</button><button id="weekly-open">工作汇报</button>
          <small>汇报需手动生成，不随统计页分享</small>
        </div>
        <div id="weekly" hidden></div>
        <iframe id="page" title="活页预览" sandbox="allow-scripts" allow="clipboard-write" referrerpolicy="no-referrer"></iframe>
      </div>
    </div>

    <div id="source-view" hidden>
      <div class="source-shell">
        <div class="source-bar">
          <div class="source-meta clip">
            <strong id="source-filename" class="clip"></strong>
            <span id="source-stats"></span>
          </div>
          <div class="source-actions">
            <button type="button" id="source-diff" class="btn-outline btn-xs" aria-pressed="false" hidden>对比上一版</button>
            <button type="button" id="source-wrap" class="btn-outline btn-xs" aria-pressed="false">自动换行</button>
            <button type="button" id="source-copy" class="btn-primary btn-xs">${icon('copy', 14)}<span>复制源码</span></button>
            <button type="button" id="source-close" class="btn-outline btn-xs">返回预览</button>
          </div>
        </div>
        <div id="source-trunc-bar" class="source-trunc" hidden>
          <span id="source-trunc-msg"></span>
          <button type="button" id="source-show-all" class="btn-outline btn-xs">加载全部</button>
        </div>
        <div class="source-scroll" id="source-scroll" tabindex="0" aria-label="HTML 源码内容">
          <pre class="source-gutter" id="source-gutter" aria-hidden="true"></pre>
          <pre class="source-code" id="source-code"></pre>
        </div>
        <div class="source-diff" id="source-diff-view" hidden tabindex="0" aria-label="与上一版本差异对比"></div>
      </div>
    </div>
  </section>

<dialog id="catbox" aria-label="分类设置"></dialog>  <div role="status" id="toast" hidden>
    <span id="toast-text"></span>
    <button type="button" id="toast-action" hidden></button>
  </div>`

  const readStore = (k, fallback) => { try { return JSON.parse(localStorage.getItem(k)) ?? fallback } catch { return fallback } }
  const storage = 'livepage:v1:' + location.origin + ':'
  const scopeId = 'global'
  const prefs = readStore(storage + 'prefs', {})
  const legacyRaw = readStore(storage + 'workspace', '')
  const legacyScope = typeof legacyRaw === 'string' && legacyRaw ? legacyRaw : ''
  const localKey = id => storage + id
  let toastTimer, liveOnly = false, favOnly = false, viewMode = readStore(storage + 'view', 'grid'), sortMode = readStore(storage + 'sort', 'smart')
  let catalog = [], page = null, version = null, rows = [], busy = false, pending = false, lastKey = '', local = [], storeDir = '', scanAgain = false, scanEpoch = 0
  let stopLive = () => {}, manualRefreshLive = null, liveConnected = false
  let livePaused = false, prepareEpoch = 0, activeTrustKey = null, sessionGrant = null
  let shares = [], shareNetworks = [], shareUiEpoch = 0, sharesEpoch = 0
  let capturePort=null, captureListener=null, capturePending=null, guideChatListener=null
  let sourceOpen = false, sourceWrap = false, sourceExpanded = false, sourceDiff = false, sourceCopyTimer
  const freshBases = new Set()
  const diffCache = new Map()
  const SOURCE_PREVIEW_LIMIT = 512 * 1024
  const SOURCE_GUTTER_MAX_LINES = 50000
  const revokedKeys = new Set()

  function writeStore(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); return true }
    catch { notify('浏览器存储不足，未能保存'); return false }
  }

  function notify(text, actionLabel = '', actionFn = null) {
    clearTimeout(toastTimer)
    $('#toast-text').textContent = text
    const btn = $('#toast-action')
    if (actionLabel && actionFn) {
      btn.textContent = actionLabel
      btn.hidden = false
      btn.onclick = () => { $('#toast').hidden = true; actionFn() }
    } else {
      btn.hidden = true
      btn.onclick = null
    }
    $('#toast').hidden = false
    toastTimer = setTimeout(() => { $('#toast').hidden = true }, actionLabel ? 6500 : 3800)
  }

  function setSync(text, state = 'ok', tip = '') {
    const dot = 'sync-dot' + (state === 'ok' ? '' : ' ' + state)
    if ($('#sync-text').textContent !== text) $('#sync-text').textContent = text
    if ($('#sync-dot').className !== dot) $('#sync-dot').className = dot
    if (tip && $('#sync-tip').textContent !== tip) $('#sync-tip').textContent = tip
  }

  const writeLocal = list => writeStore(localKey(scopeId),list.filter(a=>!a.indexedImport).map(a=>a.example?{...a,html:undefined}:a))
  async function importStorage(mode, operation) {
    const database=await new Promise((resolve,reject)=>{
      const req=indexedDB.open('dsh-livepage:imports:v1',1)
      req.onupgradeneeded=()=>req.result.createObjectStore('imports',{keyPath:'base'})
      req.onsuccess=()=>resolve(req.result)
      req.onerror=()=>reject(req.error)
      req.onblocked=()=>reject(Error('浏览器导入存储被占用'))
    })
    try {
      return await new Promise((resolve,reject)=>{
        const tx=database.transaction('imports',mode)
        let request
        tx.oncomplete=()=>resolve(request.result)
        tx.onabort=()=>reject(tx.error||Error('浏览器存储操作未完成'))
        request=operation(tx.objectStore('imports'))
      })
    } finally { database.close() }
  }
  const persistImport = item=>importStorage('readwrite',store=>store.put(item))
  const removeImport = item=>importStorage('readwrite',store=>store.delete(item.base))
  async function loadImports() {
    try {
      const stored=await importStorage('readonly',store=>store.getAll())
      if(signal.aborted)return
      const imports=stored.filter(a=>a?.indexedImport&&a.local&&!a.example&&typeof a.html==='string'&&new TextEncoder().encode(a.html).length<=fileLimits.htmlBytes)
        .sort((a,b)=>(b.importedAt||0)-(a.importedAt||0))
      const fresh=imports.filter(a=>!local.some(x=>x.base===a.base))
      if(fresh.length){local.unshift(...fresh);if(!page)render()}
    } catch { if(!signal.aborted)notify('无法读取本机导入存储') }
  }

  const on = (sel, fn) => { const n = $(sel); if (n) n.onclick = fn }

  function pushIframeTheme() {
    if (!version?.example) return
    const frame = $('#page')
    try { frame?.contentWindow?.postMessage({ kind: 'livepage-theme', dark: el.hasAttribute('data-night') }, '*') } catch {}
  }

  function syncTheme() {
    const night = document.documentElement.classList.contains('dark') ||
      (() => { const c = getComputedStyle(el.parentNode || document.body).color.match(/\d+/g); return !!c && +c[0] > 170 })()
    const prev = el.hasAttribute('data-night')
    el.toggleAttribute('data-night', night)
    if (prev !== night) {
      pushIframeTheme()
      if (!page) render()
    }
  }
  syncTheme()

  const resizeObs = new ResizeObserver(entries => {
    for (const entry of entries) {
      const iframe = entry.target.querySelector('iframe')
      if (iframe) iframe.style.transform = `scale(${entry.contentRect.width / 820})`
    }
  })

  const hiddenExamplesKey = storage + 'hidden-examples:' + scopeId
  function readHiddenExamples() {
    const arr = readStore(hiddenExamplesKey, [])
    return Array.isArray(arr) ? arr : []
  }
  function writeHiddenExamples(list) {
    writeStore(hiddenExamplesKey, [...new Set(list)])
  }

  function loadLocal() {
    let saved = readStore(localKey(scopeId), null)
    if (saved === null && legacyScope) saved = readStore(localKey(legacyScope), null)
    if (!Array.isArray(saved)) return defaultSamples()
    const list = saved.map(a => a.example ? rebuildExample(a) : a)
    const hasAnyExample = list.some(a => a.example)
    if (hasAnyExample) {
      const hidden = new Set(readHiddenExamples())
      const missing = defaultSamples().filter(d => !hidden.has(d.base) && !list.some(a => a.example && a.base === d.base))
      if (missing.length) list.unshift(...missing)
    }
    return list
  }

  function apiUrl(path) {
    const relative = String(path).replace(/^\/+/, '')
    return typeof document === 'undefined' ? '/' + relative : new URL(relative, document.baseURI).href
  }

  async function apiGet(path, sig = signal) {
    const r = await fetch(apiUrl(path), { method: 'GET', credentials: 'same-origin', cache: 'no-store', signal: sig })
    let body = null
    try { body = await r.json() } catch {}
    if (!r.ok || !body || body.ok === false) {
      throw Error(body?.message || (r.status === 404 ? '插件宿主读取接口未就绪，请重启 DSH Web 加载新版本' : `读取失败 (${r.status})`))
    }
    return body
  }

  const pattern = /^([-_\p{L}\d]{1,80})\.v([1-9]\d{0,6})\.livepage\.html$/u

  function identify(item) {
    const html = item.html
    const category=html.match(/<meta\s+name=["']livepage-category["']\s+content="([^"]+)"/i)?.[1]
    const tag = html.match(/<meta\s+name=["']livepage-type["']\s+content=["']([^"']+)["']/i)?.[1]
    const title = html.match(/<title>([^<]{1,120})<\/title>/i)?.[1] || item.base
    return {...item,title,category,type:tag||''}
  }

  // Keep the original base as the storage identity for existing favorites and category assignments.
  const GUIDE_BASE = 'LivePage使用指南'
  // Birth times of the two original bundled V1 source files, retained as release
  // metadata: rebuilding or installing the package must not give them a new date.
  const sampleCreatedAt = Date.parse('2026-12-24T03:45:03.637Z')
  const guideCreatedAt = Date.parse('2026-12-24T06:02:19.418Z')
  function sampleItem(previous = {}) {
    return identify({...previous,name:'工作统计.v1.livepage.html',base:'DSH文档变更',n:1,local:true,example:true,createdAt:sampleCreatedAt,html:sampleHTML})
  }
  function guideItem(previous = {}) {
    return identify({...previous,name:'活页灵感中心.v1.livepage.html',base:GUIDE_BASE,n:1,local:true,example:true,createdAt:guideCreatedAt,html:guideHTML})
  }
  function defaultSamples() {
    return [guideItem(), sampleItem()]
  }
  function rebuildExample(a) {
    return a.base === GUIDE_BASE ? guideItem(a) : sampleItem(a)
  }
  function exampleCover(a) {
    return a.base === GUIDE_BASE ? guideCover : sampleCover
  }

  function spec(a) {
    if (!a || (a.local&&!a.example)) return null
    const raw = a.html.match(/<script id="livepage" type="application\/json">([\s\S]*?)<\/script>/i)
    if (!raw) return null
    try {
      const m = JSON.parse(raw[1])
      if (m.v !== 1) throw Error()
      if (m.source === 'json') {
        return {
          source: 'json',
          shortLabel: '动态 · JSON',
          sourceText: `${storeDir ? storeDir + '/' : ''}${a.base}.data.json`,
          label: `将只读定时读取全局活页目录下的 ${a.base}.data.json（上限 256 KiB）`
        }
      }
      const validKey = k => typeof k === 'string' && /^[a-zA-Z][a-zA-Z0-9_]{0,47}$/.test(k) && !['constructor', 'prototype'].includes(k)
      if (m.source === 'sessions' && validKey(m.projection) && Array.isArray(m.fields) && m.fields.length > 0 && m.fields.length <= 12 && m.fields.every(validKey)) {
        const fields = [...new Set(m.fields)]
        const span = Number.isInteger(m.days) && m.days >= 1 && m.days <= 30 ? m.days : 7
        return {
          source: 'sessions',
          projection: m.projection, daily: m.daily === true, days: span,
          fields,
          shortLabel: '动态 · 会话',
          sourceText: `全部未归档会话 · ${fields.length} 项指标`,
          label: `将汇总全部未归档会话的 ${m.projection} 数值字段：${fields.join('、')}`
        }
      }
    } catch {}
    return { invalid: true, shortLabel: '声明无效', label: '数据声明无效，未建立连接' }
  }

  const timestamp = ms => Number.isFinite(ms) && ms > 0 && ms <= 8.64e15 ? Math.trunc(ms) : null
  function importTime(a) {
    if (timestamp(a.importedAt)) return timestamp(a.importedAt)
    // Older importers used either the filename or the basename followed by -Date.now().
    // Match only that exact generated key; a number in a user-supplied filename is not a date.
    if (a.indexedImport || typeof a.name !== 'string' || typeof a.base !== 'string') return null
    const m = a.base.match(/^(.*)-(\d{13})$/u)
    return m && (m[1] === a.name || m[1] === a.name.replace(/\.html?$/i, '')) ? timestamp(+m[2]) : null
  }
  function creationLine(a) {
    const imported = a.local && !a.example
    const label = imported ? '导入时间' : '创建时间'
    const ms = imported ? importTime(a) : timestamp(a.createdAt)
    if (ms === null) return '<div class="card-created">' + label + ' 未记录</div>'
    const d = new Date(ms), pad = n => String(n).padStart(2, '0')
    const display = d.getFullYear() + '-' + pad(d.getMonth()+1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes())
    const source = imported ? '加入当前浏览器的时间' : a.example ? '内置示例 V1 源文件的创建时间' : '全局目录中 V1 文件的创建时间'
    return '<div class="card-created" title="' + source + '（本地时间）">' + label + ' <time datetime="' + d.toISOString() + '">' + display + '</time></div>'
  }

  // Retrying a failed read must not reload the other previews.
  function applyCatalog(next) {
    const changed = next.length !== catalog.length || next.some((item, i) => {
      const prev = catalog[i]
      return item.name !== prev.name || item.html !== prev.html || item.createdAt !== prev.createdAt ||
        item.versions.length !== prev.versions.length ||
        item.versions.some((v, j) => v.name !== prev.versions[j].name)
    })
    catalog = next
    if (changed) render()
  }

  async function scan(force = false) {
    if (signal.aborted || page || document.hidden) return
    if (busy) { if (force) scanAgain = true; return }
    busy = true
    const epoch=scanEpoch
    try {
      if (force) setSync('扫描中…', 'busy')
      const res = await apiGet('/livepage-api/list')
      if (signal.aborted||epoch!==scanEpoch) return
      storeDir = res.dir || storeDir
      const matched = (res.entries || []).filter(f => f && typeof f.name === 'string' && pattern.test(f.name))
        .sort((a, b) => a.name.localeCompare(b.name))
      const key = JSON.stringify(matched.map(f => [f.name, f.size, timestamp(f.createdAt)]))
      if (lastKey === key && !force) {
        setSync('已同步 · 全局目录', 'ok', `自动收录全局目录下的 *.vN.livepage.html，当前共 ${catalog.length} 张活页，单文件上限 10 MiB。`)
        return
      }
      const map = new Map(), firstCreated = new Map()
      let skipped = 0
      for (const f of matched) {
        const [, base, n] = f.name.match(pattern)
        if (n === '1') firstCreated.set(base, timestamp(f.createdAt))
        if (f.size > fileLimits.htmlBytes) { skipped++; continue }
        const list = map.get(base) || []
        list.push({ name: f.name, base, n: +n, size: f.size })
        map.set(base, list)
      }
      const next = []
      for (const versions of map.values()) {
        versions.sort((a, b) => b.n - a.n)
        const item = versions[0]
        try {
          const old = catalog.find(a => a.name === item.name)
          const obj = old && old.size === item.size && !force ? old : await load(item)
          if (signal.aborted||epoch!==scanEpoch) return
          next.push({ ...obj, versions, createdAt: firstCreated.get(item.base) ?? null })
        } catch { skipped++ }
      }
      if (signal.aborted||epoch!==scanEpoch) return
      const freshItems = lastKey ? next.filter(x => !catalog.some(a => a.name === x.name)) : []
      for (const fi of freshItems) freshBases.add(fi.base)
      lastKey = skipped ? '' : key
      applyCatalog(next)
      setSync(
        skipped ? `已同步 (${skipped} 项跳过)` : '已同步 · 全局目录',
        skipped ? 'warn' : 'ok',
         `自动收录全局目录下的 *.vN.livepage.html，当前共 ${catalog.length} 张全局活页${skipped ? `，${skipped} 项超限或读取失败` : ''}。单文件上限 10 MiB。`
      )
      if (freshItems.length) {
        const first = freshItems[0]
        notify(
          freshItems.length === 1 ? `已自动收录「${first.title}」` : `已自动收录 ${freshItems.length} 项更新`,
          '立即打开',
          () => openPage(first)
        )
      }
    } catch (e) {
      if (!signal.aborted&&epoch===scanEpoch) setSync('读取失败', 'warn', `${e.message || '读取失败'}（可在全局目录创建活页后重试）`)
    } finally {
      busy = false
      if (scanAgain && !signal.aborted && !page) { scanAgain = false; void scan(true) }
    }
  }

  async function load(item) {
    const res = await apiGet('/livepage-api/file?name=' + encodeURIComponent(item.name))
    const html = res.html
    if (typeof html !== 'string' || new TextEncoder().encode(html).length > fileLimits.htmlBytes) throw Error('文件超限')
    if (!/<\/html>\s*$/i.test(html)) throw Error('文件未写完')
    return identify({ ...item, html })
  }

  function sandbox(s, preview, fallbackInfo = null) {
    const csp = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'; script-src " + (preview ? "'none'" : "'unsafe-inline'")
    const head = '<!doctype html><meta http-equiv="Content-Security-Policy" content="' + csp + '"><style>body{margin:0}</style>'
    if (!preview) return head + s.replace(/<meta\s+[^>]*http-equiv\s*=\s*["']?refresh[^>]*>/gi, '')
    const tpl = document.createElement('template')
    tpl.innerHTML = s
    tpl.content.querySelectorAll('script,meta,iframe,object,embed,link,base,noscript,template,foreignObject,animate,set').forEach(e => e.remove())
    for (const node of tpl.content.querySelectorAll('*')) {
      for (const attr of [...node.attributes]) if (/^on/i.test(attr.name)) node.removeAttribute(attr.name)
    }
    if (fallbackInfo) {
      const clone = tpl.content.cloneNode(true)
      clone.querySelectorAll('title,style').forEach(e => e.remove())
      const textLen = (clone.textContent || '').replace(/\s+/g, '').length
      const hasVisual = !!clone.querySelector('svg,img,canvas,table,hr')
      if (!textLen && !hasVisual) {
        return head + '<style>html,body{height:100%;overflow:hidden;margin:0;font-family:"PingFang SC","Microsoft YaHei",sans-serif;background:linear-gradient(135deg,#ffffff 0%,#eef4f8 100%);color:#132433}.fb{height:100%;padding:48px 54px;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between}.band{width:84px;height:10px;border-radius:99px;background:' + esc(fallbackInfo.color || '#067b68') + '}.ttl{font-size:44px;font-weight:700;line-height:1.25;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}.sub{font-size:24px;color:#5c7082;margin-top:12px}.meta{display:flex;justify-content:space-between;font:600 22px/1 ui-monospace,monospace;color:#6c8092}</style><div class="fb"><div class="band"></div><div><div class="ttl">' + esc(fallbackInfo.title) + '</div><div class="sub">动态脚本渲染页 · 点开查看完整界面</div></div><div class="meta"><span>' + esc(fallbackInfo.cat) + '</span><span>V' + fallbackInfo.n + '</span></div></div>'
      }
    }
    return head + '<style>html{overflow:hidden}body{pointer-events:none}</style>' + tpl.innerHTML
  }

  const itemKey = a => scopeId + '/' + (a.local ? 'local/' : '') + a.base
  const meta = a => prefs[itemKey(a)] || (legacyScope ? prefs[legacyScope + '/' + (a.local ? 'local/' : '') + a.base] : null) || {}

  function aggregate(m) {
    const state = ctx.sessions.list.getSnapshot()
    const w = ctx.workspaces.list.getSnapshot()
    if (state.phase && state.phase !== 'ready') throw Error('会话摘要暂不可用')
    const ids = Object.keys(state.byId || {})
    const ignore = new Set(w.archivedSessionIds || [])
    const days={}
    const span = m.days || 7
    if(m.daily)for(let i=span-1;i>=0;i--){
      const date=new Date()
      date.setDate(date.getDate()-i)
      const key=[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-')
      days[key]=Object.fromEntries(m.fields.map(k=>[k,0]))
    }
    const sums = Object.fromEntries(m.fields.map(k => [k, 0]))
    let count = 0, reported = 0
    for (const id of ids) {
      if (ignore.has(id)) continue
      count++
      const projections = state.byId[id]?.projectionValues
      if (!projections || !Object.hasOwn(projections, m.projection)) continue
      const row = projections[m.projection]
      if(m.daily){
        if(!row?.days)continue
        for(const key of Object.keys(days)){
          const values=row.days[key]
          if(!values)continue
          let dayActive=false
          for(const k of m.fields)if(Number.isFinite(values[k])){
            days[key][k]+=values[k];sums[k]+=values[k]
            if(k!=='skipped'&&values[k]>0)dayActive=true
          }
          if(dayActive&&m.fields.includes('sessions')&&!Number.isFinite(values.sessions)){
            days[key].sessions+=1;sums.sessions+=1
          }
        }
        reported++;continue
      }
      if (!row || !m.fields.every(k => Object.hasOwn(row, k) && Number.isFinite(row[k]))) continue
      for (const k of m.fields) sums[k] += row[k]
      reported++
    }
    return { count, reported, ...(m.daily?{days}:{}), sums: reported ? sums : null }
  }

  function closePopovers() {
    $('#live-popover').hidden = true
    $('#more-menu').hidden = true
    const recPop = $('#recent-pop')
    if (recPop) recPop.hidden = true
    const catPop = $('#cat-more-pop')
    if (catPop) {
      catPop.hidden = true
      $('#cat-more-btn')?.setAttribute('aria-expanded', 'false')
    }
  }

  // Exact page content + source identity; a modified HTML version or a different
  // global store must be explicitly trusted again. Do not persist HTML/data.
  async function trustKey(a, m) {
    if (!storeDir || !crypto.subtle) return null
    try {
      const content = JSON.stringify([a.name, a.base, storeDir, m.source, m.projection, m.daily, m.fields, a.html])
      const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(content))
      return storage + 'trust-v1:' + [...new Uint8Array(hash)].map(x => x.toString(16).padStart(2,'0')).join('')
    } catch { return null }
  }

  function showSourceNotice(m, state, resume) {
    $('#auth-banner').hidden = false
    $('#live-capsule-wrap').hidden = true
    $('#error-banner').hidden = true
    const paused = state === 'paused'
    $('#auth-msg').textContent = m.invalid ? m.label : paused
      ? '已暂停自动更新。恢复后继续读取原数据源。'
      : m.label + '。活页脚本可能通过跳转传出收到的数据；仅信任你确认的版本。'
    $('#connect').hidden = !!m.invalid
    $('#connect').textContent = paused ? '恢复更新' : '信任此版本并更新'
    $('#connect').onclick = m.invalid ? null : resume
    $('#revoke-trust').hidden = !paused || !!version?.example
  }

  function pauseUpdates() {
    const m = spec(version)
    if (!m || m.invalid) return
    livePaused = true
    stopLive()
    closePopovers()
    // Keep the last rendered snapshot in place while paused.
    showSourceNotice(m, 'paused', () => { livePaused = false; prepare() })
    notify('已暂停自动更新')
  }

  function revokeTrust() {
    if (!version || version.example) return
    let saved = true
    if (activeTrustKey) {
      revokedKeys.add(activeTrustKey)
      try { localStorage.removeItem(activeTrustKey) }
      catch { saved = false }
    }
    activeTrustKey = null
    sessionGrant = null
    livePaused = false
    prepare()
    notify(saved ? '已撤销此版本的实时数据授权' : '本次已停止更新，但无法保存撤销；请检查浏览器存储')
  }

  function clearShareCapture(){
    if(captureListener)window.removeEventListener('message',captureListener)
    captureListener=null
    if(guideChatListener)window.removeEventListener('message',guideChatListener)
    guideChatListener=null
    capturePort?.close()
    capturePort=null
    if(capturePending){const p=capturePending;capturePending=null;clearTimeout(p.timer);p.reject(Error('页面已切换，请重新分享'))}
  }
  function setViewerFrame(html){
    clearShareCapture()
    const frame=$('#page'), nonce=crypto.randomUUID()
    captureListener=e=>{
      if(e.source!==frame.contentWindow||e.data?.kind!=='share-view-ready'||e.data?.nonce!==nonce||!e.ports[0])return
      window.removeEventListener('message',captureListener)
      captureListener=null;capturePort=e.ports[0]
      capturePort.onmessage=ev=>{
        const pending=capturePending
        if(!pending||ev.data?.id!==pending.id)return
        capturePending=null;clearTimeout(pending.timer)
        if(ev.data.error)pending.reject(Error(String(ev.data.error).slice(0,180)))
        else if(ev.data.view?.root)pending.resolve(ev.data.view)
        else pending.reject(Error('当前视图不可用'))
      }
    }
    window.addEventListener('message',captureListener,{signal})
    let hostBridge = ''
    if (version?.example) {
      const darkNow = el.hasAttribute('data-night')
      hostBridge += '<script>(()=>{const apply=d=>{document.documentElement.dataset.theme=d?"dark":"light";const h=document.getElementById("help");if(h)h.dataset.theme=d?"dark":"light"};apply(' + JSON.stringify(darkNow) + ');window.addEventListener("message",e=>{if(e.source===parent&&e.data&&e.data.kind==="livepage-theme")apply(!!e.data.dark)})})()<\/script>'
      if (version.base === GUIDE_BASE && version.html === guideHTML) {
        const chatNonce = crypto.randomUUID()
        guideChatListener = e => {
          if (e.source !== frame.contentWindow || e.data?.kind !== 'livepage-create-chat' || e.data?.nonce !== chatNonce) return
          const text = typeof e.data.prompt === 'string' ? e.data.prompt.slice(0, 12000) : ''
          if (text.trim()) void startWithPrompt(text)
        }
        window.addEventListener('message', guideChatListener, { signal })
        hostBridge += '<script>(()=>{window.LivePageHost=Object.freeze({createChat(prompt){parent.postMessage({kind:"livepage-create-chat",nonce:' + JSON.stringify(chatNonce) + ',prompt:String(prompt||"")},"*")}})})()<\/script>'
      }
    }
    const bridge='<script>'+shareCaptureScript+';shareViewCapture('+JSON.stringify(nonce)+','+JSON.stringify(shareViewSchema)+','+JSON.stringify(fileLimits)+');<\/script>'
    frame.srcdoc=sandbox(bridge+hostBridge+html,false)
  }
  async function captureView(a){
    const end=Date.now()+2500
    while(!capturePort&&Date.now()<end&&version===a&&!signal.aborted)await new Promise(r=>setTimeout(r,35))
    if(!capturePort||version!==a||signal.aborted)throw Error('当前页面尚未准备好，请稍后重试')
    if(capturePending)throw Error('正在捕获页面')
    return new Promise((resolve,reject)=>{
      const id=crypto.randomUUID()
      const timer=setTimeout(()=>{if(capturePending?.id===id){capturePending=null;reject(Error('当前页面捕获超时，请重试'))}},8000)
      capturePending={id,timer,resolve,reject}
      capturePort.postMessage({kind:'capture',id})
    })
  }

  function prepare() {
    const seq = ++prepareEpoch
    clearShareCapture()
    stopLive()
    liveConnected = false
    manualRefreshLive = null
    activeTrustKey = null
    closePopovers()
    const frame = $('#page'), a = version, m = spec(a)
    const current = () => seq === prepareEpoch && !signal.aborted && version === a
    $('#live-capsule-wrap').hidden = true
    $('#error-banner').hidden = true
    $('#auth-banner').hidden = true
    $('#connect').onclick = null
    $('#pop-revoke').hidden = !m || !!a.example
    if (!m || m.invalid) {
      setViewerFrame(a.html)
      if (m?.invalid) showSourceNotice(m, 'invalid')
      return
    }

    function startLive() {
      if (!current()) return
      const ac = new AbortController(), sig = ac.signal
      const nonce = crypto.randomUUID()
      let port, unsub, loop, delay, queue = false, running = false, previous = null, trigger = '连接中', lastTime = ''

      const requested=new Map()
      let hydrating=false
      async function loadMissing(){
        if(hydrating||sig.aborted||typeof ctx.sessions.refreshProjections!=='function')return
        hydrating=true
        try{
          const archived=new Set(ctx.workspaces.list.getSnapshot().archivedSessionIds||[])
          const entries=ctx.sessions.list.getSnapshot().byId
          const pending=Object.keys(entries).filter(id=>!archived.has(id)&&!entries[id]?.projectionValues?.[m.projection]&&Date.now()-(requested.get(id)||0)>60000)
          for(let i=0;!sig.aborted&&i<pending.length;i+=2){
            await Promise.allSettled(pending.slice(i,i+2).map(async id=>{
              requested.set(id,Date.now())
              await ctx.sessions.refreshProjections(id)
            }))
          }
          if(pending.length&&!sig.aborted)refresh()
        }finally{hydrating=false}
      }

      function updateUI(ok, msg) {
        if (sig.aborted) return
        $('#auth-banner').hidden = true
        $('#live-capsule-wrap').hidden = false
        $('#live-capsule').classList.toggle('err', !ok)
        $('#live-capsule-text').textContent = ok ? (lastTime ? `已订阅 · ${lastTime}` : '已订阅') : '数据异常'
        $('#pop-source').textContent = m.sourceText
        $('#pop-mode').textContent = trigger
        $('#pop-time').textContent = lastTime || '等待首次数据'
        $('#pop-json-helper').hidden = m.source !== 'json'
        $('#error-banner').hidden = ok
        if (!ok) $('#error-msg').textContent = msg
      }

      function send(data) {
        if (sig.aborted || !port) return
        const payload = JSON.stringify(data)
        if (previous !== payload) {
          previous = payload
          lastTime = new Date().toLocaleTimeString('zh-CN', { hour12: false })
          port.postMessage({ data, at: Date.now() })
        }
        updateUI(true)
      }

      function fail(reason = '') {
        const msg = `${reason || '数据暂不可用'}，${lastTime ? `已保留 ${lastTime} 的有效数据` : '等待首次数据'}，正自动重试。`
        updateUI(false, msg)
      }

      async function readData() {
        if (sig.aborted) return
        if (running) { queue = true; return }
        running = true
        try {
          if (m.source === 'sessions') { send(aggregate(m)); void loadMissing(); return }
          const result = await apiGet('/livepage-api/data?base=' + encodeURIComponent(a.base), sig)
          send(result.value)
        } catch (err) {
          if (!sig.aborted) fail(err.message)
        } finally {
          running = false
          if (queue && !sig.aborted) { queue = false; void readData() }
        }
      }

      const refresh = () => {
        if (sig.aborted || document.hidden) return
        clearTimeout(delay)
        delay = setTimeout(readData, 100)
      }
      manualRefreshLive = () => { void readData() }

      const ready = e => {
        if (sig.aborted || e.source !== frame.contentWindow || e.data !== nonce || !e.ports[0] || port) return
        port = e.ports[0]
        liveConnected = true
        trigger = m.source === 'json' ? '定时读取' : '会话订阅'
        if (m.source === 'sessions') {
          const off1 = ctx.sessions.list.subscribe(refresh)
          const off2 = ctx.workspaces.list.subscribe(refresh)
          unsub = () => { off1(); off2() }
        }
        document.addEventListener('visibilitychange', refresh, { signal: sig })
        loop = setInterval(refresh, m.source === 'json' ? 2500 : 5000)
        void readData()
      }

      stopLive = () => {
        ac.abort()
        clearTimeout(delay)
        clearInterval(loop)
        unsub?.()
        port?.close()
        liveConnected = false
        manualRefreshLive = null
        stopLive = () => {}
      }

      window.addEventListener('message', ready, { signal: sig })
      updateUI(true)
      $('#live-capsule-text').textContent = '连接中…'
      const bridge = '<script>(()=>{const ch=new MessageChannel(),callbacks=new Set();let last;window.LivePage=Object.freeze({subscribe(fn){callbacks.add(fn);if(last)fn(last.data,last.at);return ()=>callbacks.delete(fn)}});ch.port1.onmessage=e=>{last=e.data;for(const f of callbacks)try{f(last.data,last.at)}catch(err){console.error(err)}};parent.postMessage("' + nonce + '","*",[ch.port2])})()<\/script>'
      setViewerFrame(bridge + a.html)
    }

    const launch = () => {
      if (!current()) return
      if (livePaused) {
        setViewerFrame(a.html)
        showSourceNotice(m, 'paused', () => { livePaused = false; prepare() })
      } else startLive()
    }
    // The built-in sample is always rebuilt from plugin-owned sampleHTML.
    if (a.example && a.html === sampleHTML) {
      launch()
      return
    }
    // No data bridge or page script runs while a persisted grant is being checked.
    clearShareCapture()
    frame.srcdoc = ''
    void trustKey(a, m).then(key => {
      if (!current()) return
      activeTrustKey = key
      if (sessionGrant === a || (key && !revokedKeys.has(key) && readStore(key, false) === true)) {
        launch()
        return
      }
      setViewerFrame(a.html)
      showSourceNotice(m, 'untrusted', () => {
        if (!current()) return
        sessionGrant = a
        if (key) { revokedKeys.delete(key); writeStore(key, true) }
        livePaused = false
        startLive()
      })
    })
  }

  const palette=['#4878e8','#16a085','#9b68dc','#e29737','#d35e8d','#3fa3bc','#91725e','#687991']
  const unc={id:'none',name:'未分类',color:palette[7],words:''}
  const catKey=id=>storage+'categories:'+id
  const sampleCategoryName='示例活页'
  const initial=()=>({groups:[{id:'examples',name:sampleCategoryName,words:'',color:palette[0]}],links:{},sampleCategoryId:'examples',sampleCategorySchema:1})
  let db,filter='',currentScope=scopeId
  local = loadLocal()
  {
    const saved = readStore(catKey(scopeId), null)
    const found = saved || (legacyScope ? readStore(catKey(legacyScope), null) : null)
    db = found && Array.isArray(found.groups) && found.links && typeof found.links === 'object'
      ? { ...found, groups: found.groups, links: found.links }
      : initial()
  }
  const dlg=$('#catbox')
  const idOf=a=>(a.local?'i:':'w:')+a.base
  const group=id=>db.groups.find(c=>c.id===id)||unc
  const record=a=>db.links[idOf(a)]
  const norm=s=>String(s||'').trim().normalize('NFKC').toLowerCase()
  const namedSampleCategory=()=>db.groups.find(c=>norm(c.name)===norm(sampleCategoryName))
  const sampleCategory=()=>db.groups.find(c=>c.id===db.sampleCategoryId)||namedSampleCategory()

  // Upgrade only the old automatic default, without overriding explicit assignments
  // or repurposing a default group that other pages or manual choices still use.
  if (db.sampleCategorySchema!==1) {
    const sampleKey=idOf(sampleItem())
    const oldLink=db.links[sampleKey]
    const legacy=db.groups.find(c=>c.id==='docs'&&c.name==='文档统计'&&c.words==='文档变更、文档统计、行数'&&c.color===palette[0])
    const unused=legacy&&!Object.entries(db.links).some(([key,x])=>x?.id===legacy.id&&(key!==sampleKey||x.manual))
    let target=namedSampleCategory()
    if (unused) {
      if (target) db.groups=db.groups.filter(c=>c!==legacy)
      else {
        Object.assign(legacy,{name:sampleCategoryName,words:''})
        target=legacy
      }
    }
    if (!target) {
      target={id:db.groups.some(c=>c.id==='examples')?crypto.randomUUID():'examples',name:sampleCategoryName,words:'',color:palette[0]}
      db.groups.push(target)
    }
    db.sampleCategoryId=target.id
    db.sampleCategorySchema=1
    if (!oldLink?.manual) db.links[sampleKey]={...oldLink,id:target.id,why:'内置示例默认分类',version:1,prompt:oldLink?.prompt||'',manual:false}
    persist()
  }
  const dot=c=>'<i class="cat-dot" style="--dot:'+c.color+'"></i>'
  const keyList=c=>c.words.split(/[，、,;；\n\s]+/).map(norm).filter(Boolean)
  function classify(a){
    if(a.example){
      const c=sampleCategory()
      return c?{id:c.id,why:'内置示例默认分类'}:{id:'none',why:'默认示例分类已移除'}
    }
    const pick=db.groups.find(c=>norm(c.name)===norm(a.category))
    if(pick)return {id:pick.id,why:'DSH 推荐「'+pick.name+'」'}
    const subject=norm(a.title+' '+(a.base||'')+' '+(a.prompt||''))
    const candidates=db.groups.map(c=>{
      const found=keyList(c).filter(k=>subject.includes(k))
      const named=subject.includes(norm(c.name))
      const exact=norm(c.name)===norm(a.type)
      return {id:c.id,score:named?1000+norm(c.name).length:found.length?(found.some(k=>norm(a.title).includes(k))?300:0)+Math.max(...found.map(k=>k.length))*10+found.length:exact?2:0,why:named?'名称匹配「'+c.name+'」':found.length?'命中关键词「'+found.join('、')+'」':'匹配页面类型「'+(a.type||'')+'」'}
    }).sort((a,b)=>b.score-a.score)
    const best=candidates[0]
    if(!best?.score||best.score===candidates[1]?.score)return {id:'none',why:best?.score?'多个分类同样匹配，等你选择':'没有匹配到已有分类'}
    return {id:best.id,why:best.why}
  }
  function decide(a){
    const old=record(a)
    if(old?.manual)return old
    const x=classify({...a,prompt:a.prompt||old?.prompt})
    db.links[idOf(a)]={...x,version:a.n,prompt:a.prompt||old?.prompt||'',manual:false}
    return record(a)
  }
  function persist(){return writeStore(catKey(currentScope),db)}
  const forItem=a=>group(record(a)?.id)
  const label=c=>dot(c)+'<span class="clip">'+esc(c.name)+'</span>'+icon('downCat',12)
  function updateLabel(){
    if(!page)return
    const c=forItem(page)
    $('#detail-cat').innerHTML=label(c)
    $('#detail-cat').style.setProperty('--dot',c.color)
  }
  function commit(){
    persist()
    if(filter&&group(filter).id!==filter)filter=''
    render();updateLabel()
  }
  function assign(a,id,manual=true){
    const prev=record(a)
    db.links[idOf(a)]={...prev,id,manual}
    if(!manual)decide(a)
    commit()
  }
  let lastInlineCap = 4
  function catCap(){
    const w = $('.lib-top')?.clientWidth || 0
    return !w || w >= 960 ? 4 : w >= 720 ? 3 : 2
  }
  function catRow(all){
    const pool=all.filter(a=>(!liveOnly||spec(a))&&(!favOnly||meta(a).star))
    const hasUnc=all.some(a=>forItem(a).id===unc.id)||filter===unc.id
    const cats=hasUnc?[...db.groups,unc]:[...db.groups]
    lastInlineCap=catCap()
    const inlineCats=cats.slice(0,lastInlineCap)
    const moreCats=cats.slice(lastInlineCap)
    const bar=$('#categories')
    const pos=bar.scrollLeft
    bar.onwheel=e=>{if(bar.scrollWidth>bar.clientWidth&&Math.abs(e.deltaY)>Math.abs(e.deltaX)){bar.scrollLeft+=e.deltaY;e.preventDefault()}}
    bar.innerHTML=[{id:'',name:'全部'},...inlineCats].map(c=>{
      const cnt=c.id?pool.filter(a=>forItem(a).id===c.id).length:pool.length
      return '<button type="button" role="tab" data-cat="'+c.id+'" aria-selected="'+(filter===c.id)+'" class="'+(filter===c.id?'selected':'')+'">'+(c.id?dot(c):'')+esc(c.name)+'<small>'+cnt+'</small></button>'
    }).join('')
    bar.scrollLeft=pos
    bar.querySelectorAll('button').forEach(b=>b.onclick=()=>{filter=b.dataset.cat;closePopovers();render()})

    const moreWrap=$('#cat-more-wrap'),moreBtn=$('#cat-more-btn'),morePop=$('#cat-more-pop')
    moreWrap.hidden=!moreCats.length
    if(!moreCats.length){
      morePop.hidden=true
      moreBtn.setAttribute('aria-expanded','false')
      return
    }
    const activeMore=moreCats.find(c=>c.id===filter)
    moreBtn.classList.toggle('selected',!!activeMore)
    if(activeMore){
      const cnt=pool.filter(a=>forItem(a).id===activeMore.id).length
      moreBtn.innerHTML=dot(activeMore)+'<span class="clip">'+esc(activeMore.name)+'</span><small>'+cnt+'</small>'+icon('downCat',12)
    }else{
      moreBtn.innerHTML='<span>更多 +'+moreCats.length+'</span>'+icon('downCat',12)
    }
    morePop.innerHTML=moreCats.map(c=>{
      const cnt=pool.filter(a=>forItem(a).id===c.id).length
      return '<button type="button" class="cat-more-item'+(filter===c.id?' selected':'')+'" data-cat="'+c.id+'">'+dot(c)+'<span class="clip">'+esc(c.name)+'</span><small>'+cnt+'</small></button>'
    }).join('')
    morePop.querySelectorAll('button').forEach(b=>b.onclick=()=>{filter=b.dataset.cat;closePopovers();render()})
  }
  function box(title,desc,html,wide=false){
    dlg.setAttribute('aria-label',title)
    dlg.classList.toggle('wide',wide)
    dlg.innerHTML='<div class="head flex"><h2 class="grow">'+esc(title)+'</h2>'+bt('quit','close','','','关闭')+'</div><p>'+esc(desc)+'</p>'+html
    on('#quit',()=>dlg.close())
    if(!dlg.open)dlg.showModal()
    dlg.scrollTop=0
  }
  const shareKey=a=>(a.example?'example:':a.local?'local:':'file:')+a.base
  const shareFor=a=>a&&shares.find(x=>x.key===shareKey(a))
  function updateShareButtons(){
    $('#share-manage').hidden=!shares.length
    $('#share-manage span').textContent='正在分享 '+shares.length
    $('#share span').textContent=shareFor(version)?'分享中':'分享'
  }
  async function refreshShares(strict=false){
    const seq=++sharesEpoch
    try{
      const result=await apiGet('/livepage-api/shares')
      if(!Array.isArray(result.shares)||!Array.isArray(result.networks))throw Error('分享状态不可用')
      if(seq===sharesEpoch&&!signal.aborted){shares=result.shares;shareNetworks=result.networks;updateShareButtons()}
      return result
    }catch(e){if(strict)throw e}
  }
  async function sharePost(action, payload){
    const r=await fetch(apiUrl('/livepage-api/share/'+action),{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'content-type':'application/json'},body:JSON.stringify(payload),signal})
    let out=null
    try{out=await r.json()}catch{}
    if(!r.ok||!out?.ok)throw Error(out?.message||(r.status===404?'分享功能需要加载新版 DSH 宿主':'分享操作失败 ('+r.status+')'))
    return out
  }
  async function trashPost(action,payload){
    const r=await fetch(apiUrl('/livepage-api/trash/'+action),{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'content-type':'application/json'},body:JSON.stringify(payload),signal})
    let out=null
    try{out=await r.json()}catch{}
    if(!r.ok||!out?.ok)throw Error(out?.message||(r.status===404?'回收站接口未就绪，请加载新版 DSH':'回收站操作失败，请刷新核对'))
    return out
  }
  let trashUiEpoch=0
  const trashVersionList=files=>'<div class="cat-choice-list trash-confirm-files">'+files.map(name=>'<div class="line">'+esc(name)+'</div>').join('')+'</div>'
  async function confirmRecycle(a){
    const seq=++trashUiEpoch,current=()=>!signal.aborted&&dlg.open&&seq===trashUiEpoch
    box('移至回收站',a.title,'<div id="trash-inspecting"><p>正在核对所有版本…</p><div class="skel-bar" style="width:78%"></div><div class="skel-bar" style="width:52%"></div></div>')
    try{
      const result=await apiGet('/livepage-api/trash/inspect?base='+encodeURIComponent(a.base))
      if(!current()||!$('#trash-inspecting')||page!==a)return
      if(result.base!==a.base||!Array.isArray(result.files)||!result.files.length||!result.files.every(f=>pattern.test(f)&&f.match(pattern)[1]===a.base)||!/^([a-f0-9]{24})$/.test(result.revision))throw Error('无法核对活页版本')
      box('移至回收站','将「'+a.title+'」的全部 '+result.files.length+' 个版本移至回收站，可以恢复。',trashVersionList(result.files)+'<p class="share-note">正在分享的活页需要先停止分享。</p><p id="trash-error" role="alert" class="field-error" hidden></p><div class="bar"><button id="trash-cancel" class="btn-outline">取消</button><button id="trash-confirm" class="btn-primary">移至回收站</button></div>')
      on('#trash-cancel',()=>dlg.close())
      on('#trash-confirm',async()=>{
        if(!current()||page!==a)return
        const button=$('#trash-confirm');button.disabled=true;button.textContent='正在移入…'
        try{
          const moved=await trashPost('recycle',{base:a.base,revision:result.revision})
          if(signal.aborted)return
          if(!Array.isArray(moved.recycled)||moved.recycled.length!==result.files.length||!moved.restoreId)throw Error('无法确认回收结果，请刷新核对')
          scanEpoch++;lastKey='';catalog=catalog.filter(item=>item.base!==a.base)
          if(current()&&$('#trash-confirm'))dlg.close()
          if(page&&!page.local&&page.base===a.base)closeViewer(false);else if(!page)render()
          void scan(true)
          notify('已移至回收站，可随时恢复','查看回收站',()=>void showTrash())
        }catch(e){if(!signal.aborted){if(current()&&$('#trash-confirm')){button.disabled=false;button.textContent='移至回收站';const error=$('#trash-error');error.textContent=e.message;error.hidden=false;error.scrollIntoView({block:'nearest'})}else notify(e.message)}}
      })
    }catch(e){if(current()&&$('#trash-inspecting'))box('移至回收站',a.title,'<p class="danger">'+esc(e.message)+'</p>')}
  }
  const trashRecordLabel=record=>{const date=new Date(record.recycledAt);return (Number.isFinite(date.getTime())?date.toLocaleString('zh-CN',{hour12:false})+' · ':'')+'编号 '+record.id.slice(0,8)}
  async function confirmPurge(record,query){
    const seq=++trashUiEpoch,current=()=>!signal.aborted&&dlg.open&&seq===trashUiEpoch
    box('彻底删除','正在核对这条回收记录。','<p id="trash-purge-loading">正在读取版本…</p>')
    try{
      const data=await apiGet('/livepage-api/trash/purge-inspect?id='+encodeURIComponent(record.id))
      if(!current()||!$('#trash-purge-loading'))return
      if(data.id!==record.id||!Array.isArray(data.files)||!data.files.length||!data.files.every(f=>typeof f==='string'&&pattern.test(f)&&f.match(pattern)[1]===data.files[0].match(pattern)[1])||!(/^[a-f0-9]{24}$/.test(data.revision)))throw Error('无法核对回收记录')
      const title=data.files[0].match(pattern)[1]
      box('彻底删除','将永久删除回收站中「'+title+'」的全部 '+data.files.length+' 个版本。',
        '<p class="share-note">'+esc(trashRecordLabel(data))+'</p><p class="danger" role="note"><b>此操作不可恢复。</b> 请确认以下版本不再需要。全局目录中的同名活页和数据文件不会被删除。</p>'+trashVersionList(data.files)+'<p id="trash-purge-error" class="field-error" role="alert" hidden></p><div class="bar"><button id="trash-purge-cancel" class="btn-outline">取消</button><button id="trash-purge-confirm" class="btn-primary" style="background:var(--danger);border-color:var(--danger)">确认彻底删除</button></div>')
      on('#trash-purge-cancel',()=>void showTrash(query))
      on('#trash-purge-confirm',async()=>{
        if(!current())return
        const button=$('#trash-purge-confirm');button.disabled=true;button.textContent='正在删除…'
        const cancel=$('#trash-purge-cancel');cancel.disabled=true
        try{
          const result=await trashPost('purge',{id:record.id,revision:data.revision})
          if(signal.aborted)return
          if(result.id!==record.id||!Array.isArray(result.purged)||result.purged.length!==data.files.length)throw Error('无法确认删除结果，请刷新核对')
          if(current()&&$('#trash-purge-confirm'))void showTrash(query)
          notify('已彻底删除该回收记录')
        }catch(e){if(!signal.aborted){if(current()&&button.isConnected){const error=$('#trash-purge-error');error.textContent=e.message;error.hidden=false;error.scrollIntoView({block:'nearest'});cancel.disabled=false;button.textContent='重新核对';button.disabled=false;button.onclick=()=>void confirmPurge(record,query)}else notify(e.message)}}
      })
    }catch(e){
      if(current()&&$('#trash-purge-loading')){
        box('彻底删除','无法核对回收记录','<p class="danger">'+esc(e.message)+'</p><div class="bar"><button id="trash-purge-back" class="btn-outline">返回回收站</button></div>')
        on('#trash-purge-back',()=>void showTrash(query))
      }
    }
  }
  function trashRow(record, i) {
    const title = record.files[0].match(pattern)[1]
    const date = new Date(record.recycledAt)
    const stamp = Number.isFinite(+date)
      ? date.toLocaleString('zh-CN', { year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hour12:false })
      : '时间未记录'
    return `<article class="trash-row" data-trash-id="${esc(record.id)}">
      <div class="trash-doc">${icon('document', 22)}</div>
      <div>
        <div class="trash-name">${esc(title)}</div>
        <div class="trash-meta">
          <span>${esc(stamp)} 移入</span>
          <button class="trash-toggle" aria-expanded="false" aria-controls="trash-files-${i}">${record.files.length} 个版本 ${icon('downCat',13)}</button>
          <span class="trash-id">编号 ${esc(record.id.slice(0,8))}</span>
        </div>
      </div>
      <div class="trash-actions flex">
        <button id="trash-restore-${i}" class="trash-restore">${icon('history',15)}恢复</button>
        <button id="trash-purge-${i}" class="trash-remove">彻底删除</button>
      </div>
      <div class="trash-files" id="trash-files-${i}" hidden></div>
      <p id="trash-restore-error-${i}" class="field-error" role="alert" hidden></p>
    </article>`
  }
  function renderTrash(records, query) {
    const search = records.length ? `<div class="trash-tools">${icon('search')}
      <input id="trash-search" type="search" aria-label="搜索活页名称或编号" placeholder="搜索活页名称或编号" value="${esc(query)}">
    </div>` : ''
    const empty = `<div class="trash-empty">${icon('trash',36)}<b>回收站为空。</b><span>移入回收站的活页和历史版本会显示在这里。</span></div>`
    box('回收站', records.length ? '恢复活页时，将一并恢复所有历史版本。' : '',
      search + `<div id="trash-list">${records.length ? records.map(trashRow).join('') : empty}
        <div class="trash-empty" id="trash-missing" hidden>${icon('search',30)}<b>没有匹配的活页</b>
          <button class="btn-outline" id="trash-clear">清除搜索</button>
        </div>
      </div>`)
    if (!records.length) return
    const input = $('#trash-search')
    const rows = $$('#trash-list .trash-row')
    const count = document.createElement('span')
    count.className = 'trash-count'
    count.setAttribute('role','status')
    $('#catbox h2').append(count)
    function filter() {
      const term = input.value.trim().toLowerCase()
      let found = 0
      rows.forEach((row, i) => {
        const record = records[i]
        row.hidden = !record.files[0].match(pattern)[1].toLowerCase().includes(term) && !record.id.includes(term)
        if (!row.hidden) found++
      })
      count.textContent = term ? found + ' / ' + records.length : String(records.length)
      $('#trash-missing').hidden = !!found
      $('#trash-list').scrollTop = 0
    }
    input.oninput = filter
    on('#trash-clear', () => { input.value = ''; filter(); input.focus() })
    filter()
    rows.forEach((row, i) => {
      const toggle = row.querySelector('.trash-toggle')
      const files = row.querySelector('.trash-files')
      toggle.onclick = () => {
        if (!files.childElementCount) {
          files.innerHTML = [...records[i].files].reverse().map(name =>
            '<div><b>V' + name.match(pattern)[2] + '</b>' + esc(name) + '</div>').join('')
        }
        files.hidden = !files.hidden
        toggle.setAttribute('aria-expanded', String(!files.hidden))
      }
    })
  }
  async function showTrash(query=''){
    const seq=++trashUiEpoch,current=()=>!signal.aborted&&dlg.open&&seq===trashUiEpoch
    box('回收站','可恢复全部历史版本，也可彻底删除不再需要的记录。','<div id="trash-loading"><p>正在读取回收站…</p><div class="skel-bar" style="width:82%"></div><div class="skel-bar" style="width:56%"></div></div>')
    try{
      const result=await apiGet('/livepage-api/trash')
      if(!current()||!$('#trash-loading'))return
      if(!Array.isArray(result.records))throw Error('回收站记录无效')
      const records=result.records.filter(x=>typeof x.id==='string'&&/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(x.id)&&Array.isArray(x.files)&&x.files.length&&x.files.every(f=>typeof f==='string'&&pattern.test(f)))
      records.sort((a,b)=>(Date.parse(b.recycledAt)||0)-(Date.parse(a.recycledAt)||0))
      renderTrash(records,query)
      records.forEach((x,i)=>on('#trash-purge-'+i,()=>void confirmPurge(x,$('#trash-search').value)))
      records.forEach((x,i)=>on('#trash-restore-'+i,async()=>{
        const button=$('#trash-restore-'+i);button.disabled=true
        try{
          const restored=await trashPost('restore',{id:x.id})
          if(signal.aborted)return
          if(!Array.isArray(restored.restored)||!restored.restored.length)throw Error('无法确认恢复结果，请刷新核对')
          scanEpoch++;lastKey='';void scan(true);notify('已恢复活页及历史版本')
          if(current()&&$('#trash-list'))void showTrash($('#trash-search').value)
        }catch(e){if(!signal.aborted){if(current()&&button.isConnected){button.disabled=false;const error=$('#trash-restore-error-'+i);error.textContent=e.message;error.hidden=false;error.scrollIntoView({block:'nearest'})}else notify(e.message)}}
      }))
    }catch(e){if(current()&&$('#trash-loading'))box('回收站','读取失败','<p class="danger">'+esc(e.message)+'</p>')}
  }
  on('#trash',()=>void showTrash())
  function copyShare(input){
    const text=input.value
    if(navigator.clipboard)navigator.clipboard.writeText(text).then(()=>notify('已复制分享链接'),()=>{input.focus();input.select();notify('请复制选中的分享链接')})
    else{input.focus();input.select();notify('请复制选中的分享链接')}
  }
  async function stopShare(item,button,after){
    button.disabled=true
    try{
      await sharePost('stop',{id:item.id})
      shares=shares.filter(x=>x.id!==item.id);updateShareButtons()
      notify('已停止分享，链接已失效')
      after()
    }catch(e){
      button.disabled=false
      notify(e.message)
      void refreshShares()
    }
  }
  function showShareDetails(item,a) {
    const seq=shareUiEpoch
    box('局域网分享','正在分享 · '+item.title,
      '<p id="share-current" class="share-note">当前视图已分享'+(item.passwordProtected?' · 需要访问密码':' · 无需密码')+'。停止前请勿转发给无关人员。</p>'+
      '<input id="share-url" class="share-link" readonly aria-label="分享链接" value="'+esc(item.url)+'">'+
      '<div class="bar"><button id="share-copy" class="btn-outline">复制链接</button><button id="share-stop" class="btn-primary">停止分享</button></div>')
    on('#share-copy',()=>copyShare($('#share-url')))
    on('#share-stop',()=>void stopShare(item,$('#share-stop'),()=>{if(seq===shareUiEpoch&&dlg.open&&$('#share-current')&&version===a)void showShareDialog(a)}))
  }
  async function showShareDialog(a){
    if(!a||signal.aborted)return
    closePopovers()
    if(sourceOpen){
      setSourceView(false)
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
      if(!a||version!==a||signal.aborted)return
    }
    const seq=++shareUiEpoch, current=()=>seq===shareUiEpoch&&!signal.aborted&&dlg.open&&version===a
    box('局域网分享',a.title,'<div id="share-loading"><p>正在读取本机分享服务…</p><div class="skel-bar" style="width:74%"></div><div class="skel-bar" style="width:48%"></div></div>')
    let state
    try{state=await refreshShares(true)}catch(e){
      if(current()&&$('#share-loading'))box('局域网分享',a.title,'<p class="danger">无法连接分享服务：'+esc(e.message)+'</p>')
      return
    }
    if(!current()||!$('#share-loading'))return
    const existing=state.shares.find(x=>x.key===shareKey(a))
    if(existing){showShareDetails(existing,a);return}
    const available=state.networks.length>0
    box('局域网分享',a.title,
      '<p class="share-note">分享当前显示的页面内容和状态。自动选择本机局域网地址；链接在停止分享前有效。局域网 HTTP 不适合敏感资料。</p>'+
      '<label for="share-password">访问密码（可选）</label><input id="share-password" type="password" maxlength="128" placeholder="留空则无需密码" autocomplete="new-password" aria-describedby="share-password-error"><p id="share-password-error" class="field-error" role="alert" hidden></p>'+
      (!available?'<p class="danger">未发现可用的局域网地址。</p>':'')+
      '<div class="bar"><button id="share-start" class="btn-primary" '+(!available?'disabled':'')+'>生成分享链接</button></div>')
    const passwordInput=$('#share-password'),passwordError=$('#share-password-error')
    const clearPasswordError=()=>{passwordError.hidden=true;passwordError.textContent='';passwordInput.removeAttribute('aria-invalid')}
    const showPasswordError=(message,invalid=false)=>{passwordError.textContent=message;passwordError.hidden=false;if(invalid){passwordInput.setAttribute('aria-invalid','true');passwordInput.focus({preventScroll:true})}passwordError.scrollIntoView({block:'nearest'})}
    passwordInput.oninput=clearPasswordError
    on('#share-start',async()=>{
      if(!current())return
      const button=$('#share-start'),input=passwordInput,password=input.value
      clearPasswordError()
      if(password&&password.length<4){showPasswordError('访问密码至少 4 个字符',true);return}
      if(new TextEncoder().encode(password).length>128){showPasswordError('访问密码最多 128 字节',true);return}
      button.disabled=true;button.textContent='正在分享…'
      try{
        const view=await captureView(a)
        if(!current())return
        input.value=''
        const response=await sharePost('start',{key:shareKey(a),name:a.name,title:a.title,view,password})
        const item=response.share
        shares=[...shares.filter(x=>x.key!==item.key),item];updateShareButtons()
        if(current()&&$('#share-start'))showShareDetails(item,a)
        else notify('局域网分享已启动，可在分享管理中停止')
      }catch(e){if(current()&&$('#share-start')===button){button.disabled=false;button.textContent='生成分享链接';showPasswordError(e.message)}void refreshShares()}
    })
  }
  async function showShareManager(){
    const seq=++shareUiEpoch
    box('局域网分享管理','查看并停止正在运行的本机分享服务。','<div id="share-loading"><p>正在读取本机分享服务…</p><div class="skel-bar" style="width:74%"></div><div class="skel-bar" style="width:48%"></div></div>')
    try{
      const state=await refreshShares(true)
      if(signal.aborted||seq!==shareUiEpoch||!dlg.open||!$('#share-loading'))return
      box('局域网分享管理','停止后链接立即失效。已保存的内容无法收回。',
        state.shares.map((x,i)=>'<div class="share-entry"><b>'+esc(x.title)+'</b><p class="share-note">'+esc(x.name)+(x.passwordProtected?' · 需要密码':'')+'</p><input readonly class="share-link" id="share-link-'+i+'" value="'+esc(x.url)+'"><div class="bar"><button id="share-cp-'+i+'" class="btn-outline">复制链接</button><button id="share-off-'+i+'" class="btn-outline">停止分享</button></div></div>').join('')||'<p>当前没有正在分享的活页。</p>')
      state.shares.forEach((x,i)=>{on('#share-cp-'+i,()=>copyShare($('#share-link-'+i)));on('#share-off-'+i,()=>void stopShare(x,$('#share-off-'+i),()=>{if(dlg.open&&seq===shareUiEpoch)void showShareManager()}))})
    }catch(e){if(dlg.open&&seq===shareUiEpoch&&$('#share-loading'))box('局域网分享管理','分享状态不可用','<p class="danger">'+esc(e.message)+'</p>')}
  }
  on('#share',()=>void showShareDialog(version))
  on('#share-manage',()=>void showShareManager())

  const count=c=>[...catalog,...local].filter(a=>forItem(a).id===c.id).length
  function manager(){
    box('管理分类','全局活页库 · DSH 生成时参考分类名称和关键词。手动选择的分类会保留。',db.groups.map((c,i)=>
      '<div class="line flex">'+dot(c)+'<div class="grow clip"><b>'+esc(c.name)+'</b> <span style="color:var(--muted)">'+count(c)+'</span><small class="clip">'+esc(c.words||'按分类名称匹配')+'</small></div>'+
      '<button class="arrow" aria-label="上移" data-up="'+i+'" '+(!i?'disabled':'')+'>↑</button><button class="arrow" aria-label="下移" data-down="'+i+'" '+(i===db.groups.length-1?'disabled':'')+'>↓</button>'+bt('change'+i,'edit','','','编辑 '+c.name)+bt('drop'+i,'trash','','danger','删除或合并 '+c.name)+'</div>').join('')+
      '<div class="line flex">'+dot(unc)+'<div class="grow">未分类 · '+count(unc)+'<small>没有明确匹配时放在这里</small></div></div><div class="bar"><button id="redo" class="btn-outline">重新自动归类</button><span class="grow"></span>'+bt('newCat','add','新建分类','btn-primary')+'</div>',true)
    db.groups.forEach((c,i)=>{
      on('#change'+i,()=>editCat(c,manager))
      on('#drop'+i,()=>removeCat(c))
    })
    dlg.querySelectorAll('.arrow').forEach(b=>b.onclick=()=>{
      const i=Number(b.dataset.up??b.dataset.down),j=i+(b.hasAttribute('data-up')?-1:1)
      db.groups.splice(j,0,db.groups.splice(i,1)[0]);commit();manager()
    })
    const missingSamples = defaultSamples().filter(d => !local.some(a => a.example && a.base === d.base))
    if(missingSamples.length){
      const btn=document.createElement('button')
      btn.textContent='恢复示例'
      $('#catbox .bar').prepend(btn)
      btn.onclick=()=>{
        const toAdd = defaultSamples().filter(d => !local.some(a => a.example && a.base === d.base))
        if (toAdd.length) local.unshift(...toAdd)
        writeHiddenExamples([])
        writeLocal(local);commit();manager()
      }
    }
    on('#newCat',()=>editCat(null,manager))
    on('#redo',()=>{
      let n=0;for(const a of [...catalog,...local]){const old=forItem(a).id;if(!record(a)?.manual&&decide(a).id!==old)n++}
      commit();dlg.close();notify('已调整 '+n+' 张活页，手动分类保持不变')
    })
  }
  function editCat(c,back,target){
    let color=c?.color||palette[db.groups.length%palette.length]
    box(c?'编辑分类':'新建分类',target?'保存后会将「'+target.title+'」移入这个分类。':'分类在所有项目的全局活页间通用生效。已有作品可在管理分类中重新归类。',
      '<form id="editCat"><label for="catName">分类名称</label><input id="catName" required maxlength="18" placeholder="例如：版本发布" value="'+esc(c?.name||'')+'"><label for="words">自动归类关键词（可选）</label><input id="words" maxlength="150" placeholder="发版、发布、上线、回滚" value="'+esc(c?.words||'')+'"><p>多个词用逗号分隔。生成活页时会优先匹配分类名称。</p><label>分类颜色</label><div class="swatches">'+palette.map((x,i)=>'<button type="button" aria-label="颜色 '+(i+1)+'" style="--dot:'+x+'"></button>').join('')+'</div><p id="warn" class="danger" role="alert"></p><div class="bar"><button type="button" id="cancelCat">取消</button><button class="btn-primary" type="submit">'+(c?'保存修改':target?'新建并移入':'创建分类')+'</button></div></form>')
    function pick(x){color=x;$$('.swatches button').forEach((b,i)=>{b.classList.toggle('pick',palette[i]===x);b.innerHTML=palette[i]===x?icon('check',15):''})}
    $$('.swatches button').forEach((b,i)=>b.onclick=()=>pick(palette[i]));pick(color)
    on('#cancelCat',back);$('#catName').focus()
    $('#editCat').onsubmit=e=>{
      e.preventDefault()
      const name=$('#catName').value.trim(),words=$('#words').value.trim()
      if(!name||[...db.groups,unc,{name:'全部'},{name:'全部分类'}].some(x=>x!==c&&norm(x.name)===norm(name)))return $('#warn').textContent='请填写不重复的分类名称。'
      const obj=c||{id:crypto.randomUUID()}
      Object.assign(obj,{name,words,color})
      if(!c)db.groups.push(obj)
      if(target){assign(target,obj.id);dlg.close();notify('已移入「'+name+'」');return}
      commit();back();if(!dlg.open){$('#categories').scrollLeft=$('#categories').scrollWidth;notify('已创建「'+name+'」')}
    }
  }
  function removeCat(c){
    box('移除「'+c.name+'」','当前有 '+count(c)+' 张活页。请选择它们的新位置，活页和历史版本都会保留。',
      '<label for="dest">移入分类</label><select id="dest">'+[unc,...db.groups.filter(x=>x!==c)].map(x=>'<option value="'+x.id+'">'+esc(x.name)+'</option>').join('')+'</select><div class="bar"><button id="abortMove">取消</button><button id="doneMove" class="btn-primary">删除分类</button></div>')
    on('#abortMove',manager)
    $('#dest').onchange=()=>$('#doneMove').textContent=$('#dest').value==='none'?'删除分类':'合并分类'
    on('#doneMove',()=>{
      const id=$('#dest').value
      for(const x of Object.values(db.links))if(x.id===c.id){x.id=id;x.why='原分类已移除';if(id!=='none')x.manual=true}
      db.groups=db.groups.filter(x=>x!==c);if(filter===c.id)filter=id
      commit();manager()
    })
  }
  function choose(a){
    const x=record(a),c=forItem(a),guess=classify({...a,prompt:x?.prompt})
    box('调整分类',a.title,'<div class="suggestion">'+(x.manual?'手动指定 · 改版时保留此分类':'自动归类 · '+esc(x.id===guess.id?guess.why:'分类规则已变化，可重新自动归类'))+'</div><div class="cat-choice-list">'+[...db.groups,unc].map(t=>'<button data-pick="'+t.id+'" class="choice '+(c.id===t.id?'chosen-cat':'')+'">'+dot(t)+'<span class="grow clip">'+esc(t.name)+'</span>'+(c.id===t.id?icon('check'):'')+'</button>').join('')+'</div><div class="sep"></div>'+bt('createHere','add','新建分类')+'<button id="autoHere" style="float:right;color:var(--blue)">恢复自动归类</button>')
    const finish=(id,manual)=>{
      const before=record(a),scope=currentScope
      assign(a,id,manual);dlg.close()
      notify((manual?'已手动移入':'已自动归入')+'「'+forItem(a).name+'」','撤销',()=>{if(scope===currentScope){db.links[idOf(a)]=before;commit()}})
    }
    $$('#catbox [data-pick]').forEach(b=>b.onclick=()=>finish(b.dataset.pick,true))
    on('#createHere',()=>editCat(null,()=>choose(a),a))
    on('#autoHere',()=>finish(null,false))
  }
  on('#detail-cat',()=>choose(page))
  on('#manage',manager)
  on('#plusCat',()=>editCat(null,()=>dlg.close()))
  function render() {
    const all = [...local, ...catalog]
    let dirty=false
    for(const a of all)if(!record(a)||(!record(a).manual&&record(a).version!==a.n)){decide(a);dirty=true}
    if(dirty)persist()
    catRow(all)
    const catPool = all.filter(x => !filter || forItem(x).id === filter)
    const liveItems = catPool.filter(x => !!spec(x))
    const favItems = catPool.filter(x => !!meta(x).star)
    $('#num-live').textContent = liveItems.length
    $('#num-fav').textContent = favItems.length
    $('#filter-live').classList.toggle('active', liveOnly)
    $('#filter-live').setAttribute('aria-pressed', String(liveOnly))
    $('#filter-fav').classList.toggle('active', favOnly)
    $('#filter-fav').setAttribute('aria-pressed', String(favOnly))

    const q = $('#query').value.trim().toLowerCase()
    const typeVal = filter
    $('#clear-q').hidden = !q
    $('#search-kbd').hidden = !!q

    rows = all.filter(x => {
      if (liveOnly && !spec(x)) return false
      if (favOnly && !meta(x).star) return false
      if (typeVal && forItem(x).id !== typeVal) return false
      if (q && !(x.title + ' ' + x.base + ' ' + forItem(x).name).toLowerCase().includes(q)) return false
      return true
    })

    const activeSort = sortMode
    rows.sort((a, b) => {
      if (activeSort === 'recent') return (meta(b).time || 0) - (meta(a).time || 0) || a.title.localeCompare(b.title, 'zh')
      if (activeSort === 'version') return b.n - a.n || a.title.localeCompare(b.title, 'zh')
      if (activeSort === 'name') return a.title.localeCompare(b.title, 'zh')
      return Number(!!meta(b).star) - Number(!!meta(a).star) || Number(!!spec(b)) - Number(!!spec(a)) || b.n - a.n || a.title.localeCompare(b.title, 'zh')
    })

    const filterDims = (q ? 1 : 0) + (typeVal ? 1 : 0) + (liveOnly ? 1 : 0) + (favOnly ? 1 : 0)
    const showFilterChip = !!q || filterDims >= 2
    $('#filter-chip').hidden = !showFilterChip
    if (showFilterChip) $('#filter-summary').textContent = `找到 ${rows.length} / ${all.length}`

    resizeObs.disconnect()
    const cards = $('#cards')
    cards.classList.toggle('rows', viewMode === 'list')
    const isDark = el.hasAttribute('data-night')

    if (!rows.length) {
      let msg = '全局目录还没有活页。', btnText = '新建活页', btnId = 'empty-create'
      if (all.length) {
        if (q || filterDims >= 2) { msg = '没有符合当前筛选条件的活页。'; btnText = '清除筛选'; btnId = 'empty-reset' }
        else if (favOnly) { msg = '还没有收藏的活页。'; btnText = '查看全部活页'; btnId = 'empty-reset' }
        else if (liveOnly) { msg = '还没有动态数据活页。'; btnText = '新建活页'; btnId = 'empty-create' }
        else if (typeVal) { msg = '当前分类还没有活页。'; btnText = '查看全部活页'; btnId = 'empty-reset' }
      }
      cards.innerHTML = `<div class="empty"><div class="empty-ico">${icon(filterDims ? 'search' : 'folder', 24)}</div><p>${msg}</p><button type="button" id="${btnId}" class="${btnId === 'empty-create' ? 'btn-primary' : 'btn-outline'}">${btnText}</button></div>`
      on('#empty-create', () => start())
      on('#empty-reset', resetFilters)
      return
    }

    cards.innerHTML = rows.map((a, i) => {
      const sp = spec(a)
      const starred = !!meta(a).star
      const verCount = a.versions?.length || 1
      const c=forItem(a)

      const isFresh = freshBases.has(a.base)

      return `<article tabindex="0" class="card${starred ? ' starred' : ''}" data-i="${i}">
        <div class="cover">
          <iframe tabindex="-1" loading="lazy" sandbox="" referrerpolicy="no-referrer" title="${esc(a.title)} 预览"></iframe>
          ${sp || isFresh ? `<div class="cover-badges">${sp ? `<span class="live-badge"><i></i>${esc(sp.shortLabel)}</span>` : ''}${isFresh ? '<span class="fresh-badge">刚更新</span>' : ''}</div>` : ''}
        </div>
        <div class="card-info">
          <div class="card-heading">
            <div class="card-title clip" title="${esc(a.title)}">${esc(a.title)}</div>
            ${creationLine(a)}
          </div>
          <div class="card-meta">
<button type="button" title="调整分类" class="type-tag adjust" style="--dot:${c.color}">${label(c)}</button>
            ${sp ? `<span class="row-live-pill">${esc(sp.shortLabel)}</span>` : ''}
            ${a.example&&norm(c.name)===norm(sampleCategoryName)?'':`<span class="source-tag">${a.example?'示例活页':a.local ? '本机导入' : '全局活页'}</span>`}
            <span class="ver-pill${verCount > 1 ? ' multi' : ''}" title="${verCount > 1 ? `共 ${verCount} 个版本，当前最新 V${a.n}` : `版本 V${a.n}`}">V${a.n}${verCount > 1 ? ` · ${verCount}版` : ''}</span>
          </div>
        </div>
        <div class="card-actions">
          ${!a.local ? `<button type="button" class="card-act act-edit" data-i="${i}" title="在 DSH 中修改" aria-label="在 DSH 中修改">${icon('edit', 14)}</button>` : ''}
          <button type="button" class="card-act act-star${starred ? ' star-on' : ''}" data-i="${i}" title="${starred ? '取消收藏' : '收藏'}" aria-label="${starred ? '取消收藏' : '收藏'}">${icon('star', 14)}</button>
        </div>
      </article>`
    }).join('')

    cards.querySelectorAll('article').forEach((card, i) => {
      const a = rows[i]
      const c = forItem(a)
      const cv = card.querySelector('.cover')
      const iframe = cv.querySelector('iframe')
      resizeObs.observe(cv)
      iframe.onload = () => iframe.classList.add('ready')
      iframe.srcdoc = sandbox(a.example ? exampleCover(a) : a.html, true, a.example ? null : { title: a.title, cat: c.name, color: c.color, n: a.n })

      card.querySelector('.adjust').onclick=e=>{e.stopPropagation();choose(a)}
      card.onclick = () => openPage(a)
      card.onkeydown = e => { if (e.target === card && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openPage(a) } }

      card.querySelector('.act-star').onclick = e => {
        e.stopPropagation()
        prefs[itemKey(a)] = { ...meta(a), star: !meta(a).star }
        writeStore(storage + 'prefs', prefs)
        render()
      }
      const editBtn = card.querySelector('.act-edit')
      if (editBtn) {
        editBtn.onclick = e => {
          e.stopPropagation()
          start(true, a, a)
        }
      }
    })
  }

  function formatBytes(n) {
    if (n < 1024) return `${n} B`
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KiB`
    return `${(n / (1024 * 1024)).toFixed(2)} MiB`
  }

  function countLines(text) {
    if (!text) return 0
    const end = text.endsWith('\n') ? text.length - 1 : text.length
    if (end <= 0) return 1
    let count = 1, idx = 0
    while ((idx = text.indexOf('\n', idx)) !== -1 && idx < end) {
      count++
      idx++
    }
    return count
  }

  function buildGutter(n) {
    if (n <= 0) return ''
    const out = new Array(n)
    for (let i = 0; i < n; i++) out[i] = String(i + 1)
    return out.join('\n')
  }

  function resetSourceCopyBtn() {
    clearTimeout(sourceCopyTimer)
    const btn = $('#source-copy')
    if (btn) btn.innerHTML = `${icon('copy', 14)}<span>复制源码</span>`
  }

  function prevVersionEntry() {
    if (!page?.versions || page.versions.length < 2 || !version) return null
    const idx = page.versions.findIndex(v => v.n === version.n)
    return idx >= 0 && idx + 1 < page.versions.length ? page.versions[idx + 1] : null
  }

  function computeLineDiff(oldText, newText) {
    const a = String(oldText || '').split('\n'), b = String(newText || '').split('\n')
    if (a.length * b.length > 2_500_000) return null
    const n = a.length, m = b.length
    let start = 0
    while (start < n && start < m && a[start] === b[start]) start++
    let endA = n - 1, endB = m - 1
    while (endA >= start && endB >= start && a[endA] === b[endB]) { endA--; endB-- }
    const midA = a.slice(start, endA + 1), midB = b.slice(start, endB + 1)
    const rows = []
    for (let i = 0; i < start; i++) rows.push({ t: 'eq', o: i + 1, n: i + 1, s: a[i] })
    const r = midA.length, c = midB.length
    if (r * c <= 1_200_000) {
      const dp = Array.from({ length: r + 1 }, () => new Uint32Array(c + 1))
      for (let i = r - 1; i >= 0; i--) {
        for (let j = c - 1; j >= 0; j--) {
          dp[i][j] = midA[i] === midB[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
        }
      }
      let i = 0, j = 0
      while (i < r && j < c) {
        if (midA[i] === midB[j]) { rows.push({ t: 'eq', o: start + i + 1, n: start + j + 1, s: midA[i] }); i++; j++ }
        else if (dp[i + 1][j] >= dp[i][j + 1]) { rows.push({ t: 'del', o: start + i + 1, n: '', s: midA[i] }); i++ }
        else { rows.push({ t: 'add', o: '', n: start + j + 1, s: midB[j] }); j++ }
      }
      while (i < r) { rows.push({ t: 'del', o: start + i + 1, n: '', s: midA[i] }); i++ }
      while (j < c) { rows.push({ t: 'add', o: '', n: start + j + 1, s: midB[j] }); j++ }
    } else {
      for (let i = 0; i < r; i++) rows.push({ t: 'del', o: start + i + 1, n: '', s: midA[i] })
      for (let j = 0; j < c; j++) rows.push({ t: 'add', o: '', n: start + j + 1, s: midB[j] })
    }
    for (let k = 0; k < n - 1 - endA; k++) {
      rows.push({ t: 'eq', o: endA + 2 + k, n: endB + 2 + k, s: a[endA + 1 + k] })
    }
    return rows
  }

  async function renderSourceDiff(prev) {
    const view = $('#source-diff-view')
    const curVer = version
    view.innerHTML = '<div class="diff-empty">正在加载上一版 V' + prev.n + ' 进行对比…</div>'
    try {
      const cacheKey = `${page.base}:${prev.n}->${curVer.n}`
      let prevHtml = diffCache.get(prev.name)
      if (typeof prevHtml !== 'string') {
        const loaded = await load(prev)
        prevHtml = loaded.html
        diffCache.set(prev.name, prevHtml)
      }
      if (!sourceOpen || !sourceDiff || version !== curVer || signal.aborted) return
      const rows = computeLineDiff(prevHtml, curVer.html)
      if (!rows) {
        view.innerHTML = '<div class="diff-empty">文件行数过大，暂不支持浏览器端逐行对比，请复制或导出查看。</div>'
        return
      }
      let adds = 0, dels = 0
      const changedIdx = new Set()
      rows.forEach((r, idx) => {
        if (r.t === 'add') adds++
        if (r.t === 'del') dels++
        if (r.t !== 'eq') for (let k = Math.max(0, idx - 3); k <= Math.min(rows.length - 1, idx + 3); k++) changedIdx.add(k)
      })
      $('#source-stats').textContent = `对比 V${prev.n} → V${curVer.n} · +${adds} / -${dels} 行`
      if (!adds && !dels) {
        view.innerHTML = '<div class="diff-empty">与 V' + prev.n + ' 源码内容完全一致。</div>'
        return
      }
      let lastShown = -1
      const out = []
      rows.forEach((r, idx) => {
        if (!changedIdx.has(idx)) return
        if (lastShown >= 0 && idx > lastShown + 1) out.push('<div class="diff-line"><span class="dln">…</span><span class="dln">…</span><span class="dmk"></span><span style="color:var(--muted)">省略 ' + (idx - lastShown - 1) + ' 行未改动内容</span></div>')
        lastShown = idx
        const mk = r.t === 'add' ? '+' : r.t === 'del' ? '-' : ' '
        out.push('<div class="diff-line ' + (r.t === 'eq' ? '' : r.t) + '"><span class="dln">' + r.o + '</span><span class="dln">' + r.n + '</span><span class="dmk">' + mk + '</span><span>' + esc(r.s) + '</span></div>')
      })
      view.innerHTML = out.join('')
    } catch {
      if (sourceOpen && sourceDiff && version === curVer && !signal.aborted) {
        view.innerHTML = '<div class="diff-empty">无法读取上一版本进行对比。</div>'
      }
    }
  }

  function renderSourceView() {
    if (!version || !sourceOpen) return
    const html = String(version.html ?? '')
    const bytes = new TextEncoder().encode(html).length
    const totalLines = countLines(html)
    const prev = prevVersionEntry()
    if (!prev) sourceDiff = false
    const diffBtn = $('#source-diff')
    diffBtn.hidden = !prev
    if (prev) {
      diffBtn.textContent = sourceDiff ? `返回纯源码` : `对比 V${prev.n}`
      diffBtn.classList.toggle('active', sourceDiff)
      diffBtn.setAttribute('aria-pressed', String(sourceDiff))
    }
    $('#source-filename').textContent = version.name
    $('#source-stats').textContent = `${totalLines} 行 · ${formatBytes(bytes)}`
    $('#source-scroll').hidden = sourceDiff
    $('#source-diff-view').hidden = !sourceDiff
    $('#source-wrap').hidden = sourceDiff
    if (sourceDiff && prev) {
      $('#source-trunc-bar').hidden = true
      void renderSourceDiff(prev)
      return
    }
    const truncated = !sourceExpanded && html.length > SOURCE_PREVIEW_LIMIT
    const shown = truncated ? html.slice(0, SOURCE_PREVIEW_LIMIT) : html
    const shownLines = truncated ? countLines(shown) : totalLines
    $('#source-trunc-bar').hidden = !truncated
    if (truncated) {
      $('#source-trunc-msg').textContent = `文件较大（${formatBytes(bytes)}），当前预览前 512K 字符；复制源码会复制完整 HTML。`
    }
    $('#source-code').textContent = shown
    const hideGutter = sourceWrap || shownLines > SOURCE_GUTTER_MAX_LINES
    $('#source-gutter').hidden = hideGutter
    $('#source-gutter').textContent = hideGutter ? '' : buildGutter(shownLines)
    $('#source-scroll').classList.toggle('wrap', sourceWrap)
    $('#source-wrap').classList.toggle('active', sourceWrap)
    $('#source-wrap').setAttribute('aria-pressed', String(sourceWrap))
  }

  function setSourceView(open) {
    sourceOpen = !!open
    if (!sourceOpen) {
      sourceExpanded = false
      sourceDiff = false
      $('#source-code').textContent = ''
      $('#source-gutter').textContent = ''
      $('#source-diff-view').innerHTML = ''
      $('#source-trunc-bar').hidden = true
      resetSourceCopyBtn()
    }
    $('#canvas').hidden = sourceOpen
    $('#source-view').hidden = !sourceOpen
    const toggle = $('#source-toggle')
    toggle.classList.toggle('active', sourceOpen)
    toggle.setAttribute('aria-pressed', String(sourceOpen))
    const tip = sourceOpen ? '返回页面预览' : '查看 HTML 源码'
    toggle.title = tip
    toggle.setAttribute('aria-label', tip)
    $('#wide').disabled = sourceOpen
    $('#narrow').disabled = sourceOpen
    $('#run').disabled = sourceOpen
    if (sourceOpen) {
      renderSourceView()
      $('#source-scroll').scrollTop = 0
      $('#source-scroll').scrollLeft = 0
    }
  }

  async function copyText(text) {
    if (navigator.clipboard?.writeText) {
      try { await navigator.clipboard.writeText(text); return true } catch {}
    }
    const prev = document.activeElement
    const ta = document.createElement('textarea')
    ta.value = text
    ta.setAttribute('readonly', '')
    ta.style.cssText = 'position:fixed;top:-9999px;left:-9999px;opacity:0;pointer-events:none'
    document.body.append(ta)
    try {
      ta.focus({ preventScroll: true })
      ta.select()
      ta.setSelectionRange(0, text.length)
      return !!document.execCommand?.('copy')
    } catch {
      return false
    } finally {
      ta.remove()
      if (prev && typeof prev.focus === 'function') prev.focus({ preventScroll: true })
    }
  }

  async function copyHtmlSource(triggerBtn = null) {
    if (!version || typeof version.html !== 'string') return
    const html = version.html
    const ok = await copyText(html)
    if (signal.aborted) return
    if (!ok) {
      notify('复制失败，请手动选中源码或使用导出 HTML')
      return
    }
    const bytes = new TextEncoder().encode(html).length
    notify(`已复制 HTML 源码（${formatBytes(bytes)}）`)
    if (triggerBtn && triggerBtn === $('#source-copy') && sourceOpen) {
      clearTimeout(sourceCopyTimer)
      triggerBtn.innerHTML = `${icon('check', 14)}<span>已复制</span>`
      sourceCopyTimer = setTimeout(resetSourceCopyBtn, 1800)
    }
  }

  const weekly=weeklyPanel({
    ctx,$,$$,on,esc,icon,apiUrl,copyText,notify,readStore,writeStore,storage,signal,
    onSavedLivepage(baseName, ver) {
      scanEpoch++; lastKey = ''
      void scan(true)
      notify(`已另存为活页「${baseName}」V${ver || 1}`, '立即打开', async () => {
        await scan(true)
        const target = catalog.find(x => x.base === baseName)
        if (target) openPage(target)
      })
    },
  })
  function openPage(a) {
    freshBases.delete(a.base)
    weekly.open(a.example && a.html===sampleHTML)
    livePaused = false
    activeTrustKey = null
    sessionGrant = null
    page = { ...a }
    version = a
    setSourceView(false)
    $('#lib').hidden = true
    $('#viewer').hidden = false
    el.scrollTop = 0
    prefs[itemKey(a)] = { ...meta(a), time: Date.now() }
    writeStore(storage + 'prefs', prefs)
    const versions = a.versions || [a]
    $('#versions').innerHTML = versions.map((t, idx) => `<option value="${t.n}">V${t.n}${idx === 0 && versions.length > 1 ? ' · 最新' : ''}${t.size ? ' · ' + formatBytes(t.size) : ''}</option>`).join('')
    $('#versions').hidden = versions.length <= 1
    $('#menu-copy').hidden = !!a.local
    $('#menu-remove-label').textContent = a.example?'隐藏示例':a.local ? '移除本地导入' : '移至回收站'
    $('#edit').disabled = !!a.local
    $('#edit').hidden = !!a.local
    $('#page').setAttribute('allow', a.example && a.html === guideHTML ? 'clipboard-write; fullscreen' : 'clipboard-write')
    runPage()
  }

  function runPage() {updateLabel()
    updateShareButtons()
    void refreshShares()
    prepare()
    $('#title').textContent = version.title
    const latestN = page.versions?.[0]?.n ?? page.n
    const isOld = version.n < latestN
    $('#history-banner').hidden = !isOld
    if (isOld) $('#history-msg').textContent = `当前正在查看历史版本 V${version.n}（最新为 V${latestN}）`
    $('#edit').querySelector('span').textContent = isOld ? `基于 V${version.n} 修改` : '在 DSH 中修改'
    $('#edit').title = page.local ? '仅全局活页文件支持在 DSH 会话中修改' : `在新会话中修改 ${version.name}`
    const fullFile = storeDir ? storeDir.replace(/[\\/]+$/, '') + '/' + version.name : version.name
    const pathText = page.example ? '示例活页' : page.local ? `本机浏览器导入 · ${version.name}` : fullFile
    const extra = page.example ? (page.base === GUIDE_BASE ? '六个可试玩模板、创建指令及使用指南，隐藏示例不影响全局目录文件。' : '统计未归档会话的文本变更。工作汇报由插件单独提供，不包含在导出或分享的统计页中，隐藏示例不影响全局目录文件。') : page.local ? '仅存在当前浏览器，未写入全局目录。' : '修改将打开 DSH 会话；移至回收站可在当前页面确认并恢复。'
    $('#file-info-pop').textContent = `${pathText}。${extra}`
    resetSourceCopyBtn()
    if (sourceOpen) {
      sourceExpanded = false
      renderSourceView()
      $('#source-scroll').scrollTop = 0
      $('#source-scroll').scrollLeft = 0
    }
  }

  function closeViewer(rescan = true) {
    if ($('#weekly').dataset.dirty && !window.confirm('汇报有未保存的更改，确定放弃并返回列表？')) return
    weekly.close()
    setSourceView(false)
    clearShareCapture()
    shareUiEpoch++
    prepareEpoch++
    livePaused = false
    activeTrustKey = null
    sessionGrant = null
    stopLive()
    closePopovers()
    page = null
    version = null
    $('#page').srcdoc = ''
    $('#viewer').hidden = true
    $('#lib').hidden = false
    render()
    void refreshShares()
    if (rescan) scan()
  }

  $('#versions').onchange = async e => {
    const a = page, i = e.target.selectedIndex
    try {
      const nextVer = i === 0 ? a : await load(a.versions[i])
      if (page === a && i === $('#versions').selectedIndex) {
        version = nextVer
        runPage()
      }
    } catch {
      notify('无法打开该历史版本')
      e.target.selectedIndex = a.versions.findIndex(t => t.n === version.n)
    }
  }

  on('#back-latest', () => {
    $('#versions').selectedIndex = 0
    $('#versions').dispatchEvent(new Event('change'))
  })
  on('#back', () => closeViewer(true))
  on('#run', () => { runPage(); notify('已重新运行当前页面') })
  on('#full', () => $(sourceOpen ? '.source-shell' : '.frame-shell').requestFullscreen().catch(() => notify('当前环境不支持全屏')))
  on('#source-toggle', () => { closePopovers(); setSourceView(!sourceOpen) })
  on('#source-close', () => setSourceView(false))
  on('#source-diff', () => { sourceDiff = !sourceDiff; renderSourceView() })
  on('#source-wrap', () => { sourceWrap = !sourceWrap; renderSourceView() })
  on('#source-copy', () => void copyHtmlSource($('#source-copy')))
  on('#source-show-all', () => { sourceExpanded = true; renderSourceView() })

  for (const mode of ['wide', 'narrow']) {
    on('#' + mode, () => {
      $('#canvas').classList.toggle('mobile-mode', mode === 'narrow')
      $('#wide').classList.toggle('active', mode === 'wide')
      $('#narrow').classList.toggle('active', mode === 'narrow')
    })
  }

  // Popovers & More menu
  on('#live-capsule', e => {
    e.stopPropagation()
    $('#more-menu').hidden = true
    $('#live-popover').hidden = !$('#live-popover').hidden
  })
  on('#pop-retry', () => { closePopovers(); manualRefreshLive?.(); notify('已重新读取数据') })
  on('#pop-disconnect', pauseUpdates)
  on('#pop-revoke', revokeTrust)
  on('#pop-copy-json-path', async () => {
    if (!version) return
    const p = (storeDir ? storeDir.replace(/[\\/]+$/, '') : '~/.dsh/livepages') + '/' + version.base + '.data.json'
    notify((await copyText(p)) ? '已复制数据文件路径' : p)
  })
  on('#pop-copy-json-node', async () => {
    if (!version) return
    const f = (storeDir ? storeDir.replace(/[\\/]+$/, '') : '~/.dsh/livepages') + '/' + version.base + '.data.json'
    const script = `import fs from 'node:fs'\nconst file = ${JSON.stringify(f)}\nconst data = { updatedAt: new Date().toISOString() }\nfs.writeFileSync(file + '.tmp', JSON.stringify(data, null, 2))\nfs.renameSync(file + '.tmp', file)\n`
    notify((await copyText(script)) ? '已复制 Node.js 原子写入脚本' : '复制失败')
  })
  on('#pop-copy-json-sh', async () => {
    if (!version) return
    const base = version.base
    const script = `DIR="\${LIVEPAGE_DIR:-\${DSH_HOME:-$HOME/.dsh}/livepages}"\nmkdir -p "$DIR"\ncat <<'EOF' > "$DIR/${base}.data.json.tmp"\n{"updatedAt":"$(date -Iseconds)"}\nEOF\nmv "$DIR/${base}.data.json.tmp" "$DIR/${base}.data.json"\n`
    notify((await copyText(script)) ? '已复制 Shell 原子写入脚本' : '复制失败')
  })
  on('#revoke-trust', revokeTrust)
  on('#error-retry', () => { manualRefreshLive?.(); notify('正在重试读取数据…') })
  on('#error-disconnect', pauseUpdates)

  on('#more-btn', e => {
    e.stopPropagation()
    $('#live-popover').hidden = true
    $('#more-menu').hidden = !$('#more-menu').hidden
  })
  on('#menu-export', () => {
    closePopovers()
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([version.html], { type: 'text/html;charset=utf-8' }))
    a.download = version.name
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 5000)
    notify(`已导出 ${version.name}`)
  })
  on('#menu-copy-html', () => {
    closePopovers()
    void copyHtmlSource()
  })
  on('#menu-copy', async () => {
    closePopovers()
    const p = storeDir ? storeDir.replace(/[\\/]+$/, '') + '/' + version.name : version.name
    try { await navigator.clipboard.writeText(p); notify(`已复制路径：${p}`) }
    catch { notify(`文件路径：${p}`) }
  })
  on('#menu-remove', async () => {
    closePopovers()
    if (page.local) {
      const removed = page
      const idx = local.findIndex(x => x.base === removed.base)
      if (idx >= 0) {
        try {
          if(removed.indexedImport)await removeImport(removed)
          else if(!writeLocal(local.filter(x=>x.base!==removed.base)))return
        } catch { return notify('无法移除本机导入，原文件已保留') }
        if(signal.aborted)return
        local=local.filter(x=>x.base!==removed.base)
        if (removed.example) writeHiddenExamples([...readHiddenExamples(), removed.base])
        if(page===removed)closeViewer(false)
        notify(`已${removed.example ? '隐藏' : '移除'}「${removed.title}」`, '撤销', async () => {
          if(local.some(x=>x.base===removed.base))return
          try {
            if(removed.indexedImport)await persistImport(removed)
            else if(!writeLocal([removed,...local]))return
          } catch { return notify('无法恢复本机导入') }
          if(signal.aborted)return
          if (removed.example) writeHiddenExamples(readHiddenExamples().filter(b => b !== removed.base))
          local.unshift(removed)
          if(!page)render()
        })
      }
      return
    }
    void confirmRecycle(page)
  })

  root.addEventListener('click', e => {
    if (!e.target.closest('.menu-wrap') && !e.target.closest('.live-capsule-wrap') && !e.target.closest('.cat-more-wrap') && !e.target.closest('.search-wrap')) closePopovers()
  })

  async function startWithPrompt(promptText) {
    if (pending) return
    pending = true
    $('#create').disabled = true
    try {
      await newChat(ctx, undefined, promptText, signal)
    } catch (e) {
      if (!signal.aborted) notify('新建会话失败 · ' + e.message)
    } finally {
      pending = false
      if (!signal.aborted) $('#create').disabled = false
    }
  }

  async function start(edit = false, target = page, ver = version) {
    if (pending || (edit && !target)) return
    pending = true
    $('#create').disabled = true
    try {
      const prompt = edit
        ? `/livepage 活页统一存放在全局目录。请用 manage.mjs 修改全局活页「${target.base}」（当前最新 ${(ver || target).name}），用 update 保留旧版本。`
        : '/livepage 我想创建一个活页，关于 '
      const names=db.groups.map(c=>JSON.stringify(c.name))
      const hint=!edit||!names.length?'':'\n可选分类：'+names.join('、')+'\n'
      await newChat(ctx, undefined, edit?prompt+hint+'修改要求：':prompt,signal)
    } catch (e) {
      if (!signal.aborted) notify('新建会话失败 · ' + e.message)
    } finally {
      pending = false
      if (!signal.aborted) $('#create').disabled = false
    }
  }

  on('#create', () => start())
  on('#edit', () => start(true))
  on('#import', () => $('#upload').click())

  $('#upload').onchange = async e => {
    const f = e.target.files[0]
    if (!f) return
    e.target.value = ''
    if (f.size > fileLimits.htmlBytes || !/[.]html?$/i.test(f.name)) return notify('请选择 10 MiB 以内的 HTML 文件')
    try {
      const html=await f.text()
      if(signal.aborted)return
      if(!html.trim())return notify('HTML 文件内容为空')
      if(new TextEncoder().encode(html).length>fileLimits.htmlBytes)return notify('请选择 10 MiB 以内的 HTML 文件')
      const importedAt=Date.now()
      const item=identify({name:f.name,n:1,base:f.name.replace(/\.html?$/i,'')+'-'+importedAt+'-'+Math.random().toString(36).slice(2),local:true,indexedImport:true,importedAt,html})
      await persistImport(item)
      if(signal.aborted)return
      local.unshift(item)
      $('#query').value='';filter='';liveOnly=false;favOnly=false
      if(!page)render()
      notify('已导入到当前浏览器（不写入全局目录）')
    } catch { if(!signal.aborted)notify('浏览器存储不可用或空间不足，未能导入') }
  }

  function resetFilters() {
    $('#query').value = ''
    filter = ''
    liveOnly = false
    favOnly = false
    closePopovers()
    render()
  }
  on('#filter-live', () => { liveOnly = !liveOnly; render() })
  on('#filter-fav', () => { favOnly = !favOnly; render() })
  on('#cat-more-btn', e => {
    e.stopPropagation()
    const pop = $('#cat-more-pop')
    const willOpen = pop.hidden
    closePopovers()
    pop.hidden = !willOpen
    $('#cat-more-btn').setAttribute('aria-expanded', String(willOpen))
  })
  const barResizeObs = new ResizeObserver(() => {
    if (!page && catCap() !== lastInlineCap) catRow([...local, ...catalog])
  })
  barResizeObs.observe($('.lib-top'))

  function applyView(mode) {
    viewMode = mode
    writeStore(storage + 'view', mode)
    $('#view-grid').classList.toggle('active', mode === 'grid')
    $('#view-list').classList.toggle('active', mode === 'list')
    render()
  }
  applyView(viewMode)
  on('#view-grid', () => applyView('grid'))
  on('#view-list', () => applyView('list'))

  $('#sort').value = sortMode
  $('#sort').onchange = e => { sortMode = e.target.value; writeStore(storage + 'sort', sortMode); render() }
  function renderRecentPop() {
    const pop = $('#recent-pop')
    if (!pop) return
    if ($('#query').value.trim()) { pop.hidden = true; return }
    const recent = [...local, ...catalog]
      .filter(a => Number(meta(a).time) > 0)
      .sort((a, b) => (meta(b).time || 0) - (meta(a).time || 0))
      .slice(0, 3)
    if (!recent.length) { pop.hidden = true; return }
    pop.innerHTML = '<div class="recent-head">最近打开</div>' + recent.map((a, i) =>
      `<button type="button" class="cat-more-item" data-recent="${i}">${dot(forItem(a))}<span class="clip">${esc(a.title)}</span><small>V${a.n}</small></button>`
    ).join('')
    pop.hidden = false
    pop.querySelectorAll('[data-recent]').forEach(btn => {
      btn.onclick = () => { closePopovers(); openPage(recent[+btn.dataset.recent]) }
    })
  }
  $('#query').onfocus = renderRecentPop
  $('#query').oninput = () => { $('#recent-pop').hidden = true; render() }
  on('#clear-q', () => { $('#query').value = ''; $('#query').focus(); render(); renderRecentPop() })

  on('#reset-filter', resetFilters)
  on('#refresh', () => scan(true))

  // Keyboard shortcuts: '/' focuses search, 'Esc' closes popovers, source view, or returns from viewer
  const onKey = e => {if(dlg.open||el.hidden)return
    if (e.key === 'Escape') {
      if (!$('#live-popover').hidden || !$('#more-menu').hidden || !$('#cat-more-pop').hidden || !$('#recent-pop').hidden) { closePopovers(); return }
      if (page && sourceOpen) { setSourceView(false); return }
      if (page) { closeViewer(true); return }
      if ($('#query').value) { $('#query').value = ''; render(); return }
    }
    if (e.key === '/' && !page && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
      e.preventDefault()
      $('#query').focus()
    }
  }
  window.addEventListener('keydown', onKey, { signal })

  render()
  void loadImports()
  void scan()
  void refreshShares()
  const listTimer = setInterval(() => {
    if (!signal.aborted && !page && !document.hidden && !dlg.open) void scan()
  }, 5000)
  // The list is refreshed on entry, every 5s while browsing, on return and explicit refresh.
  const themeObserver = new MutationObserver(syncTheme)
  themeObserver.observe(document.documentElement, {attributes:true, attributeFilter:['class','data-theme']})
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !page) scan()
  }, {signal})

  return () => {
    clearShareCapture()
    stopLive()
    life.abort()
    clearInterval(listTimer)
    resizeObs.disconnect()
    barResizeObs.disconnect()
    themeObserver.disconnect()
    clearTimeout(toastTimer)
    clearTimeout(sourceCopyTimer)
    root.replaceChildren()
  }
}
return {inject:['slots','workspaces','sessions','uiWorkspace','conversation','remote','remote.skills'],apply}
}})
