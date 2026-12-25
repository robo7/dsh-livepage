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

const sampleHTML="\u003c!doctype html>\n\u003chtml lang=\"zh-CN\">\n\u003chead>\n\u003cmeta charset=\"utf-8\">\n\u003cmeta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n\u003ctitle>工作统计\u003c/title>\n\u003cscript id=\"livepage\" type=\"application/json\">{\"v\":1,\"source\":\"sessions\",\"projection\":\"livepageLines\",\"daily\":true,\"days\":30,\"fields\":[\"added\",\"modified\",\"deleted\",\"docAdded\",\"docModified\",\"files\",\"sessions\",\"skipped\"]}\u003c/script>\n\u003cstyle>\n  :root {\n    --bg: #f4f6fa;\n    --surface: #ffffff;\n    --surface-sub: #f8fafc;\n    --ink: #0f172a;\n    --ink-2: #334155;\n    --muted: #64748b;\n    --faint: #cbd5e1;\n    --line: #e2e8f0;\n    --line-strong: #cbd5e1;\n    --added: #0e9f76;\n    --added-soft: #e6f7f1;\n    --modified: #2563eb;\n    --modified-soft: #eaf1ff;\n    --deleted: #e05246;\n    --deleted-soft: #fdeeed;\n    --doc-added: #0891b2;\n    --doc-added-soft: #e6f6fa;\n    --doc-mod: #7c3aed;\n    --doc-mod-soft: #f2ecfe;\n    --files: #d97706;\n    --files-soft: #fef4e6;\n    --sessions: #334155;\n    --sessions-soft: #eef2f6;\n    --radius: 14px;\n    --sans: -apple-system, BlinkMacSystemFont, \"PingFang SC\", \"Hiragino Sans GB\", \"Microsoft YaHei\", system-ui, sans-serif;\n    --mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;\n  }\n  * { box-sizing: border-box; }\n  html, body { margin: 0; padding: 0; }\n  body {\n    background: var(--bg);\n    color: var(--ink);\n    font: 14px/1.55 var(--sans);\n    -webkit-font-smoothing: antialiased;\n  }\n  main {\n    max-width: 1120px;\n    margin: 0 auto;\n    padding: 24px 24px 32px;\n    display: flex;\n    flex-direction: column;\n    gap: 16px;\n  }\n\n  /* Header Command Bar */\n  .topbar {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 14px;\n    flex-wrap: wrap;\n  }\n  .title-group {\n    display: flex;\n    align-items: center;\n    gap: 10px;\n    position: relative;\n  }\n  h1 {\n    margin: 0;\n    font-size: 24px;\n    font-weight: 700;\n    letter-spacing: -.025em;\n    line-height: 1.2;\n  }\n  .scope-pill {\n    display: inline-flex;\n    align-items: center;\n    gap: 6px;\n    padding: 3px 10px;\n    border-radius: 999px;\n    background: var(--surface);\n    border: 1px solid var(--line);\n    color: var(--ink-2);\n    font-size: 12px;\n    font-weight: 500;\n  }\n  .scope-pill i {\n    width: 6px;\n    height: 6px;\n    border-radius: 50%;\n    background: var(--added);\n    display: block;\n  }\n  .info-btn {\n    width: 22px;\n    height: 22px;\n    border-radius: 50%;\n    border: 1px solid var(--line-strong);\n    background: var(--surface);\n    color: var(--muted);\n    font: 600 12px/1 var(--mono);\n    display: grid;\n    place-items: center;\n    cursor: pointer;\n    padding: 0;\n    transition: border-color .15s, color .15s, background-color .15s;\n  }\n  .info-btn:hover, .info-btn[aria-expanded=\"true\"] {\n    border-color: var(--ink);\n    color: var(--ink);\n    background: var(--surface-sub);\n  }\n  .info-pop {\n    position: absolute;\n    top: calc(100% + 10px);\n    left: 0;\n    z-index: 40;\n    width: min(360px, calc(100vw - 32px));\n    background: var(--surface);\n    border: 1px solid var(--line-strong);\n    border-radius: 12px;\n    padding: 14px 16px;\n    box-shadow: 0 16px 36px -12px rgba(15, 23, 42, .18);\n    font-size: 12.5px;\n    line-height: 1.65;\n    color: var(--ink-2);\n  }\n  .info-pop[hidden] { display: none; }\n  .info-pop dl {\n    margin: 0;\n    display: grid;\n    grid-template-columns: auto 1fr;\n    gap: 6px 12px;\n  }\n  .info-pop dt { font-weight: 600; color: var(--ink); white-space: nowrap; }\n  .info-pop dd { margin: 0; }\n\n  .controls {\n    display: flex;\n    align-items: center;\n    gap: 8px;\n    flex-wrap: wrap;\n  }\n  .seg {\n    display: inline-flex;\n    background: #e9eef5;\n    padding: 3px;\n    border-radius: 10px;\n    gap: 2px;\n  }\n  .seg button {\n    border: 0;\n    background: transparent;\n    color: var(--ink-2);\n    font: 500 12.5px/1 var(--sans);\n    padding: 7px 11px;\n    border-radius: 7px;\n    cursor: pointer;\n    transition: background-color .14s, color .14s, box-shadow .14s;\n    white-space: nowrap;\n  }\n  .seg button:hover { color: var(--ink); }\n  .seg button.on {\n    background: var(--surface);\n    color: var(--ink);\n    font-weight: 600;\n    box-shadow: 0 1px 3px rgba(15, 23, 42, .1);\n  }\n  .act-btn {\n    border: 1px solid var(--line-strong);\n    background: var(--surface);\n    color: var(--ink-2);\n    font: 500 12.5px/1 var(--sans);\n    padding: 8px 12px;\n    border-radius: 9px;\n    cursor: pointer;\n    display: inline-flex;\n    align-items: center;\n    gap: 5px;\n    transition: border-color .14s, color .14s, background-color .14s;\n    white-space: nowrap;\n  }\n  .act-btn:hover { border-color: var(--ink); color: var(--ink); }\n  .act-btn.on { background: var(--ink); color: #fff; border-color: var(--ink); }\n  .act-btn svg { width: 13px; height: 13px; flex: none; }\n\n  /* KPI Tier 1: Primary 3 Line Metrics */\n  .kpi-primary {\n    display: grid;\n    grid-template-columns: repeat(3, minmax(0, 1fr));\n    gap: 12px;\n  }\n  .kpi-card {\n    background: var(--surface);\n    border: 1px solid var(--line);\n    border-radius: var(--radius);\n    padding: 16px 18px 14px;\n    display: flex;\n    flex-direction: column;\n    gap: 8px;\n    cursor: pointer;\n    text-align: left;\n    position: relative;\n    transition: border-color .16s, box-shadow .16s, transform .16s;\n  }\n  .kpi-card:hover {\n    border-color: var(--line-strong);\n    box-shadow: 0 6px 18px -10px rgba(15, 23, 42, .14);\n  }\n  .kpi-card.focus {\n    border-color: var(--c);\n    box-shadow: 0 0 0 1px var(--c), 0 8px 20px -12px rgba(15, 23, 42, .18);\n  }\n  .kpi-head {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 8px;\n  }\n  .kpi-label {\n    display: inline-flex;\n    align-items: center;\n    gap: 7px;\n    font-size: 13px;\n    font-weight: 600;\n    color: var(--ink-2);\n  }\n  .dot {\n    width: 8px;\n    height: 8px;\n    border-radius: 3px;\n    background: var(--c);\n    flex: none;\n  }\n  .delta {\n    font: 600 11.5px/1 var(--mono);\n    font-variant-numeric: tabular-nums;\n    padding: 3px 7px;\n    border-radius: 999px;\n    background: var(--surface-sub);\n    color: var(--muted);\n  }\n  .delta.up { background: var(--added-soft); color: #0b7a5a; }\n  .delta.down { background: var(--deleted-soft); color: #c43d32; }\n  .kpi-mid {\n    display: flex;\n    align-items: flex-end;\n    justify-content: space-between;\n    gap: 12px;\n  }\n  .kpi-val-wrap {\n    display: flex;\n    align-items: baseline;\n    gap: 5px;\n    min-width: 0;\n  }\n  .kpi-card b {\n    font-size: clamp(26px, 3.2vw, 34px);\n    font-weight: 700;\n    line-height: 1.08;\n    letter-spacing: -.03em;\n    font-variant-numeric: tabular-nums;\n    color: var(--ink);\n  }\n  .kpi-unit {\n    font-size: 12px;\n    color: var(--muted);\n    font-weight: 500;\n  }\n  .spark {\n    width: 86px;\n    height: 28px;\n    flex: none;\n    overflow: visible;\n  }\n  .kpi-foot {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 8px;\n    font-size: 12px;\n    color: var(--muted);\n    font-variant-numeric: tabular-nums;\n    border-top: 1px solid #f1f5f9;\n    padding-top: 8px;\n  }\n  .kpi-foot strong {\n    font-weight: 600;\n    color: var(--ink-2);\n  }\n\n  /* KPI Tier 2: Secondary 4 Metrics Strip (Docs, Files, Sessions) */\n  .kpi-secondary {\n    display: grid;\n    grid-template-columns: repeat(4, minmax(0, 1fr));\n    background: var(--surface);\n    border: 1px solid var(--line);\n    border-radius: var(--radius);\n    overflow: hidden;\n  }\n  .mini-kpi {\n    padding: 13px 16px;\n    border: 0;\n    border-right: 1px solid var(--line);\n    background: transparent;\n    text-align: left;\n    cursor: pointer;\n    display: flex;\n    flex-direction: column;\n    gap: 5px;\n    transition: background-color .14s;\n  }\n  .mini-kpi:last-child { border-right: 0; }\n  .mini-kpi:hover { background: var(--surface-sub); }\n  .mini-kpi.focus { background: var(--soft); }\n  .mini-top {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 6px;\n    font-size: 12.5px;\n    color: var(--ink-2);\n    font-weight: 600;\n  }\n  .mini-top span {\n    display: inline-flex;\n    align-items: center;\n    gap: 6px;\n  }\n  .mini-tag {\n    font: 500 11px/1 var(--mono);\n    font-variant-numeric: tabular-nums;\n    color: var(--muted);\n    background: var(--surface-sub);\n    padding: 3px 6px;\n    border-radius: 6px;\n  }\n  .mini-val {\n    display: flex;\n    align-items: baseline;\n    gap: 5px;\n  }\n  .mini-kpi b {\n    font-size: 22px;\n    font-weight: 700;\n    line-height: 1.15;\n    letter-spacing: -.025em;\n    font-variant-numeric: tabular-nums;\n    color: var(--ink);\n  }\n\n  /* Main Analytics Row: Chart + Composition/Rhythm */\n  .stage-grid {\n    display: grid;\n    grid-template-columns: minmax(0, 1.85fr) minmax(276px, 1fr);\n    gap: 14px;\n    align-items: stretch;\n  }\n  .panel {\n    background: var(--surface);\n    border: 1px solid var(--line);\n    border-radius: var(--radius);\n    padding: 18px 20px;\n    display: flex;\n    flex-direction: column;\n    gap: 14px;\n    min-width: 0;\n  }\n  .panel-head {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 10px;\n    flex-wrap: wrap;\n  }\n  h2 {\n    margin: 0;\n    font-size: 15px;\n    font-weight: 700;\n    letter-spacing: -.015em;\n    color: var(--ink);\n  }\n  .legend-row {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 10px;\n    flex-wrap: wrap;\n    font-size: 12px;\n    color: var(--muted);\n  }\n  .legends {\n    display: flex;\n    align-items: center;\n    gap: 8px;\n    flex-wrap: wrap;\n  }\n  .leg-chip {\n    display: inline-flex;\n    align-items: center;\n    gap: 5px;\n    padding: 3px 8px;\n    border-radius: 6px;\n    border: 1px solid transparent;\n    background: transparent;\n    color: var(--ink-2);\n    font: 500 12px/1.2 var(--sans);\n    cursor: pointer;\n    transition: opacity .15s, background-color .15s, border-color .15s;\n  }\n  .leg-chip:hover { background: var(--surface-sub); }\n  .leg-chip.off { opacity: .36; text-decoration: line-through; }\n  .leg-chip .swatch {\n    width: 8px;\n    height: 8px;\n    border-radius: 2.5px;\n    background: var(--c);\n  }\n  .leg-chip .line-swatch {\n    width: 12px;\n    height: 2.5px;\n    border-radius: 2px;\n    background: var(--c);\n  }\n  .chart-wrap {\n    position: relative;\n    width: 100%;\n    min-height: 236px;\n    flex: 1;\n    display: flex;\n    flex-direction: column;\n  }\n  #chart-svg {\n    width: 100%;\n    height: 256px;\n    display: block;\n    user-select: none;\n  }\n  .chart-tip {\n    position: absolute;\n    top: 8px;\n    left: 8px;\n    z-index: 20;\n    pointer-events: none;\n    background: rgba(15, 23, 42, .95);\n    color: #f8fafc;\n    border-radius: 10px;\n    padding: 10px 12px;\n    font-size: 12px;\n    min-width: 196px;\n    box-shadow: 0 12px 28px -8px rgba(15, 23, 42, .35);\n    transition: opacity .1s ease;\n  }\n  .chart-tip[hidden] { display: none; }\n  .tip-date {\n    font: 600 12px/1.2 var(--mono);\n    color: #94a3b8;\n    margin-bottom: 7px;\n    display: flex;\n    justify-content: space-between;\n    gap: 12px;\n  }\n  .tip-grid {\n    display: grid;\n    grid-template-columns: repeat(2, minmax(0, 1fr));\n    gap: 4px 14px;\n  }\n  .tip-item {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 8px;\n  }\n  .tip-k {\n    display: inline-flex;\n    align-items: center;\n    gap: 5px;\n    color: #cbd5e1;\n  }\n  .tip-k i {\n    width: 6px;\n    height: 6px;\n    border-radius: 2px;\n    background: var(--c);\n    display: block;\n  }\n  .tip-item b {\n    font-family: var(--mono);\n    font-weight: 600;\n    font-variant-numeric: tabular-nums;\n    color: #ffffff;\n  }\n\n  /* Right Insight Panel: Structure & Rhythm */\n  .insight-block {\n    display: flex;\n    flex-direction: column;\n    gap: 8px;\n  }\n  .insight-sub {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    font-size: 12.5px;\n    color: var(--ink-2);\n    font-weight: 600;\n  }\n  .insight-sub span:last-child {\n    font-family: var(--mono);\n    font-variant-numeric: tabular-nums;\n    color: var(--muted);\n    font-weight: 600;\n  }\n  .ratio-bar {\n    height: 10px;\n    border-radius: 999px;\n    background: #eef2f6;\n    overflow: hidden;\n    display: flex;\n    gap: 2px;\n  }\n  .ratio-bar span {\n    height: 100%;\n    border-radius: 999px;\n    transition: width .28s ease;\n  }\n  .ratio-legend {\n    display: flex;\n    justify-content: space-between;\n    gap: 8px;\n    font-size: 12px;\n    color: var(--muted);\n    font-variant-numeric: tabular-nums;\n  }\n  .ratio-legend span {\n    display: inline-flex;\n    align-items: center;\n    gap: 5px;\n  }\n  .ratio-legend i {\n    width: 7px;\n    height: 7px;\n    border-radius: 2px;\n    background: var(--c);\n    display: block;\n  }\n  .divider {\n    height: 1px;\n    background: #f1f5f9;\n  }\n  .heat-grid {\n    display: grid;\n    grid-template-columns: repeat(10, minmax(0, 1fr));\n    gap: 5px;\n  }\n  .heat-grid.compact {\n    grid-template-columns: repeat(7, minmax(0, 1fr));\n  }\n  .heat-cell {\n    aspect-ratio: 1;\n    border-radius: 6px;\n    border: 1px solid transparent;\n    background: #eef2f6;\n    cursor: pointer;\n    position: relative;\n    transition: transform .12s, border-color .12s;\n    padding: 0;\n  }\n  .heat-cell:hover { transform: scale(1.08); border-color: var(--ink); }\n  .heat-cell.lv1 { background: #c7f0e2; }\n  .heat-cell.lv2 { background: #6fd8b9; }\n  .heat-cell.lv3 { background: #19b086; }\n  .heat-cell.lv4 { background: #0a7356; }\n  .heat-cell.sel {\n    border-color: var(--ink);\n    box-shadow: 0 0 0 2px rgba(15, 23, 42, .22);\n  }\n  .heat-scale {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    font-size: 11.5px;\n    color: var(--muted);\n  }\n  .scale-dots {\n    display: inline-flex;\n    align-items: center;\n    gap: 3px;\n  }\n  .scale-dots i {\n    width: 9px;\n    height: 9px;\n    border-radius: 2.5px;\n    display: block;\n  }\n  .highlights {\n    display: grid;\n    grid-template-columns: repeat(2, minmax(0, 1fr));\n    gap: 8px;\n    margin-top: auto;\n  }\n  .hl-box {\n    background: var(--surface-sub);\n    border: 1px solid #eef2f6;\n    border-radius: 10px;\n    padding: 9px 11px;\n    display: flex;\n    flex-direction: column;\n    gap: 2px;\n  }\n  .hl-box span { font-size: 11.5px; color: var(--muted); }\n  .hl-box strong {\n    font-size: 13.5px;\n    font-weight: 700;\n    color: var(--ink);\n    font-variant-numeric: tabular-nums;\n  }\n\n  /* Empty State (1 sentence + 1 action button) */\n  .empty-state {\n    background: var(--surface);\n    border: 1px dashed var(--line-strong);\n    border-radius: var(--radius);\n    padding: 44px 20px;\n    text-align: center;\n    display: flex;\n    flex-direction: column;\n    align-items: center;\n    gap: 14px;\n  }\n  .empty-state[hidden] { display: none; }\n  .empty-state p {\n    margin: 0;\n    font-size: 14px;\n    color: var(--ink-2);\n  }\n  .empty-state button {\n    border: 1px solid var(--ink);\n    background: var(--ink);\n    color: #fff;\n    font: 600 13px/1 var(--sans);\n    padding: 9px 16px;\n    border-radius: 9px;\n    cursor: pointer;\n  }\n  .empty-state button:hover { opacity: .9; }\n\n  /* Full 8-Dimension Daily Breakdown Table */\n  .table-panel {\n    background: var(--surface);\n    border: 1px solid var(--line);\n    border-radius: var(--radius);\n    overflow: hidden;\n  }\n  .table-head {\n    padding: 15px 20px;\n    border-bottom: 1px solid var(--line);\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 10px;\n    flex-wrap: wrap;\n  }\n  .table-left {\n    display: flex;\n    align-items: center;\n    gap: 10px;\n    flex-wrap: wrap;\n  }\n  .pin-chip {\n    display: inline-flex;\n    align-items: center;\n    gap: 6px;\n    padding: 3px 9px;\n    border-radius: 999px;\n    background: var(--ink);\n    color: #fff;\n    font: 500 12px/1.2 var(--mono);\n    border: 0;\n    cursor: pointer;\n  }\n  .pin-chip[hidden] { display: none; }\n  .table-tools {\n    display: flex;\n    align-items: center;\n    gap: 8px;\n    flex-wrap: wrap;\n  }\n  .table-scroll {\n    width: 100%;\n    overflow-x: auto;\n  }\n  table {\n    width: 100%;\n    border-collapse: collapse;\n    font-size: 13px;\n    font-variant-numeric: tabular-nums;\n    min-width: 720px;\n  }\n  thead th {\n    background: var(--surface-sub);\n    color: var(--ink-2);\n    font-weight: 600;\n    font-size: 12px;\n    padding: 10px 14px;\n    border-bottom: 1px solid var(--line);\n    text-align: right;\n    white-space: nowrap;\n    cursor: pointer;\n    user-select: none;\n    transition: color .12s, background-color .12s;\n  }\n  thead th:first-child {\n    text-align: left;\n    padding-left: 20px;\n    position: sticky;\n    left: 0;\n    z-index: 2;\n    background: var(--surface-sub);\n  }\n  thead th:last-child { padding-right: 20px; }\n  thead th:hover { color: var(--ink); background: #eff3f8; }\n  thead th .th-inner {\n    display: inline-flex;\n    align-items: center;\n    gap: 5px;\n  }\n  thead th .th-dot {\n    width: 7px;\n    height: 7px;\n    border-radius: 2px;\n    background: var(--c);\n  }\n  thead th .sort-mark {\n    font-size: 10px;\n    color: var(--muted);\n    opacity: .55;\n  }\n  thead th.sorted .sort-mark {\n    color: var(--ink);\n    opacity: 1;\n  }\n  tbody tr {\n    border-bottom: 1px solid #f1f5f9;\n    cursor: pointer;\n    transition: background-color .1s;\n  }\n  tbody tr:hover { background: #f8fafc; }\n  tbody tr.selected { background: #eef4ff; }\n  tbody tr.selected td:first-child { background: #eef4ff; }\n  tbody tr:hover td:first-child { background: #f8fafc; }\n  tbody tr.idle td { color: var(--muted); }\n  tbody td {\n    padding: 10px 14px;\n    text-align: right;\n    color: var(--ink);\n    white-space: nowrap;\n  }\n  tbody td:first-child {\n    text-align: left;\n    padding-left: 20px;\n    font-family: var(--mono);\n    font-weight: 600;\n    font-size: 12.5px;\n    position: sticky;\n    left: 0;\n    background: var(--surface);\n    z-index: 1;\n  }\n  tbody td:last-child { padding-right: 20px; }\n  .date-cell {\n    display: inline-flex;\n    align-items: center;\n    gap: 7px;\n  }\n  .wk {\n    font-family: var(--sans);\n    font-weight: 500;\n    font-size: 11.5px;\n    color: var(--muted);\n  }\n  .today-badge {\n    font-family: var(--sans);\n    font-size: 10.5px;\n    font-weight: 600;\n    padding: 1px 6px;\n    border-radius: 999px;\n    background: var(--modified-soft);\n    color: var(--modified);\n  }\n  .peak-dot {\n    width: 6px;\n    height: 6px;\n    border-radius: 50%;\n    background: var(--files);\n    display: inline-block;\n  }\n  .num-cell {\n    display: inline-flex;\n    flex-direction: column;\n    align-items: flex-end;\n    gap: 3px;\n    min-width: 52px;\n  }\n  .num-cell.zero { color: var(--faint); font-weight: 400; }\n  .num-bar {\n    width: 48px;\n    height: 3px;\n    border-radius: 999px;\n    background: #f1f5f9;\n    overflow: hidden;\n    display: block;\n  }\n  .num-bar i {\n    display: block;\n    height: 100%;\n    border-radius: 999px;\n    background: var(--c);\n    margin-left: auto;\n  }\n  tfoot tr {\n    background: var(--surface-sub);\n    border-top: 1px solid var(--line);\n    font-weight: 700;\n  }\n  tfoot tr.avg-row {\n    background: #fbfcfe;\n    border-top: 1px solid #f1f5f9;\n    font-weight: 500;\n    color: var(--muted);\n  }\n  tfoot td {\n    padding: 10px 14px;\n    text-align: right;\n    white-space: nowrap;\n  }\n  tfoot td:first-child {\n    text-align: left;\n    padding-left: 20px;\n    position: sticky;\n    left: 0;\n    background: inherit;\n    z-index: 1;\n  }\n  tfoot td:last-child { padding-right: 20px; }\n\n  /* Single Footer */\n  footer {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 10px 18px;\n    flex-wrap: wrap;\n    padding-top: 4px;\n    font-size: 12px;\n    color: var(--muted);\n  }\n  footer .foot-left {\n    display: flex;\n    align-items: center;\n    gap: 8px;\n    flex-wrap: wrap;\n  }\n  .demo-tag {\n    display: inline-flex;\n    padding: 1px 7px;\n    border-radius: 999px;\n    background: var(--files-soft);\n    color: #9a5204;\n    font-weight: 600;\n    font-size: 11px;\n  }\n  .demo-tag[hidden] { display: none; }\n\n  @media (max-width: 920px) {\n    .stage-grid { grid-template-columns: 1fr; }\n    .kpi-secondary { grid-template-columns: repeat(2, minmax(0, 1fr)); }\n    .mini-kpi:nth-child(2) { border-right: 0; }\n    .mini-kpi:nth-child(1), .mini-kpi:nth-child(2) { border-bottom: 1px solid var(--line); }\n  }\n  @media (max-width: 640px) {\n    main { padding: 16px 14px 24px; gap: 12px; }\n    .kpi-primary { grid-template-columns: 1fr; }\n    .panel { padding: 14px; }\n    .table-head { padding: 12px 14px; }\n    thead th:first-child, tbody td:first-child, tfoot td:first-child { padding-left: 14px; }\n    thead th:last-child, tbody td:last-child, tfoot td:last-child { padding-right: 14px; }\n  }\n\u003c/style>\n\u003c/head>\n\u003cbody>\n\u003cmain>\n  \u003cheader class=\"topbar\">\n    \u003cdiv class=\"title-group\">\n      \u003ch1>工作统计\u003c/h1>\n      \u003cbutton type=\"button\" class=\"info-btn\" id=\"info-btn\" aria-label=\"查看统计口径\" aria-expanded=\"false\">i\u003c/button>\n      \u003cspan class=\"scope-pill\">\u003ci>\u003c/i>\u003cspan id=\"scope-text\">全部未归档会话\u003c/span>\u003c/span>\n      \u003cdiv class=\"info-pop\" id=\"info-pop\" hidden>\n        \u003cdl>\n          \u003cdt>新增 / 改写 / 删除\u003c/dt>\n          \u003cdd>文本文件编辑的行级变化，连续删增配对计为改写。\u003c/dd>\n          \u003cdt>文档新增 / 文档改写\u003c/dt>\n          \u003cdd>文档类文件（Markdown、TXT、RST、Doc 等）对应的新增与改写行数。\u003c/dd>\n          \u003cdt>文件数 / 会话数\u003c/dt>\n          \u003cdd>按自然日统计的涉及文件数与活跃未归档会话数。\u003c/dd>\n        \u003c/dl>\n      \u003c/div>\n    \u003c/div>\n\n    \u003cdiv class=\"controls\">\n      \u003cdiv class=\"seg\" id=\"range-seg\" role=\"tablist\" aria-label=\"统计周期\">\n        \u003cbutton type=\"button\" data-range=\"1\">今天\u003c/button>\n        \u003cbutton type=\"button\" data-range=\"3\">3 天\u003c/button>\n        \u003cbutton type=\"button\" data-range=\"7\" class=\"on\">7 天\u003c/button>\n        \u003cbutton type=\"button\" data-range=\"14\">14 天\u003c/button>\n        \u003cbutton type=\"button\" data-range=\"30\">30 天\u003c/button>\n      \u003c/div>\n      \u003cbutton type=\"button\" class=\"act-btn\" id=\"export-csv\">\n        \u003csvg viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\u003cpath d=\"M8 2.5v7.5m0 0-3-3m3 3 3-3M2.5 11.5v1.3a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-1.3\"/>\u003c/svg>\n        \u003cspan>导出 CSV\u003c/span>\n      \u003c/button>\n    \u003c/div>\n  \u003c/header>\n\n  \u003csection class=\"kpi-primary\" aria-label=\"核心变更指标\">\n    \u003carticle class=\"kpi-card\" data-metric=\"added\" style=\"--c:var(--added)\">\n      \u003cdiv class=\"kpi-head\">\n        \u003cspan class=\"kpi-label\">\u003ci class=\"dot\">\u003c/i>新增\u003c/span>\n        \u003cspan class=\"delta\" id=\"delta-added\">—\u003c/span>\n      \u003c/div>\n      \u003cdiv class=\"kpi-mid\">\n        \u003cdiv class=\"kpi-val-wrap\">\u003cb id=\"val-added\">—\u003c/b>\u003cspan class=\"kpi-unit\">行\u003c/span>\u003c/div>\n        \u003csvg class=\"spark\" id=\"spark-added\" viewBox=\"0 0 86 28\" aria-hidden=\"true\">\u003c/svg>\n      \u003c/div>\n      \u003cdiv class=\"kpi-foot\">\u003cspan id=\"sub-added-l\">净增 —\u003c/span>\u003cstrong id=\"sub-added-r\">日均 —\u003c/strong>\u003c/div>\n    \u003c/article>\n\n    \u003carticle class=\"kpi-card\" data-metric=\"modified\" style=\"--c:var(--modified)\">\n      \u003cdiv class=\"kpi-head\">\n        \u003cspan class=\"kpi-label\">\u003ci class=\"dot\">\u003c/i>改写\u003c/span>\n        \u003cspan class=\"delta\" id=\"delta-modified\">—\u003c/span>\n      \u003c/div>\n      \u003cdiv class=\"kpi-mid\">\n        \u003cdiv class=\"kpi-val-wrap\">\u003cb id=\"val-modified\">—\u003c/b>\u003cspan class=\"kpi-unit\">行\u003c/span>\u003c/div>\n        \u003csvg class=\"spark\" id=\"spark-modified\" viewBox=\"0 0 86 28\" aria-hidden=\"true\">\u003c/svg>\n      \u003c/div>\n      \u003cdiv class=\"kpi-foot\">\u003cspan id=\"sub-modified-l\">占变更 —\u003c/span>\u003cstrong id=\"sub-modified-r\">日均 —\u003c/strong>\u003c/div>\n    \u003c/article>\n\n    \u003carticle class=\"kpi-card\" data-metric=\"deleted\" style=\"--c:var(--deleted)\">\n      \u003cdiv class=\"kpi-head\">\n        \u003cspan class=\"kpi-label\">\u003ci class=\"dot\">\u003c/i>删除\u003c/span>\n        \u003cspan class=\"delta\" id=\"delta-deleted\">—\u003c/span>\n      \u003c/div>\n      \u003cdiv class=\"kpi-mid\">\n        \u003cdiv class=\"kpi-val-wrap\">\u003cb id=\"val-deleted\">—\u003c/b>\u003cspan class=\"kpi-unit\">行\u003c/span>\u003c/div>\n        \u003csvg class=\"spark\" id=\"spark-deleted\" viewBox=\"0 0 86 28\" aria-hidden=\"true\">\u003c/svg>\n      \u003c/div>\n      \u003cdiv class=\"kpi-foot\">\u003cspan id=\"sub-deleted-l\">占变更 —\u003c/span>\u003cstrong id=\"sub-deleted-r\">日均 —\u003c/strong>\u003c/div>\n    \u003c/article>\n  \u003c/section>\n\n  \u003csection class=\"kpi-secondary\" aria-label=\"文档与覆盖指标\">\n    \u003cbutton type=\"button\" class=\"mini-kpi\" data-jump=\"docs\" style=\"--c:var(--doc-added);--soft:var(--doc-added-soft)\">\n      \u003cdiv class=\"mini-top\">\u003cspan>\u003ci class=\"dot\">\u003c/i>文档新增\u003c/span>\u003cspan class=\"mini-tag\" id=\"tag-docAdded\">—\u003c/span>\u003c/div>\n      \u003cdiv class=\"mini-val\">\u003cb id=\"val-docAdded\">—\u003c/b>\u003cspan class=\"kpi-unit\">行\u003c/span>\u003c/div>\n    \u003c/button>\n    \u003cbutton type=\"button\" class=\"mini-kpi\" data-jump=\"docs\" style=\"--c:var(--doc-mod);--soft:var(--doc-mod-soft)\">\n      \u003cdiv class=\"mini-top\">\u003cspan>\u003ci class=\"dot\">\u003c/i>文档改写\u003c/span>\u003cspan class=\"mini-tag\" id=\"tag-docModified\">—\u003c/span>\u003c/div>\n      \u003cdiv class=\"mini-val\">\u003cb id=\"val-docModified\">—\u003c/b>\u003cspan class=\"kpi-unit\">行\u003c/span>\u003c/div>\n    \u003c/button>\n    \u003cbutton type=\"button\" class=\"mini-kpi\" data-jump=\"activity\" style=\"--c:var(--files);--soft:var(--files-soft)\">\n      \u003cdiv class=\"mini-top\">\u003cspan>\u003ci class=\"dot\">\u003c/i>文件数\u003c/span>\u003cspan class=\"mini-tag\" id=\"tag-files\">—\u003c/span>\u003c/div>\n      \u003cdiv class=\"mini-val\">\u003cb id=\"val-files\">—\u003c/b>\u003cspan class=\"kpi-unit\">个\u003c/span>\u003c/div>\n    \u003c/button>\n    \u003cbutton type=\"button\" class=\"mini-kpi\" data-jump=\"activity\" style=\"--c:var(--sessions);--soft:var(--sessions-soft)\">\n      \u003cdiv class=\"mini-top\">\u003cspan>\u003ci class=\"dot\">\u003c/i>会话数\u003c/span>\u003cspan class=\"mini-tag\" id=\"tag-sessions\">—\u003c/span>\u003c/div>\n      \u003cdiv class=\"mini-val\">\u003cb id=\"val-sessions\">—\u003c/b>\u003cspan class=\"kpi-unit\">次\u003c/span>\u003c/div>\n    \u003c/button>\n  \u003c/section>\n\n  \u003cdiv class=\"empty-state\" id=\"empty-state\" hidden>\n    \u003cp id=\"empty-msg\">所选周期内暂无文件编辑记录。\u003c/p>\n    \u003cbutton type=\"button\" id=\"empty-action\">查看近 30 天\u003c/button>\n  \u003c/div>\n\n  \u003csection class=\"stage-grid\" id=\"stage-grid\">\n    \u003cdiv class=\"panel\">\n      \u003cdiv class=\"panel-head\">\n        \u003ch2>每日趋势\u003c/h2>\n        \u003cdiv class=\"seg\" id=\"view-seg\" role=\"tablist\" aria-label=\"图表视图\">\n          \u003cbutton type=\"button\" data-view=\"lines\" class=\"on\">行变更\u003c/button>\n          \u003cbutton type=\"button\" data-view=\"docs\">文档产出\u003c/button>\n          \u003cbutton type=\"button\" data-view=\"activity\">文件与会话\u003c/button>\n        \u003c/div>\n      \u003c/div>\n\n      \u003cdiv class=\"legend-row\">\n        \u003cdiv class=\"legends\" id=\"chart-legends\">\u003c/div>\n        \u003cspan id=\"chart-sum\">合计 —\u003c/span>\n      \u003c/div>\n\n      \u003cdiv class=\"chart-wrap\" id=\"chart-wrap\">\n        \u003csvg id=\"chart-svg\" viewBox=\"0 0 640 256\" role=\"img\" aria-label=\"每日趋势图表\">\u003c/svg>\n        \u003cdiv class=\"chart-tip\" id=\"chart-tip\" hidden>\u003c/div>\n      \u003c/div>\n    \u003c/div>\n\n    \u003cdiv class=\"panel\">\n      \u003cdiv class=\"panel-head\">\n        \u003ch2>结构与节奏\u003c/h2>\n        \u003cspan id=\"active-ratio\" style=\"font:600 12px/1 var(--mono);color:var(--muted)\">—\u003c/span>\n      \u003c/div>\n\n      \u003cdiv class=\"insight-block\">\n        \u003cdiv class=\"insight-sub\">\u003cspan>变更构成\u003c/span>\u003cspan id=\"comp-total\">—\u003c/span>\u003c/div>\n        \u003cdiv class=\"ratio-bar\" id=\"comp-bar\">\u003c/div>\n        \u003cdiv class=\"ratio-legend\" id=\"comp-legend\">\u003c/div>\n      \u003c/div>\n\n      \u003cdiv class=\"divider\">\u003c/div>\n\n      \u003cdiv class=\"insight-block\">\n        \u003cdiv class=\"insight-sub\">\u003cspan>文档占比\u003c/span>\u003cspan id=\"doc-share-pct\">—\u003c/span>\u003c/div>\n        \u003cdiv class=\"ratio-bar\" id=\"doc-bar\">\u003c/div>\n        \u003cdiv class=\"ratio-legend\" id=\"doc-legend\">\u003c/div>\n      \u003c/div>\n\n      \u003cdiv class=\"divider\">\u003c/div>\n\n      \u003cdiv class=\"insight-block\">\n        \u003cdiv class=\"insight-sub\">\u003cspan>日活跃强度\u003c/span>\u003cspan id=\"heat-range-label\">近 7 天\u003c/span>\u003c/div>\n        \u003cdiv class=\"heat-grid compact\" id=\"heat-grid\">\u003c/div>\n        \u003cdiv class=\"heat-scale\">\n          \u003cspan>点选日期定位明细\u003c/span>\n          \u003cspan class=\"scale-dots\">少 \u003ci style=\"background:#eef2f6\">\u003c/i>\u003ci style=\"background:#c7f0e2\">\u003c/i>\u003ci style=\"background:#6fd8b9\">\u003c/i>\u003ci style=\"background:#19b086\">\u003c/i>\u003ci style=\"background:#0a7356\">\u003c/i> 多\u003c/span>\n        \u003c/div>\n      \u003c/div>\n\n      \u003cdiv class=\"highlights\">\n        \u003cdiv class=\"hl-box\">\u003cspan>峰值日\u003c/span>\u003cstrong id=\"hl-peak\">—\u003c/strong>\u003c/div>\n        \u003cdiv class=\"hl-box\">\u003cspan>单日最高文件 / 会话\u003c/span>\u003cstrong id=\"hl-max-fs\">—\u003c/strong>\u003c/div>\n      \u003c/div>\n    \u003c/div>\n  \u003c/section>\n\n  \u003csection class=\"table-panel\" id=\"table-panel\" aria-label=\"每日统计明细\">\n    \u003cdiv class=\"table-head\">\n      \u003cdiv class=\"table-left\">\n        \u003ch2>每日明细\u003c/h2>\n        \u003cbutton type=\"button\" class=\"pin-chip\" id=\"pin-chip\" hidden>\u003c/button>\n      \u003c/div>\n      \u003cdiv class=\"table-tools\">\n        \u003cbutton type=\"button\" class=\"act-btn\" id=\"active-only\">仅看活跃日\u003c/button>\n        \u003cbutton type=\"button\" class=\"act-btn\" id=\"copy-table\">复制表格\u003c/button>\n      \u003c/div>\n    \u003c/div>\n    \u003cdiv class=\"table-scroll\">\n      \u003ctable>\n        \u003cthead>\n          \u003ctr id=\"table-cols\">\n            \u003cth data-sort=\"date\" class=\"sorted\">\u003cspan class=\"th-inner\">日期\u003cspan class=\"sort-mark\">▼\u003c/span>\u003c/span>\u003c/th>\n            \u003cth data-sort=\"added\" style=\"--c:var(--added)\">\u003cspan class=\"th-inner\">\u003ci class=\"th-dot\">\u003c/i>新增\u003cspan class=\"sort-mark\">↕\u003c/span>\u003c/span>\u003c/th>\n            \u003cth data-sort=\"modified\" style=\"--c:var(--modified)\">\u003cspan class=\"th-inner\">\u003ci class=\"th-dot\">\u003c/i>改写\u003cspan class=\"sort-mark\">↕\u003c/span>\u003c/span>\u003c/th>\n            \u003cth data-sort=\"deleted\" style=\"--c:var(--deleted)\">\u003cspan class=\"th-inner\">\u003ci class=\"th-dot\">\u003c/i>删除\u003cspan class=\"sort-mark\">↕\u003c/span>\u003c/span>\u003c/th>\n            \u003cth data-sort=\"docAdded\" style=\"--c:var(--doc-added)\">\u003cspan class=\"th-inner\">\u003ci class=\"th-dot\">\u003c/i>文档新增\u003cspan class=\"sort-mark\">↕\u003c/span>\u003c/span>\u003c/th>\n            \u003cth data-sort=\"docModified\" style=\"--c:var(--doc-mod)\">\u003cspan class=\"th-inner\">\u003ci class=\"th-dot\">\u003c/i>文档改写\u003cspan class=\"sort-mark\">↕\u003c/span>\u003c/span>\u003c/th>\n            \u003cth data-sort=\"files\" style=\"--c:var(--files)\">\u003cspan class=\"th-inner\">\u003ci class=\"th-dot\">\u003c/i>文件数\u003cspan class=\"sort-mark\">↕\u003c/span>\u003c/span>\u003c/th>\n            \u003cth data-sort=\"sessions\" style=\"--c:var(--sessions)\">\u003cspan class=\"th-inner\">\u003ci class=\"th-dot\">\u003c/i>会话数\u003cspan class=\"sort-mark\">↕\u003c/span>\u003c/span>\u003c/th>\n          \u003c/tr>\n        \u003c/thead>\n        \u003ctbody id=\"table-body\">\u003c/tbody>\n        \u003ctfoot id=\"table-foot\">\u003c/tfoot>\n      \u003c/table>\n    \u003c/div>\n  \u003c/section>\n\n  \u003cfooter>\n    \u003cdiv class=\"foot-left\">\n      \u003cspan class=\"demo-tag\" id=\"demo-tag\" hidden>离线预览数据\u003c/span>\n      \u003cspan id=\"info\">正在等待文件编辑统计…\u003c/span>\n      \u003cspan>· 仅统计含差异的文本编辑，不含终端命令与外部修改\u003c/span>\n    \u003c/div>\n    \u003cspan id=\"status\">按全部会话更新\u003c/span>\n  \u003c/footer>\n\u003c/main>\n\n\u003cscript>\nconst $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)]\nconst NUM_KEYS=['added','modified','deleted','docAdded','docModified','files','sessions']\nconst COLORS={\n  added:'#0e9f76',modified:'#2563eb',deleted:'#e05246',\n  docAdded:'#0891b2',docModified:'#7c3aed',files:'#d97706',sessions:'#334155'\n}\nconst LABELS={\n  added:'新增',modified:'改写',deleted:'删除',\n  docAdded:'文档新增',docModified:'文档改写',files:'文件数',sessions:'会话数'\n}\nconst WK=['日','一','二','三','四','五','六']\n\nconst state={\n  latest:null,\n  updatedAt:null,\n  isDemo:false,\n  range:7,\n  view:'lines',\n  focusMetric:null,\n  hiddenSeries:new Set(),\n  pinnedDay:null,\n  activeOnly:false,\n  sortKey:'date',\n  sortDir:'desc',\n}\n\nconst fmt=n=>Math.round(n||0).toLocaleString('en-US')\nconst fmtCompact=n=>n>=10000?(n/10000).toFixed(1).replace(/\\.0$/,'')+'w':n>=1000?(n/1000).toFixed(1).replace(/\\.0$/,'')+'k':String(Math.round(n))\nconst pct=(a,b)=>b>0?Math.round(a*100/b)+'%':'0%'\nconst dayShort=d=>d.slice(5).replace('-','/')\nconst dayWeekday=d=>{const p=d.split('-').map(Number);return '周'+WK[new Date(p[0],p[1]-1,p[2]).getDay()]}\nconst todayKey=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}\nconst lineTotal=r=>(r.added||0)+(r.modified||0)+(r.deleted||0)\nconst anyActivity=r=>lineTotal(r)+(r.docAdded||0)+(r.docModified||0)+(r.files||0)+(r.sessions||0)>0\n\nfunction normalizeRow(raw){\n  const r={added:0,modified:0,deleted:0,docAdded:0,docModified:0,files:0,sessions:0,skipped:0}\n  if(!raw||typeof raw!=='object')return r\n  for(const k of Object.keys(r))if(Number.isFinite(raw[k]))r[k]=raw[k]\n  return r\n}\n\nfunction getAllEntries(){\n  if(!state.latest?.days)return []\n  return Object.entries(state.latest.days)\n    .sort((a,b)=>a[0].localeCompare(b[0]))\n    .map(([date,raw])=>({date,...normalizeRow(raw)}))\n}\n\nfunction getWindow(entries){\n  const cur=entries.slice(-state.range)\n  const prevEnd=Math.max(0,entries.length-state.range)\n  const prevStart=Math.max(0,prevEnd-state.range)\n  const prev=prevEnd-prevStart===state.range?entries.slice(prevStart,prevEnd):[]\n  return {cur,prev}\n}\n\nfunction sumKey(rows,k){return rows.reduce((acc,r)=>acc+(r[k]||0),0)}\n\nfunction renderSpark(svg,values,color){\n  svg.replaceChildren()\n  if(!values.length)return\n  const w=86,h=28,pad=3\n  const max=Math.max(1,...values)\n  const step=values.length>1?(w-pad*2)/(values.length-1):0\n  const pts=values.map((v,i)=>{\n    const x=values.length>1?pad+i*step:w/2\n    const y=h-pad-(v/max)*(h-pad*2)\n    return [x,y]\n  })\n  const ns='http://www.w3.org/2000/svg'\n  if(pts.length>1){\n    const area=document.createElementNS(ns,'path')\n    const d=`M ${pts[0][0].toFixed(1)} ${h} `+pts.map(p=>`L ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ')+` L ${pts[pts.length-1][0].toFixed(1)} ${h} Z`\n    area.setAttribute('d',d);area.setAttribute('fill',color);area.setAttribute('opacity','0.12')\n    const line=document.createElementNS(ns,'path')\n    line.setAttribute('d','M '+pts.map(p=>`${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' L '))\n    line.setAttribute('fill','none');line.setAttribute('stroke',color);line.setAttribute('stroke-width','1.8');line.setAttribute('stroke-linecap','round');line.setAttribute('stroke-linejoin','round')\n    svg.append(area,line)\n  }\n  const last=pts[pts.length-1]\n  const dot=document.createElementNS(ns,'circle')\n  dot.setAttribute('cx',last[0].toFixed(1));dot.setAttribute('cy',last[1].toFixed(1));dot.setAttribute('r','2.6');dot.setAttribute('fill',color)\n  svg.append(dot)\n}\n\nfunction renderDelta(el,curVal,prevVal,hasPrev){\n  el.className='delta'\n  if(!hasPrev){el.textContent='本周期';return}\n  if(prevVal===0){\n    if(curVal===0){el.textContent='持平';return}\n    el.classList.add('up');el.textContent='新增活跃';return\n  }\n  const diff=Math.round((curVal-prevVal)*100/prevVal)\n  if(diff===0){el.textContent='持平';return}\n  el.classList.add(diff>0?'up':'down')\n  el.textContent=(diff>0?'+':'')+diff+'%'\n}\n\nfunction renderKpis(cur,prev){\n  const hasPrev=prev.length===state.range&&prev.some(anyActivity)\n  const sums=Object.fromEntries(NUM_KEYS.map(k=>[k,sumKey(cur,k)]))\n  const totalLines=sums.added+sums.modified+sums.deleted\n  const daysLen=Math.max(1,cur.length)\n  const activeDays=cur.filter(anyActivity).length\n\n  $('#val-added').textContent=fmt(sums.added)\n  $('#val-modified').textContent=fmt(sums.modified)\n  $('#val-deleted').textContent=fmt(sums.deleted)\n  $('#val-docAdded').textContent=fmt(sums.docAdded)\n  $('#val-docModified').textContent=fmt(sums.docModified)\n  $('#val-files').textContent=fmt(sums.files)\n  $('#val-sessions').textContent=fmt(sums.sessions)\n\n  renderDelta($('#delta-added'),sums.added,sumKey(prev,'added'),hasPrev)\n  renderDelta($('#delta-modified'),sums.modified,sumKey(prev,'modified'),hasPrev)\n  renderDelta($('#delta-deleted'),sums.deleted,sumKey(prev,'deleted'),hasPrev)\n\n  renderSpark($('#spark-added'),cur.map(r=>r.added),COLORS.added)\n  renderSpark($('#spark-modified'),cur.map(r=>r.modified),COLORS.modified)\n  renderSpark($('#spark-deleted'),cur.map(r=>r.deleted),COLORS.deleted)\n\n  const net=sums.added-sums.deleted\n  $('#sub-added-l').textContent='净增 '+(net>0?'+':'')+fmt(net)+' 行'\n  $('#sub-added-r').textContent='日均 '+fmt(sums.added/daysLen)\n  $('#sub-modified-l').textContent='占总变更 '+pct(sums.modified,totalLines)\n  $('#sub-modified-r').textContent='日均 '+fmt(sums.modified/daysLen)\n  $('#sub-deleted-l').textContent='占总变更 '+pct(sums.deleted,totalLines)\n  $('#sub-deleted-r').textContent='日均 '+fmt(sums.deleted/daysLen)\n\n  $('#tag-docAdded').textContent=sums.added?'占新增 '+pct(sums.docAdded,sums.added):'0%'\n  $('#tag-docModified').textContent=sums.modified?'占改写 '+pct(sums.docModified,sums.modified):'0%'\n  $('#tag-files').textContent='日均 '+(sums.files/daysLen).toFixed(1).replace(/\\.0$/,'')\n  $('#tag-sessions').textContent='活跃 '+activeDays+'/'+cur.length+' 天'\n\n  $$('.kpi-card').forEach(el=>el.classList.toggle('focus',state.focusMetric===el.dataset.metric))\n  $$('.mini-kpi').forEach(el=>el.classList.toggle('focus',\n    (el.dataset.jump==='docs'&&state.view==='docs')||(el.dataset.jump==='activity'&&state.view==='activity')\n  ))\n}\n\nfunction showTooltip(row,xRatio){\n  const tip=$('#chart-tip')\n  tip.hidden=false\n  const net=row.added-row.deleted\n  tip.innerHTML=\n    `\u003cdiv class=\"tip-date\">\u003cspan>${row.date} ${dayWeekday(row.date)}\u003c/span>\u003cspan>净增 ${net>0?'+':''}${fmt(net)}\u003c/span>\u003c/div>`+\n    `\u003cdiv class=\"tip-grid\">`+\n    NUM_KEYS.map(k=>`\u003cdiv class=\"tip-item\">\u003cspan class=\"tip-k\" style=\"--c:${COLORS[k]}\">\u003ci>\u003c/i>${LABELS[k]}\u003c/span>\u003cb>${fmt(row[k])}\u003c/b>\u003c/div>`).join('')+\n    `\u003c/div>`\n  const wrap=$('#chart-wrap')\n  const wrapW=wrap.clientWidth||600\n  const tipW=tip.offsetWidth||210\n  let left=xRatio*wrapW-tipW/2\n  if(left\u003c6)left=6\n  if(left+tipW>wrapW-6)left=wrapW-tipW-6\n  tip.style.left=left+'px'\n}\n\nfunction hideTooltip(){$('#chart-tip').hidden=true}\n\nfunction renderChart(cur){\n  const svg=$('#chart-svg'),legBox=$('#chart-legends')\n  svg.replaceChildren();legBox.replaceChildren()\n  const ns='http://www.w3.org/2000/svg'\n  const mk=(tag,attrs={})=>{const el=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));return el}\n\n  let series=[]\n  if(state.view==='lines'){\n    series=['added','modified','deleted'].map(k=>({key:k,type:'bar'}))\n  }else if(state.view==='docs'){\n    series=['docAdded','docModified'].map(k=>({key:k,type:'bar'}))\n  }else{\n    series=[{key:'files',type:'bar'},{key:'sessions',type:'line'}]\n  }\n\n  for(const s of series){\n    const active=!state.hiddenSeries.has(s.key)&&(!state.focusMetric||state.view!=='lines'||state.focusMetric===s.key)\n    const btn=document.createElement('button')\n    btn.type='button'\n    btn.className='leg-chip'+(active?'':' off')\n    btn.style.setProperty('--c',COLORS[s.key])\n    btn.innerHTML=`\u003ci class=\"${s.type==='line'?'line-swatch':'swatch'}\">\u003c/i>${LABELS[s.key]}`\n    btn.onclick=()=>{\n      if(state.focusMetric&&state.view==='lines'){state.focusMetric=null}\n      if(state.hiddenSeries.has(s.key))state.hiddenSeries.delete(s.key)\n      else{\n        const visibleCount=series.filter(x=>!state.hiddenSeries.has(x.key)).length\n        if(visibleCount>1)state.hiddenSeries.add(s.key)\n      }\n      render()\n    }\n    legBox.append(btn)\n  }\n\n  const visibleSeries=series.filter(s=>!state.hiddenSeries.has(s.key)&&(!state.focusMetric||state.view!=='lines'||state.focusMetric===s.key))\n  const activeBarKeys=visibleSeries.filter(s=>s.type==='bar').map(s=>s.key)\n  const showLine=visibleSeries.some(s=>s.type==='line')\n\n  if(state.view==='lines'){\n    const t=activeBarKeys.reduce((acc,k)=>acc+sumKey(cur,k),0)\n    $('#chart-sum').textContent='所选合计 '+fmt(t)+' 行'\n  }else if(state.view==='docs'){\n    const t=activeBarKeys.reduce((acc,k)=>acc+sumKey(cur,k),0)\n    $('#chart-sum').textContent='文档增改 '+fmt(t)+' 行'\n  }else{\n    $('#chart-sum').textContent='文件 '+fmt(sumKey(cur,'files'))+' · 会话 '+fmt(sumKey(cur,'sessions'))\n  }\n\n  const wrapW=Math.max(340,Math.round($('#chart-wrap').clientWidth||640))\n  const W=wrapW,H=256,padL=40,padR=14,padT=16,padB=30\n  svg.setAttribute('viewBox',`0 0 ${W} ${H}`)\n  const plotW=W-padL-padR,plotH=H-padT-padB\n  const n=cur.length||1\n  const colW=plotW/n\n  const barW=Math.max(5,Math.min(38,colW*0.56))\n\n  const barTotals=cur.map(r=>activeBarKeys.reduce((acc,k)=>acc+(r[k]||0),0))\n  const lineVals=showLine?cur.map(r=>r.sessions||0):[]\n  const rawMax=Math.max(1,...barTotals,...lineVals)\n  const niceMax=(v=>{\n    const pow=10**Math.floor(Math.log10(v))\n    const norm=v/pow\n    const steps=[1,1.2,1.5,2,2.5,3,4,5,6,8,10]\n    const step=steps.find(s=>s>=norm)||10\n    return Math.max(4,Math.ceil(step*pow))\n  })(rawMax)\n\n  // Y gridlines\n  const ticks=4\n  for(let i=0;i\u003c=ticks;i++){\n    const ratio=i/ticks\n    const y=padT+plotH*(1-ratio)\n    const val=niceMax*ratio\n    svg.append(mk('line',{x1:padL,y1:y.toFixed(1),x2:W-padR,y2:y.toFixed(1),stroke:i===0?'#cbd5e1':'#eef2f6','stroke-width':1,'stroke-dasharray':i===0?'':'3 3'}))\n    const txt=mk('text',{x:padL-8,y:(y+3.5).toFixed(1),'text-anchor':'end',fill:'#64748b','font-size':10.5,'font-family':'ui-monospace,Menlo,monospace'})\n    txt.textContent=fmtCompact(val)\n    svg.append(txt)\n  }\n\n  // Hover guide line\n  const guide=mk('line',{x1:-10,y1:padT,x2:-10,y2:padT+plotH,stroke:'#94a3b8','stroke-width':1,'stroke-dasharray':'3 3',opacity:0})\n  svg.append(guide)\n\n  // Bars & X labels (anchor spacing to the latest date so labels never crowd)\n  const minLabelGap=48\n  const labelEvery=Math.max(1,Math.ceil(minLabelGap/colW))\n  const linePts=[]\n\n  cur.forEach((row,idx)=>{\n    const cx=padL+colW*(idx+0.5)\n    const x=cx-barW/2\n    const isPinned=state.pinnedDay===row.date\n\n    if(isPinned){\n      svg.append(mk('rect',{x:(padL+colW*idx+1).toFixed(1),y:padT,width:Math.max(2,colW-2).toFixed(1),height:plotH,rx:6,fill:'#2563eb',opacity:0.08}))\n    }\n\n    let yCursor=padT+plotH\n    activeBarKeys.forEach((k,si)=>{\n      const val=row[k]||0\n      if(!val)return\n      const h=Math.max(2,(val/niceMax)*plotH)\n      yCursor-=h\n      const isTop=si===activeBarKeys.length-1||activeBarKeys.slice(si+1).every(nk=>!(row[nk]>0))\n      const seg=mk('rect',{\n        x:x.toFixed(1),y:yCursor.toFixed(1),width:barW.toFixed(1),height:Math.max(1.5,h-(si>0?1:0)).toFixed(1),\n        rx:isTop?Math.min(4,barW/2):1,fill:COLORS[k],\n        opacity:state.pinnedDay&&!isPinned?0.45:0.94\n      })\n      svg.append(seg)\n    })\n\n    if(showLine){\n      const ly=padT+plotH-((row.sessions||0)/niceMax)*plotH\n      linePts.push([cx,ly,row])\n    }\n\n    if((n-1-idx)%labelEvery===0){\n      const lx=mk('text',{\n        x:cx.toFixed(1),y:H-10,'text-anchor':'middle',\n        fill:isPinned?'#0f172a':'#64748b','font-size':10.5,'font-weight':isPinned?700:500,\n        'font-family':'ui-monospace,Menlo,monospace'\n      })\n      lx.textContent=dayShort(row.date)\n      svg.append(lx)\n    }\n\n    // Interactive column hit area\n    const hit=mk('rect',{x:(padL+colW*idx).toFixed(1),y:padT,width:colW.toFixed(1),height:plotH+padB,fill:'transparent',style:'cursor:pointer'})\n    hit.addEventListener('mouseenter',()=>{\n      guide.setAttribute('x1',cx.toFixed(1));guide.setAttribute('x2',cx.toFixed(1));guide.setAttribute('opacity','0.7')\n      showTooltip(row,cx/W)\n    })\n    hit.addEventListener('mouseleave',()=>{\n      guide.setAttribute('opacity','0');hideTooltip()\n    })\n    hit.addEventListener('click',()=>{\n      state.pinnedDay=state.pinnedDay===row.date?null:row.date\n      render()\n    })\n    svg.append(hit)\n  })\n\n  if(showLine&&linePts.length){\n    if(linePts.length>1){\n      const path=mk('path',{\n        d:'M '+linePts.map(p=>`${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' L '),\n        fill:'none',stroke:COLORS.sessions,'stroke-width':2.2,'stroke-linecap':'round','stroke-linejoin':'round','pointer-events':'none'\n      })\n      svg.append(path)\n    }\n    linePts.forEach(([cx,cy,row])=>{\n      const dot=mk('circle',{\n        cx:cx.toFixed(1),cy:cy.toFixed(1),r:state.pinnedDay===row.date?4.8:3.4,\n        fill:'#ffffff',stroke:COLORS.sessions,'stroke-width':2,'pointer-events':'none'\n      })\n      svg.append(dot)\n    })\n  }\n}\n\nfunction renderInsights(cur){\n  const added=sumKey(cur,'added'),modified=sumKey(cur,'modified'),deleted=sumKey(cur,'deleted')\n  const totalLines=added+modified+deleted\n  const docAdded=sumKey(cur,'docAdded'),docModified=sumKey(cur,'docModified')\n  const docTotal=docAdded+docModified\n  const addModTotal=added+modified\n  const activeDays=cur.filter(anyActivity).length\n\n  $('#active-ratio').textContent=`活跃 ${activeDays}/${cur.length} 天`\n  $('#comp-total').textContent=fmt(totalLines)+' 行'\n  const compBar=$('#comp-bar'),compLeg=$('#comp-legend')\n  compBar.replaceChildren();compLeg.replaceChildren()\n  const parts=[\n    {key:'added',val:added,color:COLORS.added},\n    {key:'modified',val:modified,color:COLORS.modified},\n    {key:'deleted',val:deleted,color:COLORS.deleted},\n  ]\n  for(const p of parts){\n    const w=totalLines>0?(p.val*100/totalLines):0\n    if(w>0){\n      const seg=document.createElement('span')\n      seg.style.width=Math.max(2,w).toFixed(1)+'%'\n      seg.style.background=p.color\n      compBar.append(seg)\n    }\n    const item=document.createElement('span')\n    item.style.setProperty('--c',p.color)\n    item.innerHTML=`\u003ci>\u003c/i>${LABELS[p.key]} ${pct(p.val,totalLines)}`\n    compLeg.append(item)\n  }\n\n  $('#doc-share-pct').textContent=pct(docTotal,addModTotal)\n  const docBar=$('#doc-bar'),docLeg=$('#doc-legend')\n  docBar.replaceChildren();docLeg.replaceChildren()\n  if(addModTotal>0){\n    if(docAdded>0){const s=document.createElement('span');s.style.width=Math.max(2,docAdded*100/addModTotal).toFixed(1)+'%';s.style.background=COLORS.docAdded;docBar.append(s)}\n    if(docModified>0){const s=document.createElement('span');s.style.width=Math.max(2,docModified*100/addModTotal).toFixed(1)+'%';s.style.background=COLORS.docModified;docBar.append(s)}\n  }\n  docLeg.innerHTML=\n    `\u003cspan style=\"--c:${COLORS.docAdded}\">\u003ci>\u003c/i>文档新增 ${fmt(docAdded)}\u003c/span>`+\n    `\u003cspan style=\"--c:${COLORS.docModified}\">\u003ci>\u003c/i>文档改写 ${fmt(docModified)}\u003c/span>`\n\n  // Activity heatmap\n  $('#heat-range-label').textContent=state.range===1?'今天':`近 ${state.range} 天`\n  const grid=$('#heat-grid')\n  grid.replaceChildren()\n  grid.className='heat-grid'+(cur.length\u003c=14?' compact':'')\n  const maxTot=Math.max(1,...cur.map(lineTotal))\n  for(const row of cur){\n    const t=lineTotal(row)\n    const lv=t===0?0:t\u003c=maxTot*0.25?1:t\u003c=maxTot*0.5?2:t\u003c=maxTot*0.78?3:4\n    const cell=document.createElement('button')\n    cell.type='button'\n    cell.className='heat-cell'+(lv?' lv'+lv:'')+(state.pinnedDay===row.date?' sel':'')\n    cell.title=`${row.date} ${dayWeekday(row.date)} · 变更 ${fmt(t)} 行 · 文档 ${fmt(row.docAdded+row.docModified)} 行 · ${row.files} 文件 · ${row.sessions} 会话`\n    cell.onclick=()=>{state.pinnedDay=state.pinnedDay===row.date?null:row.date;render()}\n    grid.append(cell)\n  }\n\n  const peakRow=[...cur].sort((a,b)=>lineTotal(b)-lineTotal(a))[0]\n  $('#hl-peak').textContent=peakRow&&lineTotal(peakRow)>0?`${dayShort(peakRow.date)} · ${fmt(lineTotal(peakRow))} 行`:'暂无'\n  const maxFiles=Math.max(0,...cur.map(r=>r.files))\n  const maxSessions=Math.max(0,...cur.map(r=>r.sessions))\n  $('#hl-max-fs').textContent=maxFiles||maxSessions?`${fmt(maxFiles)} 文件 / ${fmt(maxSessions)} 会话`:'暂无'\n}\n\nfunction renderTable(cur){\n  const tbody=$('#table-body'),tfoot=$('#table-foot')\n  tbody.replaceChildren();tfoot.replaceChildren()\n\n  const pinChip=$('#pin-chip')\n  if(state.pinnedDay){\n    pinChip.hidden=false\n    pinChip.textContent=`已定位 ${state.pinnedDay} ×`\n  }else pinChip.hidden=true\n\n  $('#active-only').classList.toggle('on',state.activeOnly)\n\n  const maxByCol=Object.fromEntries(NUM_KEYS.map(k=>[k,Math.max(1,...cur.map(r=>r[k]||0))]))\n  const peakRow=[...cur].sort((a,b)=>lineTotal(b)-lineTotal(a))[0]\n  const peakDate=peakRow&&lineTotal(peakRow)>0?peakRow.date:null\n  const today=todayKey()\n\n  let rows=state.activeOnly?cur.filter(anyActivity):[...cur]\n  rows.sort((a,b)=>{\n    const k=state.sortKey\n    const cmp=k==='date'?a.date.localeCompare(b.date):(a[k]-b[k])||(a.date.localeCompare(b.date))\n    return state.sortDir==='asc'?cmp:-cmp\n  })\n\n  // Update header sort indicators\n  $$('#table-cols th').forEach(th=>{\n    const isMe=th.dataset.sort===state.sortKey\n    th.classList.toggle('sorted',isMe)\n    th.querySelector('.sort-mark').textContent=isMe?(state.sortDir==='asc'?'▲':'▼'):'↕'\n  })\n\n  if(!rows.length){\n    const tr=document.createElement('tr')\n    const td=document.createElement('td')\n    td.colSpan=8;td.style.textAlign='center';td.style.color='var(--muted)';td.style.padding='22px'\n    td.textContent='当前筛选条件下无活跃日期'\n    tr.append(td);tbody.append(tr)\n  }else{\n    for(const row of rows){\n      const tr=document.createElement('tr')\n      const idle=!anyActivity(row)\n      if(idle)tr.classList.add('idle')\n      if(state.pinnedDay===row.date)tr.classList.add('selected')\n      tr.onclick=()=>{state.pinnedDay=state.pinnedDay===row.date?null:row.date;render()}\n\n      const dateTd=document.createElement('td')\n      dateTd.innerHTML=\n        `\u003cspan class=\"date-cell\">\u003cspan>${row.date}\u003c/span>\u003cspan class=\"wk\">${dayWeekday(row.date)}\u003c/span>`+\n        (row.date===today?'\u003cspan class=\"today-badge\">今天\u003c/span>':'')+\n        (row.date===peakDate?'\u003ci class=\"peak-dot\" title=\"周期峰值日\">\u003c/i>':'')+\n        `\u003c/span>`\n      tr.append(dateTd)\n\n      for(const k of NUM_KEYS){\n        const val=row[k]||0\n        const td=document.createElement('td')\n        if(val===0){\n          td.innerHTML='\u003cspan class=\"num-cell zero\">0\u003c/span>'\n        }else{\n          const w=Math.max(8,Math.round(val*100/maxByCol[k]))\n          td.innerHTML=`\u003cspan class=\"num-cell\" style=\"--c:${COLORS[k]}\">\u003cspan>${fmt(val)}\u003c/span>\u003cspan class=\"num-bar\">\u003ci style=\"width:${w}%\">\u003c/i>\u003c/span>\u003c/span>`\n        }\n        tr.append(td)\n      }\n      tbody.append(tr)\n    }\n  }\n\n  // Totals & Daily Average footer\n  const totalTr=document.createElement('tr')\n  totalTr.innerHTML=`\u003ctd>合计（${rows.length} 天）\u003c/td>`+NUM_KEYS.map(k=>`\u003ctd>${fmt(sumKey(rows,k))}\u003c/td>`).join('')\n  tfoot.append(totalTr)\n\n  if(rows.length>1){\n    const avgTr=document.createElement('tr')\n    avgTr.className='avg-row'\n    avgTr.innerHTML=`\u003ctd>日均\u003c/td>`+NUM_KEYS.map(k=>{\n      const v=sumKey(rows,k)/rows.length\n      return `\u003ctd>${v>=10?fmt(v):v.toFixed(1).replace(/\\.0$/,'')}\u003c/td>`\n    }).join('')\n    tfoot.append(avgTr)\n  }\n}\n\nfunction render(){\n  if(!state.latest)return\n  const {count=0,reported=0}=state.latest\n  const entries=getAllEntries()\n  const {cur,prev}=getWindow(entries)\n\n  if(state.pinnedDay&&!cur.some(r=>r.date===state.pinnedDay))state.pinnedDay=null\n\n  $$('#range-seg button').forEach(b=>b.classList.toggle('on',Number(b.dataset.range)===state.range))\n  $$('#view-seg button').forEach(b=>b.classList.toggle('on',b.dataset.view===state.view))\n\n  renderKpis(cur,prev)\n\n  const hasData=reported>0&&cur.some(anyActivity)\n  const empty=$('#empty-state'),stage=$('#stage-grid'),table=$('#table-panel')\n  if(!hasData){\n    empty.hidden=false;stage.hidden=true;table.hidden=true\n    const act=$('#empty-action')\n    if(!reported){\n      $('#empty-msg').textContent='暂未采集到未归档会话的文件编辑记录。'\n      act.textContent='了解统计口径'\n      act.onclick=()=>$('#info-btn').click()\n    }else if(state.range\u003c30){\n      $('#empty-msg').textContent=`最近 ${state.range} 天内暂无文件编辑记录。`\n      act.textContent='查看近 30 天'\n      act.onclick=()=>{state.range=30;render()}\n    }else{\n      $('#empty-msg').textContent='近 30 天内暂无文件编辑记录。'\n      act.textContent='切回近 7 天'\n      act.onclick=()=>{state.range=7;render()}\n    }\n  }else{\n    empty.hidden=true;stage.hidden=false;table.hidden=false\n    renderChart(cur)\n    renderInsights(cur)\n    renderTable(cur)\n  }\n\n  $('#demo-tag').hidden=!state.isDemo\n  const skipped=sumKey(cur,'skipped')\n  $('#info').textContent=reported\n    ?`已汇总 ${reported} / ${count} 个会话`+(skipped?` · ${skipped} 项差异未计入`:'')\n    :'暂无可用会话摘要'\n  $('#status').textContent=state.updatedAt\n    ?'更新于 '+new Date(state.updatedAt).toLocaleTimeString('zh-CN',{hour12:false})\n    :'按全部会话更新'\n}\n\nfunction buildDelimited(sep){\n  const entries=getWindow(getAllEntries()).cur\n  const rows=state.activeOnly?entries.filter(anyActivity):entries\n  const header=['日期','新增','改写','删除','文档新增','文档改写','文件数','会话数']\n  const lines=[header.join(sep)]\n  for(const r of [...rows].reverse()){\n    lines.push([r.date,r.added,r.modified,r.deleted,r.docAdded,r.docModified,r.files,r.sessions].join(sep))\n  }\n  return lines.join('\\n')\n}\n\n// Event bindings\n$('#range-seg').addEventListener('click',e=>{\n  const btn=e.target.closest('button[data-range]')\n  if(!btn)return\n  state.range=Number(btn.dataset.range)\n  render()\n})\n\n$('#view-seg').addEventListener('click',e=>{\n  const btn=e.target.closest('button[data-view]')\n  if(!btn)return\n  state.view=btn.dataset.view\n  state.focusMetric=null\n  state.hiddenSeries.clear()\n  render()\n})\n\n$$('.kpi-card').forEach(card=>{\n  card.addEventListener('click',()=>{\n    const m=card.dataset.metric\n    state.view='lines'\n    state.hiddenSeries.clear()\n    state.focusMetric=state.focusMetric===m?null:m\n    render()\n  })\n})\n\n$$('.mini-kpi').forEach(tile=>{\n  tile.addEventListener('click',()=>{\n    state.view=tile.dataset.jump\n    state.focusMetric=null\n    state.hiddenSeries.clear()\n    render()\n  })\n})\n\n$('#table-cols').addEventListener('click',e=>{\n  const th=e.target.closest('th[data-sort]')\n  if(!th)return\n  const k=th.dataset.sort\n  if(state.sortKey===k)state.sortDir=state.sortDir==='desc'?'asc':'desc'\n  else{state.sortKey=k;state.sortDir='desc'}\n  render()\n})\n\n$('#active-only').addEventListener('click',()=>{state.activeOnly=!state.activeOnly;render()})\n$('#pin-chip').addEventListener('click',()=>{state.pinnedDay=null;render()})\n\nconst infoBtn=$('#info-btn'),infoPop=$('#info-pop')\ninfoBtn.addEventListener('click',e=>{\n  e.stopPropagation()\n  const open=infoPop.hidden\n  infoPop.hidden=!open\n  infoBtn.setAttribute('aria-expanded',String(open))\n})\ndocument.addEventListener('click',e=>{\n  if(!infoPop.hidden&&!infoPop.contains(e.target)&&e.target!==infoBtn){\n    infoPop.hidden=true;infoBtn.setAttribute('aria-expanded','false')\n  }\n})\n\n$('#copy-table').addEventListener('click',async ()=>{\n  const btn=$('#copy-table')\n  const tsv=buildDelimited('\\t')\n  try{\n    if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(tsv)\n    else throw Error('no-clipboard')\n    btn.textContent='已复制'\n  }catch{\n    const ta=document.createElement('textarea')\n    ta.value=tsv;ta.style.position='fixed';ta.style.opacity='0'\n    document.body.append(ta);ta.select();document.execCommand('copy');ta.remove()\n    btn.textContent='已复制'\n  }\n  setTimeout(()=>{btn.textContent='复制表格'},1600)\n})\n\n$('#export-csv').addEventListener('click',()=>{\n  const csv='\\uFEFF'+buildDelimited(',')\n  const blob=new Blob([csv],{type:'text/csv;charset=utf-8'})\n  const a=document.createElement('a')\n  a.href=URL.createObjectURL(blob)\n  a.download=`工作统计-近${state.range}天-${todayKey()}.csv`\n  a.click()\n  setTimeout(()=>URL.revokeObjectURL(a.href),1000)\n})\n\n// Standalone local preview fallback (only when opened directly outside DSH LivePage)\nfunction buildDemoPayload(){\n  const days={},now=new Date()\n  const pattern=[\n    [286,74,38,92,28,11,4],[194,52,21,64,19,8,3],[418,112,63,148,42,15,6],\n    [126,34,15,44,12,6,2],[0,0,0,0,0,0,0],[352,88,47,120,31,13,5],[245,61,29,76,22,9,4]\n  ]\n  for(let i=29;i>=0;i--){\n    const d=new Date(now);d.setDate(d.getDate()-i)\n    const k=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')\n    const base=pattern[(29-i)%pattern.length]\n    const wave=0.72+((i*37)%10)*0.07\n    const idle=base[0]===0&&i>2\n    days[k]=idle\n      ?{added:0,modified:0,deleted:0,docAdded:0,docModified:0,files:0,sessions:0,skipped:0}\n      :{\n        added:Math.round(base[0]*wave),\n        modified:Math.round(base[1]*wave),\n        deleted:Math.round(base[2]*wave),\n        docAdded:Math.round(base[3]*wave),\n        docModified:Math.round(base[4]*wave),\n        files:Math.max(1,Math.round(base[5]*wave)),\n        sessions:Math.max(1,Math.round(base[6]*Math.min(1.15,wave))),\n        skipped:0,\n      }\n  }\n  return {count:18,reported:18,days}\n}\n\nlet resizeTimer=null\nwindow.addEventListener('resize',()=>{\n  clearTimeout(resizeTimer)\n  resizeTimer=setTimeout(()=>{if(state.latest)render()},80)\n})\n\nif(window.LivePage&&typeof window.LivePage.subscribe==='function'){\n  window.LivePage.subscribe((data,at)=>{\n    state.isDemo=false\n    state.latest=data\n    state.updatedAt=at||Date.now()\n    render()\n  })\n}else{\n  state.isDemo=true\n  state.latest=buildDemoPayload()\n  state.updatedAt=Date.now()\n  render()\n}\n\u003c/script>\n\u003c/body>\n\u003c/html>\n"
const fileLimits={
  "htmlBytes": 10485760,
  "viewBytes": 12582912,
  "rasterUrlBytes": 8388608,
  "renderedBytes": 14680064
}

const sampleCover="\u003csvg xmlns=\"http://www.w3.org/2000/svg\" width=\"100%\" height=\"100vh\" viewBox=\"0 0 700 390\" preserveAspectRatio=\"xMidYMid slice\">\n\u003cdefs>\n\u003clinearGradient id=\"bg\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\">\n\u003cstop offset=\"0%\" stop-color=\"#0f172a\"/>\n\u003cstop offset=\"100%\" stop-color=\"#1b2a4a\"/>\n\u003c/linearGradient>\n\u003cfilter id=\"cardSh\" x=\"-15%\" y=\"-15%\" width=\"140%\" height=\"140%\">\n\u003cfeDropShadow dx=\"0\" dy=\"14\" stdDeviation=\"14\" flood-color=\"#060b16\" flood-opacity=\"0.38\"/>\n\u003c/filter>\n\u003c/defs>\n\u003crect width=\"700\" height=\"390\" fill=\"url(#bg)\"/>\n\u003cg opacity=\".09\" stroke=\"#94a3b8\" stroke-width=\"1\">\n\u003cpath d=\"M0 90h700M0 180h700M0 270h700M140 0v390M280 0v390M420 0v390M560 0v390\"/>\n\u003c/g>\n\u003cg transform=\"translate(46,112)\" font-family=\"-apple-system,'PingFang SC','Microsoft YaHei',system-ui,sans-serif\">\n\u003crect x=\"0\" y=\"-34\" width=\"136\" height=\"24\" rx=\"12\" fill=\"rgba(14,159,118,.2)\" stroke=\"rgba(14,159,118,.45)\"/>\n\u003ccircle cx=\"15\" cy=\"-22\" r=\"4\" fill=\"#18c493\"/>\n\u003ctext x=\"27\" y=\"-17.5\" font-size=\"12\" font-weight=\"600\" fill=\"#8df0d2\">DSH · 全部会话\u003c/text>\n\u003ctext y=\"38\" font-size=\"46\" font-weight=\"700\" letter-spacing=\"-1\" fill=\"#ffffff\">工作统计\u003c/text>\n\u003ctext y=\"84\" font-size=\"18.5\" fill=\"#b8c9e6\">全部未归档会话的文件编辑统计\u003c/text>\n\u003cg transform=\"translate(0,118)\" font-size=\"12\" font-weight=\"600\">\n\u003crect width=\"84\" height=\"27\" rx=\"13.5\" fill=\"rgba(14,159,118,.22)\"/>\n\u003ctext x=\"42\" y=\"18\" text-anchor=\"middle\" fill=\"#6ee7c8\">增 / 改 / 删\u003c/text>\n\u003crect x=\"92\" width=\"76\" height=\"27\" rx=\"13.5\" fill=\"rgba(8,145,178,.24)\"/>\n\u003ctext x=\"130\" y=\"18\" text-anchor=\"middle\" fill=\"#7dd3fc\">文档产出\u003c/text>\n\u003crect x=\"176\" width=\"82\" height=\"27\" rx=\"13.5\" fill=\"rgba(217,119,6,.24)\"/>\n\u003ctext x=\"217\" y=\"18\" text-anchor=\"middle\" fill=\"#fcd34d\">文件 / 会话\u003c/text>\n\u003c/g>\n\u003c/g>\n\u003cg transform=\"translate(382,46)\" filter=\"url(#cardSh)\">\n\u003crect width=\"276\" height=\"296\" rx=\"16\" fill=\"#ffffff\"/>\n\u003crect x=\"16\" y=\"16\" width=\"76\" height=\"46\" rx=\"9\" fill=\"#f8fafc\" stroke=\"#e2e8f0\"/>\n\u003ccircle cx=\"27\" cy=\"30\" r=\"3.5\" fill=\"#0e9f76\"/>\n\u003crect x=\"35\" y=\"27\" width=\"32\" height=\"6\" rx=\"3\" fill=\"#94a3b8\" opacity=\".6\"/>\n\u003crect x=\"24\" y=\"42\" width=\"44\" height=\"10\" rx=\"4\" fill=\"#0f172a\"/>\n\u003crect x=\"100\" y=\"16\" width=\"76\" height=\"46\" rx=\"9\" fill=\"#f8fafc\" stroke=\"#e2e8f0\"/>\n\u003ccircle cx=\"111\" cy=\"30\" r=\"3.5\" fill=\"#2563eb\"/>\n\u003crect x=\"119\" y=\"27\" width=\"32\" height=\"6\" rx=\"3\" fill=\"#94a3b8\" opacity=\".6\"/>\n\u003crect x=\"108\" y=\"42\" width=\"38\" height=\"10\" rx=\"4\" fill=\"#0f172a\"/>\n\u003crect x=\"184\" y=\"16\" width=\"76\" height=\"46\" rx=\"9\" fill=\"#f8fafc\" stroke=\"#e2e8f0\"/>\n\u003ccircle cx=\"195\" cy=\"30\" r=\"3.5\" fill=\"#e05246\"/>\n\u003crect x=\"203\" y=\"27\" width=\"32\" height=\"6\" rx=\"3\" fill=\"#94a3b8\" opacity=\".6\"/>\n\u003crect x=\"192\" y=\"42\" width=\"32\" height=\"10\" rx=\"4\" fill=\"#0f172a\"/>\n\u003c!-- Secondary doc/file/session pill strip -->\n\u003crect x=\"16\" y=\"72\" width=\"244\" height=\"26\" rx=\"7\" fill=\"#f1f5f9\"/>\n\u003ccircle cx=\"30\" cy=\"85\" r=\"3\" fill=\"#0891b2\"/>\u003crect x=\"38\" y=\"82\" width=\"36\" height=\"6\" rx=\"3\" fill=\"#64748b\"/>\n\u003ccircle cx=\"94\" cy=\"85\" r=\"3\" fill=\"#7c3aed\"/>\u003crect x=\"102\" y=\"82\" width=\"36\" height=\"6\" rx=\"3\" fill=\"#64748b\"/>\n\u003ccircle cx=\"158\" cy=\"85\" r=\"3\" fill=\"#d97706\"/>\u003crect x=\"166\" y=\"82\" width=\"28\" height=\"6\" rx=\"3\" fill=\"#64748b\"/>\n\u003ccircle cx=\"212\" cy=\"85\" r=\"3\" fill=\"#334155\"/>\u003crect x=\"220\" y=\"82\" width=\"28\" height=\"6\" rx=\"3\" fill=\"#64748b\"/>\n\u003c!-- Stacked bar chart -->\n\u003cg stroke=\"#eef2f6\" stroke-width=\"1\">\n\u003cline x1=\"20\" y1=\"124\" x2=\"256\" y2=\"124\"/>\n\u003cline x1=\"20\" y1=\"156\" x2=\"256\" y2=\"156\"/>\n\u003cline x1=\"20\" y1=\"188\" x2=\"256\" y2=\"188\"/>\n\u003cline x1=\"20\" y1=\"220\" x2=\"256\" y2=\"220\" stroke=\"#cbd5e1\"/>\n\u003c/g>\n\u003cg>\n\u003crect x=\"28\" y=\"176\" width=\"22\" height=\"44\" rx=\"3\" fill=\"#0e9f76\"/>\n\u003crect x=\"28\" y=\"160\" width=\"22\" height=\"14\" rx=\"2\" fill=\"#2563eb\"/>\n\u003crect x=\"28\" y=\"150\" width=\"22\" height=\"8\" rx=\"3\" fill=\"#e05246\"/>\n\u003crect x=\"64\" y=\"162\" width=\"22\" height=\"58\" rx=\"3\" fill=\"#0e9f76\"/>\n\u003crect x=\"64\" y=\"144\" width=\"22\" height=\"16\" rx=\"2\" fill=\"#2563eb\"/>\n\u003crect x=\"64\" y=\"136\" width=\"22\" height=\"6\" rx=\"3\" fill=\"#e05246\"/>\n\u003crect x=\"100\" y=\"188\" width=\"22\" height=\"32\" rx=\"3\" fill=\"#0e9f76\"/>\n\u003crect x=\"100\" y=\"175\" width=\"22\" height=\"11\" rx=\"2\" fill=\"#2563eb\"/>\n\u003crect x=\"136\" y=\"144\" width=\"22\" height=\"76\" rx=\"3\" fill=\"#0e9f76\"/>\n\u003crect x=\"136\" y=\"124\" width=\"22\" height=\"18\" rx=\"2\" fill=\"#2563eb\"/>\n\u003crect x=\"136\" y=\"114\" width=\"22\" height=\"8\" rx=\"3\" fill=\"#e05246\"/>\n\u003crect x=\"172\" y=\"166\" width=\"22\" height=\"54\" rx=\"3\" fill=\"#0e9f76\"/>\n\u003crect x=\"172\" y=\"150\" width=\"22\" height=\"14\" rx=\"2\" fill=\"#2563eb\"/>\n\u003crect x=\"172\" y=\"140\" width=\"22\" height=\"8\" rx=\"3\" fill=\"#e05246\"/>\n\u003crect x=\"208\" y=\"152\" width=\"22\" height=\"68\" rx=\"3\" fill=\"#0e9f76\"/>\n\u003crect x=\"208\" y=\"132\" width=\"22\" height=\"18\" rx=\"2\" fill=\"#2563eb\"/>\n\u003crect x=\"208\" y=\"124\" width=\"22\" height=\"6\" rx=\"3\" fill=\"#e05246\"/>\n\u003c/g>\n\u003c!-- Mini table preview rows -->\n\u003cg fill=\"#e2e8f0\">\n\u003crect x=\"20\" y=\"238\" width=\"236\" height=\"10\" rx=\"3\" fill=\"#f1f5f9\"/>\n\u003crect x=\"20\" y=\"256\" width=\"54\" height=\"7\" rx=\"3\" fill=\"#94a3b8\"/>\n\u003crect x=\"92\" y=\"256\" width=\"32\" height=\"7\" rx=\"3\" fill=\"#0e9f76\" opacity=\".65\"/>\n\u003crect x=\"136\" y=\"256\" width=\"26\" height=\"7\" rx=\"3\" fill=\"#2563eb\" opacity=\".65\"/>\n\u003crect x=\"174\" y=\"256\" width=\"30\" height=\"7\" rx=\"3\" fill=\"#0891b2\" opacity=\".65\"/>\n\u003crect x=\"216\" y=\"256\" width=\"36\" height=\"7\" rx=\"3\" fill=\"#d97706\" opacity=\".65\"/>\n\u003crect x=\"20\" y=\"272\" width=\"54\" height=\"7\" rx=\"3\" fill=\"#cbd5e1\"/>\n\u003crect x=\"92\" y=\"272\" width=\"44\" height=\"7\" rx=\"3\" fill=\"#0e9f76\" opacity=\".45\"/>\n\u003crect x=\"148\" y=\"272\" width=\"20\" height=\"7\" rx=\"3\" fill=\"#7c3aed\" opacity=\".55\"/>\n\u003crect x=\"180\" y=\"272\" width=\"24\" height=\"7\" rx=\"3\" fill=\"#d97706\" opacity=\".45\"/>\n\u003crect x=\"216\" y=\"272\" width=\"30\" height=\"7\" rx=\"3\" fill=\"#334155\" opacity=\".45\"/>\n\u003c/g>\n\u003c/g>\n\u003c/svg>\n"
const guideHTML="\u003c!doctype html>\n\u003chtml lang=\"zh-CN\">\n\u003chead>\n\u003cmeta charset=\"utf-8\">\n\u003cmeta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n\u003ctitle>活页使用指南\u003c/title>\n\u003cstyle>\n  :root {\n    --paper: #faf9f6;\n    --sheet: #ffffff;\n    --well: #f2efe9;\n    --well-hover: #eae5dc;\n    --ink: #161a23;\n    --ink-2: #434c5c;\n    --muted: #6f7888;\n    --line: #e6e2da;\n    --line-strong: #d0cabf;\n    --blue: #2354d1;\n    --blue-soft: #edf2fe;\n    --jade: #0c7e6a;\n    --jade-soft: #e6f4f0;\n    --amber: #9b5208;\n    --amber-soft: #fdf3e4;\n    --mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;\n    --sans: -apple-system, BlinkMacSystemFont, \"PingFang SC\", \"Hiragino Sans GB\", \"Microsoft YaHei\", sans-serif;\n  }\n  * { box-sizing: border-box; }\n  html { scroll-behavior: smooth; }\n  body {\n    margin: 0;\n    background: var(--paper);\n    color: var(--ink);\n    font: 14.5px/1.68 var(--sans);\n    -webkit-font-smoothing: antialiased;\n  }\n\n  /* Two-Column Editorial Binder Layout (No nested outer card box) */\n  .layout {\n    max-width: 1120px;\n    margin: 0 auto;\n    padding: 0 28px;\n    display: grid;\n    grid-template-columns: 184px minmax(0, 1fr);\n    gap: 44px;\n    align-items: start;\n  }\n\n  /* Left Sticky Binder Spine */\n  .spine {\n    position: sticky;\n    top: 0;\n    min-width: 0;\n    padding: 34px 18px 28px 0;\n    border-right: 1px solid var(--line);\n    min-height: 100vh;\n    display: flex;\n    flex-direction: column;\n    gap: 24px;\n  }\n  .spine-brand {\n    display: flex;\n    align-items: center;\n    gap: 8px;\n    font: 700 12px/1 var(--mono);\n    letter-spacing: .08em;\n    color: var(--jade);\n  }\n  .spine-brand i {\n    width: 8px;\n    height: 8px;\n    border-radius: 50%;\n    background: var(--jade);\n    display: block;\n  }\n  .spine-nav {\n    display: flex;\n    flex-direction: column;\n    gap: 4px;\n  }\n  .spine-nav a {\n    position: relative;\n    display: flex;\n    align-items: center;\n    padding: 7px 12px;\n    border-radius: 8px;\n    text-decoration: none;\n    color: var(--muted);\n    font-size: 13.5px;\n    font-weight: 500;\n    transition: background-color .14s, color .14s;\n  }\n  .spine-nav a:hover { background: var(--well); color: var(--ink); }\n  .spine-nav a.active {\n    background: var(--sheet);\n    color: var(--ink);\n    font-weight: 600;\n    box-shadow: 0 1px 3px rgba(22, 26, 35, .07), inset 0 0 0 1px var(--line);\n  }\n  .spine-nav a.active::before {\n    content: \"\";\n    position: absolute;\n    left: 0;\n    top: 7px;\n    bottom: 7px;\n    width: 3px;\n    border-radius: 0 3px 3px 0;\n    background: var(--blue);\n  }\n\n  .spine-rings {\n    margin-top: auto;\n    padding-top: 20px;\n    border-top: 1px solid var(--line);\n    display: flex;\n    flex-direction: column;\n    gap: 6px;\n    font-size: 12px;\n    color: var(--muted);\n  }\n  .spine-rings code {\n    font-family: var(--mono);\n    font-size: 11.5px;\n    color: var(--ink-2);\n    background: var(--well);\n    padding: 3px 6px;\n    border-radius: 6px;\n    width: fit-content;\n  }\n\n  /* Main Reading Column */\n  .content {\n    min-width: 0;\n    padding: 36px 0 56px;\n    max-width: 840px;\n  }\n\n  /* Hero: Tight Typography + Interactive Loose-Leaf Specimen */\n  .hero {\n    padding-bottom: 40px;\n    border-bottom: 1px solid var(--line);\n    scroll-margin-top: 68px;\n  }\n  .hero-head {\n    display: flex;\n    align-items: flex-end;\n    justify-content: space-between;\n    gap: 20px;\n    margin-bottom: 24px;\n    flex-wrap: wrap;\n  }\n  .hero h1 {\n    margin: 0 0 10px;\n    font-size: clamp(28px, 3.8vw, 38px);\n    font-weight: 760;\n    letter-spacing: -.035em;\n    line-height: 1.15;\n  }\n  .hero-lead {\n    margin: 0;\n    max-width: 560px;\n    font-size: 15px;\n    color: var(--ink-2);\n    line-height: 1.68;\n  }\n  .cmd-pill {\n    display: inline-flex;\n    align-items: center;\n    gap: 8px;\n    padding: 8px 13px;\n    border-radius: 999px;\n    background: var(--sheet);\n    border: 1px solid var(--line);\n    font-size: 12.5px;\n    color: var(--muted);\n    box-shadow: 0 2px 8px rgba(22, 26, 35, .04);\n    white-space: nowrap;\n  }\n  .cmd-pill code {\n    font-family: var(--mono);\n    font-weight: 600;\n    color: var(--blue);\n  }\n\n  /* Specimen Deck: Real Loose-Leaf Paper Tabs */\n  .specimen {\n    position: relative;\n  }\n  .specimen-bar {\n    display: flex;\n    align-items: flex-end;\n    justify-content: space-between;\n    gap: 12px;\n    padding: 0 8px;\n    flex-wrap: wrap;\n  }\n  .stage-tabs {\n    display: flex;\n    gap: 4px;\n    flex-wrap: wrap;\n  }\n  .stage-tabs button {\n    position: relative;\n    border: 1px solid transparent;\n    border-bottom: 0;\n    background: transparent;\n    color: var(--muted);\n    font: 500 13px/1.2 var(--sans);\n    padding: 9px 15px 10px;\n    border-radius: 10px 10px 0 0;\n    cursor: pointer;\n    transition: color .15s, background-color .15s;\n  }\n  .stage-tabs button:hover { color: var(--ink); background: rgba(255, 255, 255, .55); }\n  .stage-tabs button.on {\n    background: var(--sheet);\n    color: var(--ink);\n    font-weight: 650;\n    border-color: var(--line);\n    z-index: 2;\n    margin-bottom: -1px;\n    padding-bottom: 11px;\n  }\n  .stage-tabs button.on::before {\n    content: \"\";\n    position: absolute;\n    left: 14px;\n    right: 14px;\n    top: 0;\n    height: 2.5px;\n    border-radius: 0 0 3px 3px;\n    background: var(--blue);\n  }\n  .stage-tabs button[data-demo=\"progress\"].on::before,\n  .stage-tabs button[data-demo=\"daily\"].on::before {\n    background: var(--jade);\n  }\n  .specimen-file {\n    font: 12px/1 var(--mono);\n    color: var(--muted);\n    padding-bottom: 10px;\n  }\n\n  .specimen-sheet {\n    position: relative;\n    background: var(--sheet);\n    border: 1px solid var(--line);\n    border-radius: 14px;\n    box-shadow:\n      0 14px 32px -18px rgba(22, 26, 35, .14),\n      0 1px 2px rgba(22, 26, 35, .04);\n    overflow: hidden;\n  }\n  .specimen-sheet::after {\n    content: \"\";\n    position: absolute;\n    left: 18px;\n    right: 18px;\n    bottom: -6px;\n    height: 6px;\n    border-radius: 0 0 10px 10px;\n    background: var(--well);\n    border: 1px solid var(--line);\n    border-top: 0;\n    z-index: -1;\n  }\n  .stage-viewport {\n    padding: 24px 26px 22px;\n    min-height: 230px;\n    display: flex;\n    flex-direction: column;\n    justify-content: center;\n    animation: sheetIn .2s ease;\n  }\n  @keyframes sheetIn {\n    from { opacity: .4; transform: translateY(4px); }\n    to { opacity: 1; transform: translateY(0); }\n  }\n  .stage-foot {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 12px;\n    padding: 11px 22px;\n    background: var(--paper);\n    border-top: 1px solid var(--line);\n    font-size: 12.5px;\n    color: var(--muted);\n  }\n  .stage-foot button {\n    border: 0;\n    background: transparent;\n    color: var(--blue);\n    font: 600 12.5px/1 var(--sans);\n    padding: 4px 2px;\n    cursor: pointer;\n  }\n  .stage-foot button:hover { text-decoration: underline; }\n\n  /* Demo 1: Checklist */\n  .demo-board, .demo-progress { display: flex; flex-direction: column; gap: 11px; }\n  .board-head {\n    display: flex;\n    align-items: baseline;\n    justify-content: space-between;\n    gap: 12px;\n  }\n  .board-head strong { font-size: 15.5px; font-weight: 650; }\n  .board-head span { font: 600 12.5px/1 var(--mono); color: var(--jade); font-variant-numeric: tabular-nums; }\n  .prog-track { height: 6px; border-radius: 999px; background: var(--well); overflow: hidden; }\n  .prog-fill {\n    height: 100%;\n    border-radius: 999px;\n    background: linear-gradient(90deg, var(--blue), var(--jade));\n    transition: width .28s cubic-bezier(.22, 1, .36, 1);\n  }\n  .task-item {\n    display: flex;\n    align-items: center;\n    gap: 11px;\n    padding: 10px 13px;\n    border-radius: 10px;\n    border: 1px solid var(--line);\n    background: var(--paper);\n    cursor: pointer;\n    font-size: 13.5px;\n    user-select: none;\n    transition: border-color .14s, background-color .14s;\n  }\n  .task-item:hover { border-color: var(--line-strong); }\n  .task-item.done { color: var(--muted); text-decoration: line-through; background: var(--sheet); }\n  .task-box {\n    width: 17px;\n    height: 17px;\n    border-radius: 5px;\n    border: 1.5px solid var(--line-strong);\n    display: grid;\n    place-items: center;\n    flex: none;\n    font-size: 11px;\n    color: #fff;\n    transition: background-color .14s, border-color .14s;\n  }\n  .task-item.done .task-box { background: var(--jade); border-color: var(--jade); }\n\n  /* Demo 2: Timer */\n  .demo-timer {\n    display: flex;\n    align-items: center;\n    gap: 28px;\n    padding: 4px 6px;\n  }\n  .ring-box { position: relative; width: 126px; height: 126px; flex: none; }\n  .ring-box svg { width: 100%; height: 100%; transform: rotate(-90deg); }\n  .ring-bg { fill: none; stroke: var(--well); stroke-width: 7; }\n  .ring-fg {\n    fill: none;\n    stroke: var(--jade);\n    stroke-width: 7;\n    stroke-linecap: round;\n    transition: stroke-dashoffset .35s ease;\n  }\n  .ring-val {\n    position: absolute;\n    inset: 0;\n    display: grid;\n    place-items: center;\n    font: 700 24px/1 var(--mono);\n    font-variant-numeric: tabular-nums;\n    letter-spacing: -.03em;\n  }\n  .timer-ctrl h3 { margin: 0 0 5px; font-size: 16px; font-weight: 650; }\n  .timer-ctrl p { margin: 0 0 14px; font-size: 13px; color: var(--muted); }\n  .mini-btns { display: flex; gap: 8px; flex-wrap: wrap; }\n  .mini-btn {\n    border: 1px solid var(--line-strong);\n    background: var(--sheet);\n    color: var(--ink);\n    font: 500 13px/1 var(--sans);\n    padding: 8px 14px;\n    border-radius: 8px;\n    cursor: pointer;\n    transition: border-color .14s, opacity .14s;\n  }\n  .mini-btn:hover { border-color: var(--ink); }\n  .mini-btn.solid { background: var(--ink); color: #fff; border-color: var(--ink); }\n  .mini-btn.solid:hover { opacity: .88; }\n\n  /* Demo 3: Progress */\n  .progress-row {\n    position: relative;\n    overflow: hidden;\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    padding: 11px 14px;\n    border-radius: 10px;\n    border: 1px solid var(--line);\n    background: var(--sheet);\n    cursor: pointer;\n    font: 500 13.5px/1.2 var(--sans);\n    text-align: left;\n    transition: border-color .14s;\n  }\n  .progress-row:hover:not(:disabled) { border-color: var(--blue); }\n  .progress-row:disabled { cursor: default; border-color: #cbe7df; }\n  .progress-bar {\n    position: absolute;\n    inset: 0 auto 0 0;\n    background: var(--blue-soft);\n    transition: width .32s cubic-bezier(.22, 1, .36, 1);\n    pointer-events: none;\n  }\n  .progress-row:disabled .progress-bar { background: var(--jade-soft); }\n  .progress-row span, .progress-row b { position: relative; z-index: 1; }\n  .progress-row b { font: 600 12.5px/1 var(--mono); color: var(--blue); font-variant-numeric: tabular-nums; }\n  .progress-row:disabled b { color: var(--jade); }\n\n  /* Demo 4: Daily Premium */\n  .demo-live { display: flex; flex-direction: column; gap: 12px; }\n  .live-top { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }\n  .live-meta { font-size: 12.5px; color: var(--muted); display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }\n  .live-pill {\n    font: 600 11.5px/1 var(--mono);\n    color: var(--jade);\n    background: var(--jade-soft);\n    padding: 3px 8px;\n    border-radius: 999px;\n  }\n  .live-num {\n    font: 700 28px/1.15 var(--mono);\n    font-variant-numeric: tabular-nums;\n    letter-spacing: -.04em;\n    margin-top: 3px;\n  }\n  .spark { width: 100%; height: 64px; display: block; }\n  .live-memo {\n    width: 100%;\n    padding: 9px 12px;\n    border: 1px solid var(--line);\n    border-radius: 9px;\n    background: var(--paper);\n    font: 13px/1.4 var(--sans);\n    color: var(--ink);\n    outline: none;\n  }\n  .live-memo:focus { border-color: var(--blue); background: var(--sheet); }\n\n  /* Sections */\n  .sec {\n    padding: 40px 0;\n    border-bottom: 1px solid var(--line);\n    scroll-margin-top: 64px;\n  }\n  .sec:last-of-type { border-bottom: 0; padding-bottom: 24px; }\n  .sec-head {\n    display: flex;\n    align-items: baseline;\n    justify-content: space-between;\n    gap: 16px;\n    margin-bottom: 22px;\n    flex-wrap: wrap;\n  }\n  .sec-title {\n    display: flex;\n    align-items: baseline;\n    gap: 10px;\n  }\n  .sec-no {\n    font: 700 12px/1 var(--mono);\n    color: var(--jade);\n    letter-spacing: .05em;\n  }\n  .sec h2 {\n    margin: 0;\n    font-size: 21px;\n    font-weight: 720;\n    letter-spacing: -.025em;\n  }\n  .sec-sub { font-size: 13px; color: var(--muted); }\n\n  /* 01 Prompt Studio — Unified, Zero Contradiction */\n  .studio {\n    background: var(--sheet);\n    border: 1px solid var(--line);\n    border-radius: 14px;\n    padding: 20px 22px;\n    display: flex;\n    flex-direction: column;\n    gap: 15px;\n  }\n  .studio-row {\n    display: grid;\n    grid-template-columns: 68px minmax(0, 1fr);\n    gap: 12px;\n    align-items: start;\n  }\n  .studio-label {\n    font-size: 12.5px;\n    font-weight: 600;\n    color: var(--muted);\n    padding-top: 6px;\n  }\n  .chips { display: flex; flex-wrap: wrap; gap: 7px; }\n  .chip {\n    border: 1px solid var(--line);\n    background: var(--paper);\n    color: var(--ink-2);\n    font: 500 13px/1.2 var(--sans);\n    padding: 6px 12px;\n    border-radius: 999px;\n    cursor: pointer;\n    transition: all .14s ease;\n  }\n  .chip:hover { border-color: var(--line-strong); color: var(--ink); background: var(--sheet); }\n  .chip.on { background: var(--ink); border-color: var(--ink); color: #fff; }\n  .chip.mod.on {\n    background: var(--jade-soft);\n    border-color: var(--jade);\n    color: var(--jade);\n    font-weight: 600;\n  }\n  .studio-row.dim .chips { opacity: .55; }\n  .studio-row.dim:hover .chips { opacity: 1; }\n\n  .cmd-console {\n    display: flex;\n    align-items: center;\n    gap: 14px;\n    padding: 14px 16px;\n    border-radius: 11px;\n    background: #171c26;\n    color: #f3f6fc;\n    transition: box-shadow .28s ease;\n  }\n  .cmd-console.flash { box-shadow: 0 0 0 3px rgba(12, 126, 106, .35); }\n  .cmd-text {\n    flex: 1;\n    min-width: 0;\n    font: 13.5px/1.6 var(--mono);\n    word-break: break-all;\n    user-select: all;\n  }\n  .cmd-text em { font-style: normal; color: #67dfc5; }\n  .copy-btn {\n    flex: none;\n    border: 1px solid rgba(255, 255, 255, .2);\n    background: rgba(255, 255, 255, .1);\n    color: #fff;\n    font: 600 12.5px/1 var(--sans);\n    padding: 9px 14px;\n    border-radius: 8px;\n    cursor: pointer;\n    transition: background-color .14s, border-color .14s;\n  }\n  .copy-btn:hover { background: rgba(255, 255, 255, .2); }\n  .copy-btn.done { background: #128e78; border-color: #128e78; }\n\n  /* Compact 2-Column Inspiration List (Clean, Scannable, Zero Orphan Slot) */\n  .inspo-label {\n    margin: 22px 0 10px;\n    font-size: 12.5px;\n    font-weight: 600;\n    color: var(--muted);\n    letter-spacing: .02em;\n  }\n  .inspo-grid {\n    display: grid;\n    grid-template-columns: repeat(2, minmax(0, 1fr));\n    gap: 10px;\n  }\n  .inspo {\n    text-align: left;\n    border: 1px solid var(--line);\n    background: var(--sheet);\n    border-radius: 12px;\n    padding: 13px 15px;\n    cursor: pointer;\n    display: flex;\n    flex-direction: column;\n    gap: 5px;\n    transition: border-color .15s, background-color .15s, transform .15s;\n  }\n  .inspo:hover {\n    border-color: var(--blue);\n    background: #fcfdff;\n    transform: translateY(-1px);\n  }\n  .inspo.picked {\n    border-color: var(--jade);\n    background: #f6fcfa;\n  }\n  .inspo-top {\n    display: flex;\n    align-items: center;\n    gap: 8px;\n  }\n  .inspo-title { font-size: 14px; font-weight: 650; color: var(--ink); }\n  .inspo-badge {\n    font-size: 11px;\n    font-weight: 600;\n    padding: 1.5px 7px;\n    border-radius: 999px;\n    background: var(--well);\n    color: var(--ink-2);\n  }\n  .inspo-badge.live { background: var(--jade-soft); color: var(--jade); }\n  .inspo-badge.code { background: var(--blue-soft); color: var(--blue); }\n  .inspo-act {\n    margin-left: auto;\n    font-size: 12px;\n    font-weight: 600;\n    color: var(--blue);\n    opacity: .85;\n  }\n  .inspo p { margin: 0; font-size: 12.5px; color: var(--muted); line-height: 1.55; }\n\n  /* 02 & 03: Clean Editorial Steps (No heavy boxes) */\n  .steps {\n    display: grid;\n    grid-template-columns: repeat(3, minmax(0, 1fr));\n    gap: 22px;\n  }\n  .step {\n    padding-top: 14px;\n    border-top: 2px solid var(--ink);\n  }\n  .share-steps .step { border-top-color: var(--jade); }\n  .step-no {\n    font: 700 11.5px/1 var(--mono);\n    color: var(--muted);\n    margin-bottom: 9px;\n    display: block;\n  }\n  .step h3 { margin: 0 0 6px; font-size: 15px; font-weight: 650; }\n  .step p { margin: 0; font-size: 13.5px; color: var(--ink-2); }\n  .step code {\n    font-family: var(--mono);\n    font-size: 12.5px;\n    background: var(--well);\n    padding: 1px 5px;\n    border-radius: 5px;\n    color: var(--blue);\n  }\n\n  /* Clean 2-Column Notes & Traits */\n  .traits {\n    display: grid;\n    grid-template-columns: repeat(2, minmax(0, 1fr));\n    gap: 14px;\n  }\n  .share-notes { margin-top: 20px; }\n  .trait {\n    padding: 15px 17px;\n    border-radius: 12px;\n    background: var(--sheet);\n    border: 1px solid var(--line);\n  }\n  .share-notes .trait:last-child { background: var(--amber-soft); border-color: #ebd9be; }\n  .trait-head {\n    display: flex;\n    align-items: center;\n    gap: 8px;\n    margin-bottom: 6px;\n  }\n  .trait-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--blue); flex: none; }\n  .trait-dot.jade { background: var(--jade); }\n  .trait-dot.amber { background: var(--amber); }\n  .trait h3 { margin: 0; font-size: 14.5px; font-weight: 650; }\n  .trait p { margin: 0; font-size: 13px; color: var(--ink-2); line-height: 1.62; }\n\n  /* 05 FAQ */\n  .faq { display: flex; flex-direction: column; border-top: 1px solid var(--line); }\n  details {\n    border-bottom: 1px solid var(--line);\n    padding: 13px 4px;\n  }\n  summary {\n    cursor: pointer;\n    list-style: none;\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 12px;\n    font-weight: 600;\n    font-size: 14px;\n  }\n  summary::-webkit-details-marker { display: none; }\n  summary::after {\n    content: \"+\";\n    font: 500 17px/1 var(--mono);\n    color: var(--muted);\n  }\n  details[open] summary::after { content: \"−\"; color: var(--ink); }\n  details p { margin: 8px 0 2px; font-size: 13.5px; color: var(--ink-2); }\n  details code {\n    font-family: var(--mono);\n    font-size: 12.5px;\n    background: var(--well);\n    padding: 1px 5px;\n    border-radius: 5px;\n    color: var(--ink);\n  }\n\n  footer {\n    margin-top: 12px;\n    padding-top: 18px;\n    border-top: 1px solid var(--line);\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 12px;\n    flex-wrap: wrap;\n    font-size: 12px;\n    color: var(--muted);\n  }\n  footer code { font-family: var(--mono); font-size: 11.5px; color: var(--ink-2); }\n\n  /* Responsive: Collapse Spine to Top Bar below 860px */\n  @media (max-width: 860px) {\n    .layout {\n      grid-template-columns: minmax(0, 1fr);\n      gap: 0;\n      padding: 0 16px;\n    }\n    .spine {\n      position: sticky;\n      top: 0;\n      min-height: 0;\n      width: 100%;\n      max-width: 100%;\n      overflow: hidden;\n      z-index: 20;\n      background: rgba(250, 249, 246, .95);\n      backdrop-filter: blur(8px);\n      border-right: 0;\n      border-bottom: 1px solid var(--line);\n      padding: 10px 0;\n      flex-direction: row;\n      align-items: center;\n      justify-content: space-between;\n      gap: 10px;\n    }\n    .spine-brand { flex: none; }\n    .spine-nav {\n      flex: 1;\n      min-width: 0;\n      flex-direction: row;\n      gap: 2px;\n      overflow-x: auto;\n      scrollbar-width: none;\n    }\n    .spine-nav::-webkit-scrollbar { display: none; }\n    .spine-nav a { flex: none; padding: 5px 9px; font-size: 12.5px; white-space: nowrap; }\n    .spine-nav a.active::before, .spine-rings { display: none; }\n    .content { padding: 24px 0 42px; }\n  }\n\n  @media (max-width: 660px) {\n    .spine-brand { display: none; }\n    .hero h1 { font-size: 26px; }\n    .hero-head { gap: 14px; margin-bottom: 18px; }\n    .stage-tabs { width: 100%; gap: 2px; }\n    .stage-tabs button { flex: 1; padding: 8px 6px 9px; font-size: 12.5px; text-align: center; }\n    .stage-tabs button.on::before { left: 8px; right: 8px; }\n    .specimen-bar { padding: 0 4px; }\n    .stage-foot { flex-wrap: wrap; padding: 10px 14px; gap: 6px 12px; }\n    .inspo-grid, .steps, .traits { grid-template-columns: 1fr; }\n    .studio { padding: 16px; }\n    .studio-row { grid-template-columns: 1fr; gap: 6px; }\n    .studio-label { padding-top: 0; }\n    .cmd-console { flex-direction: column; align-items: stretch; }\n    .copy-btn { align-self: flex-end; }\n    .demo-timer { flex-direction: column; align-items: flex-start; gap: 14px; }\n    .specimen-file { display: none; }\n    .stage-viewport { padding: 16px 14px; min-height: 200px; }\n    .live-num { font-size: 24px; }\n  }\n\u003c/style>\n\u003c/head>\n\u003cbody>\n\u003cdiv class=\"layout\">\n  \u003caside class=\"spine\">\n    \u003cdiv class=\"spine-brand\">\u003ci>\u003c/i>LIVEPAGE\u003c/div>\n    \u003cnav class=\"spine-nav\" aria-label=\"页内导航\">\n      \u003ca href=\"#top\" class=\"active\">现场试玩\u003c/a>\n      \u003ca href=\"#studio\">指令工坊\u003c/a>\n      \u003ca href=\"#steps\">三步上手\u003c/a>\n      \u003ca href=\"#share\">局域网分享\u003c/a>\n      \u003ca href=\"#traits\">核心保障\u003c/a>\n      \u003ca href=\"#faq\">常见疑问\u003c/a>\n    \u003c/nav>\n    \u003cdiv class=\"spine-rings\">\n      \u003cspan>全局存放目录\u003c/span>\n      \u003ccode>~/.dsh/livepages\u003c/code>\n    \u003c/div>\n  \u003c/aside>\n\n  \u003cmain class=\"content\">\n    \u003csection class=\"hero\" id=\"top\">\n      \u003cdiv class=\"hero-head\">\n        \u003cdiv>\n          \u003ch1>活页使用指南\u003c/h1>\n          \u003cp class=\"hero-lead\">把对话里聊出的清单、看板、倒计时和日报，做成随时打开、随手改版、一键分享的独立页面。下面 4 张样板都能直接点。\u003c/p>\n        \u003c/div>\n        \u003cdiv class=\"cmd-pill\">\u003cspan>任意会话输入\u003c/span>\u003ccode>/livepage 你的想法\u003c/code>\u003c/div>\n      \u003c/div>\n\n      \u003cdiv class=\"specimen\">\n        \u003cdiv class=\"specimen-bar\">\n          \u003cdiv class=\"stage-tabs\" role=\"tablist\" aria-label=\"活页形态演示\">\n            \u003cbutton type=\"button\" class=\"on\" data-demo=\"board\">任务清单\u003c/button>\n            \u003cbutton type=\"button\" data-demo=\"timer\">专注时钟\u003c/button>\n            \u003cbutton type=\"button\" data-demo=\"progress\">项目进度\u003c/button>\n            \u003cbutton type=\"button\" data-demo=\"daily\">业绩日报\u003c/button>\n          \u003c/div>\n          \u003cspan class=\"specimen-file\" id=\"specimen-file\">发版检查板.v1.livepage.html\u003c/span>\n        \u003c/div>\n\n        \u003cdiv class=\"specimen-sheet\">\n          \u003cdiv class=\"stage-viewport\" id=\"stage-viewport\">\n            \u003cdiv class=\"demo-board\">\n              \u003cdiv class=\"board-head\">\n                \u003cstrong>本周发版前检查\u003c/strong>\n                \u003cspan>1 / 3 已完成\u003c/span>\n              \u003c/div>\n              \u003cdiv class=\"prog-track\">\u003cdiv class=\"prog-fill\" style=\"width:33%\">\u003c/div>\u003c/div>\n              \u003cdiv class=\"task-item done\">\u003cspan class=\"task-box\">✓\u003c/span>\u003cspan>确认接口字段与兼容范围\u003c/span>\u003c/div>\n              \u003cdiv class=\"task-item\">\u003cspan class=\"task-box\">\u003c/span>\u003cspan>回归核心页面与移动端排版\u003c/span>\u003c/div>\n              \u003cdiv class=\"task-item\">\u003cspan class=\"task-box\">\u003c/span>\u003cspan>导出汇总页发给相关同学\u003c/span>\u003c/div>\n            \u003c/div>\n          \u003c/div>\n          \u003cdiv class=\"stage-foot\">\n            \u003cspan id=\"stage-caption\">直接点击上面条目试试\u003c/span>\n            \u003cbutton type=\"button\" id=\"stage-to-studio\">照这个生成指令 →\u003c/button>\n          \u003c/div>\n        \u003c/div>\n      \u003c/div>\n    \u003c/section>\n\n    \u003csection class=\"sec\" id=\"studio\">\n      \u003cdiv class=\"sec-head\">\n        \u003cdiv class=\"sec-title\">\u003cspan class=\"sec-no\">01\u003c/span>\u003ch2>指令工坊\u003c/h2>\u003c/div>\n        \u003cspan class=\"sec-sub\">挑个场景按需加料，或直接点下方现成想法，复制就能发给 DSH\u003c/span>\n      \u003c/div>\n\n      \u003cdiv class=\"studio\">\n        \u003cdiv class=\"studio-row\">\n          \u003cdiv class=\"studio-label\">先选场景\u003c/div>\n          \u003cdiv class=\"chips\" id=\"scene-chips\">\n            \u003cbutton type=\"button\" class=\"chip on\" data-scene=\"checklist\">发版检查板\u003c/button>\n            \u003cbutton type=\"button\" class=\"chip\" data-scene=\"timer\">专注计时器\u003c/button>\n            \u003cbutton type=\"button\" class=\"chip\" data-scene=\"progress\">项目进度看板\u003c/button>\n            \u003cbutton type=\"button\" class=\"chip\" data-scene=\"daily\">业绩日报\u003c/button>\n            \u003cbutton type=\"button\" class=\"chip\" data-scene=\"arch\">代码库架构讲解\u003c/button>\n            \u003cbutton type=\"button\" class=\"chip\" data-scene=\"weekly\">团队周报页\u003c/button>\n            \u003cbutton type=\"button\" class=\"chip\" data-scene=\"decision\">方案评审打分\u003c/button>\n            \u003cbutton type=\"button\" class=\"chip\" data-scene=\"trip\">行程与预算表\u003c/button>\n          \u003c/div>\n        \u003c/div>\n\n        \u003cdiv class=\"studio-row\" id=\"mod-row\">\n          \u003cdiv class=\"studio-label\">顺手加料\u003c/div>\n          \u003cdiv class=\"chips\" id=\"mod-chips\">\n            \u003cbutton type=\"button\" class=\"chip mod on\" data-mod=\"filter\">带搜索与筛选\u003c/button>\n            \u003cbutton type=\"button\" class=\"chip mod\" data-mod=\"mobile\">兼容手机宽度\u003c/button>\n            \u003cbutton type=\"button\" class=\"chip mod\" data-mod=\"json\">接全局 JSON 自动更新\u003c/button>\n            \u003cbutton type=\"button\" class=\"chip mod\" data-mod=\"print\">适合打印与分享\u003c/button>\n            \u003cbutton type=\"button\" class=\"chip mod\" data-mod=\"minimal\">纸感极简配色\u003c/button>\n          \u003c/div>\n        \u003c/div>\n\n        \u003cdiv class=\"cmd-console\" id=\"cmd-console\">\n          \u003cdiv class=\"cmd-text\" id=\"cmd-output\">\u003cem>/livepage\u003c/em> 帮我做一个「发版检查板」，支持逐项勾选完成并实时显示完成百分比，带关键词搜索和状态筛选。\u003c/div>\n          \u003cbutton type=\"button\" class=\"copy-btn\" id=\"studio-copy\">复制指令\u003c/button>\n        \u003c/div>\n      \u003c/div>\n\n      \u003cdiv class=\"inspo-label\">也可以直接套用这些现成思路\u003c/div>\n      \u003cdiv class=\"inspo-grid\" id=\"inspo-grid\">\n        \u003cbutton type=\"button\" class=\"inspo\" data-prompt=\"/livepage 制作一个讲解页面，说明这个代码库的整体架构是如何运作的\">\n          \u003cdiv class=\"inspo-top\">\u003cspan class=\"inspo-title\">代码库架构讲解\u003c/span>\u003cspan class=\"inspo-badge code\">源码上手\u003c/span>\u003cspan class=\"inspo-act\">填入 →\u003c/span>\u003c/div>\n          \u003cp>接手新仓库或串讲方案时，把模块分工、核心目录和数据流向整理成一页图解。\u003c/p>\n        \u003c/button>\n\n        \u003cbutton type=\"button\" class=\"inspo\" data-prompt=\"/livepage 创建一个「项目节奏」动态进度看板，读取全局目录下的同名 JSON 文件，支持按状态筛选并保留我的临时备注\">\n          \u003cdiv class=\"inspo-top\">\u003cspan class=\"inspo-title\">项目进度跟踪板\u003c/span>\u003cspan class=\"inspo-badge live\">动态 · JSON\u003c/span>\u003cspan class=\"inspo-act\">填入 →\u003c/span>\u003c/div>\n          \u003cp>外部脚本更新 JSON，页面自动刷新进度，选好的筛选条件和备注不会丢。\u003c/p>\n        \u003c/button>\n\n        \u003cbutton type=\"button\" class=\"inspo\" data-prompt=\"/livepage 创建一个「会话观察」动态活页，汇总全部未归档会话的 Token 用量，按输入、输出和缓存分项展示占比\">\n          \u003cdiv class=\"inspo-top\">\u003cspan class=\"inspo-title\">跨项目用量观察\u003c/span>\u003cspan class=\"inspo-badge live\">动态 · 会话\u003c/span>\u003cspan class=\"inspo-act\">填入 →\u003c/span>\u003c/div>\n          \u003cp>和旁边的「工作统计」一样，只读汇总全部未归档会话的数值指标。\u003c/p>\n        \u003c/button>\n\n        \u003cbutton type=\"button\" class=\"inspo\" data-prompt=\"/livepage 帮我做一个「接口字段速查卡」，支持关键词高亮搜索和一键复制字段名，先放 10 条示例数据\">\n          \u003cdiv class=\"inspo-top\">\u003cspan class=\"inspo-title\">随手查速查卡\u003c/span>\u003cspan class=\"inspo-badge\">日常效率\u003c/span>\u003cspan class=\"inspo-act\">填入 →\u003c/span>\u003c/div>\n          \u003cp>把反复翻文档的快捷键、状态码、字段说明做成一页带搜索的小卡片。\u003c/p>\n        \u003c/button>\n\n        \u003cbutton type=\"button\" class=\"inspo\" data-prompt=\"/livepage 做一个「会议方案对比表」，支持给 3 个备选方案逐项打分并自动算总分，高亮推荐项\">\n          \u003cdiv class=\"inspo-top\">\u003cspan class=\"inspo-title\">方案对比打分器\u003c/span>\u003cspan class=\"inspo-badge\">团队协作\u003c/span>\u003cspan class=\"inspo-act\">填入 →\u003c/span>\u003c/div>\n          \u003cp>开会讨论不再口说无凭，现场调权重、算总分，散会直接分享或导出留档。\u003c/p>\n        \u003c/button>\n\n        \u003cbutton type=\"button\" class=\"inspo\" data-prompt=\"/livepage 给已有活页新增深色模式切换与移动端适配，保留旧版本\">\n          \u003cdiv class=\"inspo-top\">\u003cspan class=\"inspo-title\">旧活页顺手改版\u003c/span>\u003cspan class=\"inspo-badge\">持续迭代\u003c/span>\u003cspan class=\"inspo-act\">填入 →\u003c/span>\u003c/div>\n          \u003cp>先做出能用的 V1，用顺手了再随时加筛选、换配色、补图表，旧版一直都在。\u003c/p>\n        \u003c/button>\n      \u003c/div>\n    \u003c/section>\n\n    \u003csection class=\"sec\" id=\"steps\">\n      \u003cdiv class=\"sec-head\">\n        \u003cdiv class=\"sec-title\">\u003cspan class=\"sec-no\">02\u003c/span>\u003ch2>三步上手\u003c/h2>\u003c/div>\n      \u003c/div>\n      \u003cdiv class=\"steps\">\n        \u003cdiv class=\"step\">\n          \u003cspan class=\"step-no\">STEP 01\u003c/span>\n          \u003ch3>任意会话直接开口\u003c/h3>\n          \u003cp>点右上角「新建活页」，或在正聊着的会话里发一句 \u003ccode>/livepage\u003c/code> 加想法，不用切换项目。\u003c/p>\n        \u003c/div>\n        \u003cdiv class=\"step\">\n          \u003cspan class=\"step-no\">STEP 02\u003c/span>\n          \u003ch3>自动收录，随时改版\u003c/h3>\n          \u003cp>生成好几秒内会自动出现在列表里。想调排版或加功能，点「在 DSH 中修改」，每次自动留旧版。\u003c/p>\n        \u003c/div>\n        \u003cdiv class=\"step\">\n          \u003cspan class=\"step-no\">STEP 03\u003c/span>\n          \u003ch3>分类整理与动态更新\u003c/h3>\n          \u003cp>用「管理分类」归纳作品。自建动态页首次点「信任此版本并更新」，后续打开自动刷新，随时可暂停。\u003c/p>\n        \u003c/div>\n      \u003c/div>\n    \u003c/section>\n\n    \u003csection class=\"sec\" id=\"share\">\n      \u003cdiv class=\"sec-head\">\n        \u003cdiv class=\"sec-title\">\u003cspan class=\"sec-no\">03\u003c/span>\u003ch2>局域网分享\u003c/h2>\u003c/div>\n        \u003cspan class=\"sec-sub\">同一网段打开链接就能看，无需选网卡或暴露数据源\u003c/span>\n      \u003c/div>\n      \u003cdiv class=\"steps share-steps\">\n        \u003cdiv class=\"step\">\n          \u003cspan class=\"step-no\">STEP 01\u003c/span>\n          \u003ch3>调好画面，点「分享」\u003c/h3>\n          \u003cp>先把筛选条件、图表或清单切到要展示的状态，再点详情页顶部的「分享」。\u003c/p>\n        \u003c/div>\n        \u003cdiv class=\"step\">\n          \u003cspan class=\"step-no\">STEP 02\u003c/span>\n          \u003ch3>可选设密码，生成链接\u003c/h3>\n          \u003cp>访问密码可选填，至少 4 个字符；留空则免密。点「生成分享链接」，发给同一局域网内的同事。\u003c/p>\n        \u003c/div>\n        \u003cdiv class=\"step\">\n          \u003cspan class=\"step-no\">STEP 03\u003c/span>\n          \u003ch3>看完随时停掉\u003c/h3>\n          \u003cp>点详情顶部「分享中 → 停止分享」原链接立即失效；也可在列表顶部「正在分享」统一管理。\u003c/p>\n        \u003c/div>\n      \u003c/div>\n      \u003cdiv class=\"traits share-notes\">\n        \u003cdiv class=\"trait\">\n          \u003cdiv class=\"trait-head\">\u003ci class=\"trait-dot jade\">\u003c/i>\u003ch3>所见即所得，内容固定\u003c/h3>\u003c/div>\n          \u003cp>访客看到分享瞬间的布局、图表和可见文字，支持滚动和复制。分享后内容固定，原页后续变更与自定义脚本不会同步，隐藏数据也不会发出；展示新状态时停止后重发即可。\u003c/p>\n        \u003c/div>\n        \u003cdiv class=\"trait\">\n          \u003cdiv class=\"trait-head\">\u003ci class=\"trait-dot amber\">\u003c/i>\u003ch3>仅在可信局域网使用\u003c/h3>\u003c/div>\n          \u003cp>服务在本机运行，关闭 DSH 自动停止。当前使用 HTTP，密码无法防网络窃听，不要分享敏感资料或复用重要密码。访客已保存的内容无法收回。\u003c/p>\n        \u003c/div>\n      \u003c/div>\n    \u003c/section>\n\n    \u003csection class=\"sec\" id=\"traits\">\n      \u003cdiv class=\"sec-head\">\n        \u003cdiv class=\"sec-title\">\u003cspan class=\"sec-no\">04\u003c/span>\u003ch2>四个放心用的设计\u003c/h2>\u003c/div>\n      \u003c/div>\n      \u003cdiv class=\"traits\">\n        \u003cdiv class=\"trait\">\n          \u003cdiv class=\"trait-head\">\u003ci class=\"trait-dot\">\u003c/i>\u003ch3>全局目录统一收纳\u003c/h3>\u003c/div>\n          \u003cp>跨项目生成的所有活页统一收在一处。在 A 项目建的看板，在 B 项目会话里照样可以直接改版。\u003c/p>\n        \u003c/div>\n        \u003cdiv class=\"trait\">\n          \u003cdiv class=\"trait-head\">\u003ci class=\"trait-dot\">\u003c/i>\u003ch3>多版本自动留底\u003c/h3>\u003c/div>\n          \u003cp>同名活页按 V1、V2、V3 自动归组。点顶栏版本下拉随时回看旧版，也能挑任意旧版继续改。\u003c/p>\n        \u003c/div>\n        \u003cdiv class=\"trait\">\n          \u003cdiv class=\"trait-head\">\u003ci class=\"trait-dot jade\">\u003c/i>\u003ch3>数据先信任再连接\u003c/h3>\u003c/div>\n          \u003cp>内置「工作统计」自动汇总未归档会话的编辑行数；自建动态页只对你确认过的具体版本生效，改版后重新询问。\u003c/p>\n        \u003c/div>\n        \u003cdiv class=\"trait\">\n          \u003cdiv class=\"trait-head\">\u003ci class=\"trait-dot amber\">\u003c/i>\u003ch3>导出留档，删除进回收站\u003c/h3>\u003c/div>\n          \u003cp>右上角「⋯ → 导出 HTML」可离线留档；「移至回收站」经确认后移出列表，在顶部「回收站」随时可恢复。\u003c/p>\n        \u003c/div>\n      \u003c/div>\n    \u003c/section>\n\n    \u003csection class=\"sec\" id=\"faq\">\n      \u003cdiv class=\"sec-head\">\n        \u003cdiv class=\"sec-title\">\u003cspan class=\"sec-no\">05\u003c/span>\u003ch2>常见疑问\u003c/h2>\u003c/div>\n      \u003c/div>\n      \u003cdiv class=\"faq\">\n        \u003cdetails>\n          \u003csummary>活页文件存在哪里？\u003c/summary>\n          \u003cp>默认存放在用户目录下的 \u003ccode>~/.dsh/livepages\u003c/code>，每张活页就是一个独立的 \u003ccode>.vN.livepage.html\u003c/code> 单文件，离线也能直接打开。\u003c/p>\n        \u003c/details>\n        \u003cdetails>\n          \u003csummary>「全局活页」和「本机导入」有什么区别？\u003c/summary>\n          \u003cp>全局活页保存在全局目录里，支持自动收录、多版本管理和在 DSH 里继续修改；「导入 HTML」只保存在当前浏览器，适合快速预览外部网页，单文件上限 10 MiB（10,485,760 字节）。\u003c/p>\n        \u003c/details>\n        \u003cdetails>\n          \u003csummary>动态活页会不会读走我的聊天正文？\u003c/summary>\n          \u003cp>不会。动态活页只接收明确声明过的全局 JSON 数据或未归档会话的数值统计，不会向页面传输对话正文、文件路径或凭据。\u003c/p>\n        \u003c/details>\n        \u003cdetails>\n          \u003csummary>同事打不开分享链接怎么办？\u003c/summary>\n          \u003cp>先确认双方在同一局域网网段，且本机 DSH 仍在运行、活页处于「分享中」。设了密码需输入密码；外网、隔离网段或防火墙限制会导致无法访问。\u003c/p>\n        \u003c/details>\n        \u003cdetails>\n          \u003csummary>看完指南想收起来，或者误删了活页怎么办？\u003c/summary>\n          \u003cp>示例活页可在右上角「⋯ → 隐藏示例」单独收起，需要时在「管理分类 → 恢复示例」一键找回；全局活页可在列表顶部「回收站」点「恢复」还原全部版本，或二次确认后「彻底删除」（不可恢复）。\u003c/p>\n        \u003c/details>\n      \u003c/div>\n    \u003c/section>\n\n    \u003cfooter>\n      \u003cspan>全局目录：\u003ccode>~/.dsh/livepages/*.vN.livepage.html\u003c/code> · 单文件上限 10 MiB · 默认离线运行\u003c/span>\n      \u003cspan>示例活页 · 可在右上角「⋯」隐藏\u003c/span>\n    \u003c/footer>\n  \u003c/main>\n\u003c/div>\n\n\u003cscript>\nconst $ = s => document.querySelector(s)\nconst $$ = s => [...document.querySelectorAll(s)]\n\n/* ---------- 1. Live Interactive Specimen ---------- */\nconst stageEl = $('#stage-viewport')\nconst captionEl = $('#stage-caption')\nconst fileLabelEl = $('#specimen-file')\nlet currentDemo = 'board'\nlet timerId = null\nlet timerRemain = 25 * 60\nlet timerRunning = false\n\nconst demoFiles = {\n  board: '发版检查板.v1.livepage.html',\n  timer: '专注计时器.v1.livepage.html',\n  progress: '电子投保系统进度.v1.livepage.html',\n  daily: '寿险业绩日报.v1.livepage.html'\n}\n\nconst boardTasks = [\n  { text: '确认接口字段与兼容范围', done: true },\n  { text: '回归核心页面与移动端排版', done: false },\n  { text: '导出汇总页发给相关同学', done: false }\n]\n\nconst modules = [\n  { label: '投保表单开发', done: 4, total: 4 },\n  { label: '核保接口联调', done: 6, total: 8 },\n  { label: '出单流程回归', done: 1, total: 5 }\n]\n\nconst premiums = [82000, 104000, 93000, 126000, 111000, 145000, 128000]\nlet policies = 16\nlet liveMemoText = ''\n\nfunction stopTimer() {\n  if (timerId) { clearInterval(timerId); timerId = null }\n  timerRunning = false\n}\n\nfunction renderStage(kind) {\n  stopTimer()\n  currentDemo = kind\n  $$('.stage-tabs button').forEach(b => b.classList.toggle('on', b.dataset.demo === kind))\n  if (fileLabelEl) fileLabelEl.textContent = demoFiles[kind] || ''\n  stageEl.style.animation = 'none'\n  void stageEl.offsetWidth\n  stageEl.style.animation = ''\n\n  if (kind === 'board') {\n    captionEl.textContent = '点任意条目切换完成状态'\n    const done = boardTasks.filter(t => t.done).length\n    const pct = Math.round(done * 100 / boardTasks.length)\n    stageEl.innerHTML = ''\n    const wrap = document.createElement('div')\n    wrap.className = 'demo-board'\n    wrap.innerHTML =\n      '\u003cdiv class=\"board-head\">\u003cstrong>本周发版前检查\u003c/strong>\u003cspan>' + done + ' / ' + boardTasks.length + ' 已完成\u003c/span>\u003c/div>' +\n      '\u003cdiv class=\"prog-track\">\u003cdiv class=\"prog-fill\" style=\"width:' + pct + '%\">\u003c/div>\u003c/div>'\n    boardTasks.forEach((t, i) => {\n      const item = document.createElement('div')\n      item.className = 'task-item' + (t.done ? ' done' : '')\n      item.innerHTML = '\u003cspan class=\"task-box\">' + (t.done ? '✓' : '') + '\u003c/span>\u003cspan>\u003c/span>'\n      item.lastChild.textContent = t.text\n      item.onclick = () => { boardTasks[i].done = !boardTasks[i].done; renderStage('board') }\n      wrap.append(item)\n    })\n    stageEl.append(wrap)\n    return\n  }\n\n  if (kind === 'timer') {\n    captionEl.textContent = '点击开始，体验真实倒计时'\n    const total = 25 * 60\n    const circ = 2 * Math.PI * 50\n    const draw = () => {\n      const m = String(Math.floor(timerRemain / 60)).padStart(2, '0')\n      const s = String(timerRemain % 60).padStart(2, '0')\n      const offset = circ * (1 - timerRemain / total)\n      const val = stageEl.querySelector('.ring-val')\n      const fg = stageEl.querySelector('.ring-fg')\n      const toggle = stageEl.querySelector('#tm-toggle')\n      if (val) val.textContent = m + ':' + s\n      if (fg) fg.style.strokeDashoffset = offset.toFixed(1)\n      if (toggle) toggle.textContent = timerRunning ? '暂停' : '开始专注'\n    }\n    stageEl.innerHTML =\n      '\u003cdiv class=\"demo-timer\">' +\n        '\u003cdiv class=\"ring-box\">' +\n          '\u003csvg viewBox=\"0 0 116 116\">\u003ccircle class=\"ring-bg\" cx=\"58\" cy=\"58\" r=\"50\"/>\u003ccircle class=\"ring-fg\" cx=\"58\" cy=\"58\" r=\"50\" stroke-dasharray=\"' + circ.toFixed(1) + '\" stroke-dashoffset=\"0\"/>\u003c/svg>' +\n          '\u003cdiv class=\"ring-val\">25:00\u003c/div>' +\n        '\u003c/div>' +\n        '\u003cdiv class=\"timer-ctrl\">' +\n          '\u003ch3>深度工作倒计时\u003c/h3>' +\n          '\u003cp>单文件离线运行，随时按自己习惯改时长和提醒。\u003c/p>' +\n          '\u003cdiv class=\"mini-btns\">' +\n            '\u003cbutton type=\"button\" class=\"mini-btn solid\" id=\"tm-toggle\">开始专注\u003c/button>' +\n            '\u003cbutton type=\"button\" class=\"mini-btn\" id=\"tm-reset\">重置\u003c/button>' +\n          '\u003c/div>' +\n        '\u003c/div>' +\n      '\u003c/div>'\n    draw()\n    stageEl.querySelector('#tm-toggle').onclick = () => {\n      if (timerRunning) { stopTimer(); draw(); return }\n      timerRunning = true\n      draw()\n      timerId = setInterval(() => {\n        timerRemain = timerRemain > 0 ? timerRemain - 1 : total\n        draw()\n      }, 1000)\n    }\n    stageEl.querySelector('#tm-reset').onclick = () => { stopTimer(); timerRemain = total; draw() }\n    return\n  }\n\n  if (kind === 'progress') {\n    captionEl.textContent = '点模块推进一项任务'\n    stageEl.innerHTML = ''\n    const wrap = document.createElement('div')\n    wrap.className = 'demo-progress'\n    const completed = modules.reduce((sum, m) => sum + m.done, 0)\n    const total = modules.reduce((sum, m) => sum + m.total, 0)\n    wrap.innerHTML = '\u003cdiv class=\"board-head\">\u003cstrong>电子投保系统 V2.0\u003c/strong>\u003cspan>总进度 ' + Math.round(completed * 100 / total) + '%\u003c/span>\u003c/div>'\n    modules.forEach(opt => {\n      const pct = Math.round(opt.done * 100 / opt.total)\n      const btn = document.createElement('button')\n      btn.type = 'button'\n      btn.className = 'progress-row'\n      btn.innerHTML = '\u003ci class=\"progress-bar\" style=\"width:' + pct + '%\">\u003c/i>\u003cspan>\u003c/span>\u003cb>' + opt.done + '/' + opt.total + ' · ' + pct + '%\u003c/b>'\n      btn.querySelector('span').textContent = opt.label\n      btn.disabled = opt.done === opt.total\n      btn.onclick = () => { opt.done++; renderStage('progress') }\n      wrap.append(btn)\n    })\n    if (modules.every(m => m.done === m.total)) captionEl.textContent = '全部任务已完成，可进入发布评审'\n    stageEl.append(wrap)\n    return\n  }\n\n  if (kind === 'daily') {\n    captionEl.textContent = '先写一句备注，再点「模拟承保 1 件」（刷新数据不丢输入）'\n    const dailyTarget = 160000\n    const drawLive = () => {\n      const today = premiums[premiums.length - 1]\n      const max = Math.max(...premiums, dailyTarget)\n      const pts = premiums.map((v, i) => (i * 50 + 8) + ',' + (58 - Math.round(v * 48 / max))).join(' ')\n      const last = pts.split(' ').at(-1).split(',')\n      const poly = stageEl.querySelector('#spark-line')\n      const dot = stageEl.querySelector('#spark-dot')\n      const num = stageEl.querySelector('#live-num')\n      const pol = stageEl.querySelector('#policies')\n      const ach = stageEl.querySelector('#achievement')\n      if (poly) poly.setAttribute('points', pts)\n      if (dot) { dot.setAttribute('cx', last[0]); dot.setAttribute('cy', last[1]) }\n      if (num) num.textContent = '¥' + today.toLocaleString('en-US')\n      if (pol) pol.textContent = policies + ' 件'\n      if (ach) ach.textContent = '目标达成 ' + Math.round(today * 100 / dailyTarget) + '%'\n    }\n    stageEl.innerHTML =\n      '\u003cdiv class=\"demo-live\">' +\n        '\u003cdiv class=\"live-top\">' +\n          '\u003cdiv>\u003cdiv class=\"live-meta\">\u003cspan>今日新单首期保费 · 承保 \u003cstrong id=\"policies\">\u003c/strong>\u003c/span>\u003cspan class=\"live-pill\" id=\"achievement\">\u003c/span>\u003c/div>\u003cdiv class=\"live-num\" id=\"live-num\">\u003c/div>\u003c/div>' +\n          '\u003cbutton type=\"button\" class=\"mini-btn solid\" id=\"push-live\">模拟承保 1 件\u003c/button>' +\n        '\u003c/div>' +\n        '\u003csvg class=\"spark\" viewBox=\"0 0 316 64\" preserveAspectRatio=\"none\">' +\n          '\u003cpolyline id=\"spark-line\" fill=\"none\" stroke=\"#2354d1\" stroke-width=\"2.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>' +\n          '\u003ccircle id=\"spark-dot\" r=\"4\" fill=\"#0c7e6a\"/>' +\n        '\u003c/svg>' +\n        '\u003cinput class=\"live-memo\" id=\"live-memo\" placeholder=\"记录待补件保单和明日回访计划（模拟刷新时保持原样）\">' +\n      '\u003c/div>'\n    const memo = stageEl.querySelector('#live-memo')\n    memo.value = liveMemoText\n    memo.oninput = () => { liveMemoText = memo.value }\n    drawLive()\n    stageEl.querySelector('#push-live').onclick = () => {\n      premiums[premiums.length - 1] += 8000\n      policies++\n      drawLive()\n    }\n  }\n}\n\n$$('.stage-tabs button').forEach(btn => {\n  btn.onclick = () => renderStage(btn.dataset.demo)\n})\n\nconst demoToScene = { board: 'checklist', timer: 'timer', progress: 'progress', daily: 'daily' }\n$('#stage-to-studio').onclick = () => {\n  selectScene(demoToScene[currentDemo] || 'checklist')\n  flashConsole()\n  $('#studio').scrollIntoView({ behavior: 'smooth', block: 'start' })\n}\n\n/* ---------- 2. Unified Prompt Studio ---------- */\nconst scenes = {\n  checklist: '帮我做一个「发版检查板」，支持逐项勾选完成并实时显示完成百分比',\n  timer: '做一个「专注计时器」，支持 25 分钟工作、5 分钟休息切换和环形进度显示',\n  progress: '创建一个「项目进度看板」，跟踪电子投保系统 V2.0 上线进度，按投保表单开发、核保接口联调、出单流程回归展示任务数和进度条，点击模块完成一项任务，同步更新项目总进度',\n  daily: '创建一份「业绩日报」，用于寿险个险团队，展示今日承保件数、新单首期保费、保费目标达成率和近 7 天首期保费趋势，日目标 16 万元，每次模拟承保新增 1 件、首期保费 8000 元，保留跟进备注并标注示例数据',\n  arch: '制作一个讲解页面，说明这个代码库的整体架构是如何运作的',\n  weekly: '生成一份「团队周报页」，突出本周进展、关键风险和下周计划',\n  decision: '做一个「方案评审打分器」，支持给多个备选方案逐项打分并自动排序',\n  trip: '做一个「行程与预算表」，按天排列日程并自动汇总交通、住宿和餐饮开销'\n}\n\nconst mods = {\n  filter: '带关键词搜索和状态筛选',\n  mobile: '同时适配手机 390px 宽度',\n  json: '读取全局目录下的同名 JSON 文件自动更新',\n  print: '排版干净方便导出 HTML 发给同事',\n  minimal: '使用纸感极简配色'\n}\n\nlet activeScene = 'checklist'\nconst activeMods = new Set(['filter'])\nlet customPrompt = null\n\nfunction buildPrompt() {\n  if (customPrompt) return customPrompt\n  const extras = [...activeMods].map(k => mods[k]).filter(Boolean)\n  return '/livepage ' + scenes[activeScene] + (extras.length ? '，' + extras.join('，') : '') + '。'\n}\n\nfunction flashConsole() {\n  const box = $('#cmd-console')\n  box.classList.remove('flash')\n  void box.offsetWidth\n  box.classList.add('flash')\n  setTimeout(() => box.classList.remove('flash'), 500)\n}\n\nfunction updatePrompt() {\n  const full = buildPrompt()\n  const rest = full.replace(/^\\/livepage\\s*/, '')\n  const out = $('#cmd-output')\n  out.innerHTML = '\u003cem>/livepage\u003c/em> '\n  out.append(document.createTextNode(rest))\n  $('#mod-row').classList.toggle('dim', !!customPrompt)\n}\n\nfunction selectScene(key) {\n  customPrompt = null\n  activeScene = key\n  $$('#scene-chips .chip').forEach(b => b.classList.toggle('on', b.dataset.scene === key))\n  $$('#inspo-grid .inspo').forEach(c => c.classList.remove('picked'))\n  updatePrompt()\n}\n\nfunction syncModUI() {\n  $$('#mod-chips .chip').forEach(b => b.classList.toggle('on', activeMods.has(b.dataset.mod)))\n}\n\n$$('#scene-chips .chip').forEach(b => {\n  b.onclick = () => { selectScene(b.dataset.scene); flashConsole() }\n})\n\n$$('#mod-chips .chip').forEach(b => {\n  b.onclick = () => {\n    customPrompt = null\n    $$('#inspo-grid .inspo').forEach(c => c.classList.remove('picked'))\n    $$('#scene-chips .chip').forEach(x => x.classList.toggle('on', x.dataset.scene === activeScene))\n    const k = b.dataset.mod\n    if (activeMods.has(k)) activeMods.delete(k)\n    else activeMods.add(k)\n    syncModUI()\n    updatePrompt()\n    flashConsole()\n  }\n})\n\n$$('#inspo-grid .inspo').forEach(card => {\n  card.onclick = () => {\n    customPrompt = card.dataset.prompt\n    $$('#scene-chips .chip').forEach(b => b.classList.remove('on'))\n    $$('#inspo-grid .inspo').forEach(c => c.classList.toggle('picked', c === card))\n    updatePrompt()\n    flashConsole()\n  }\n})\n\n/* ---------- 3. Reliable Copy inside Sandbox Iframe ---------- */\nfunction copyText(text, btn, targetEl) {\n  const feedback = (label, ok) => {\n    btn.textContent = label\n    btn.classList.toggle('done', ok)\n    setTimeout(() => { btn.textContent = '复制指令'; btn.classList.remove('done') }, 2000)\n  }\n  const ta = document.createElement('textarea')\n  ta.value = text\n  ta.setAttribute('readonly', '')\n  ta.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:.01;border:0;padding:0'\n  document.body.appendChild(ta)\n  ta.focus({ preventScroll: true })\n  ta.select()\n  ta.setSelectionRange(0, text.length)\n  let copied = false\n  try { copied = document.execCommand('copy') } catch {}\n  ta.remove()\n  if (copied) {\n    feedback('已复制', true)\n    return\n  }\n  if (targetEl && window.getSelection) {\n    const range = document.createRange()\n    range.selectNodeContents(targetEl)\n    const sel = window.getSelection()\n    sel.removeAllRanges()\n    sel.addRange(range)\n  }\n  feedback('已选中，按 Ctrl/⌘+C', false)\n}\n\n$('#studio-copy').onclick = () => copyText(buildPrompt(), $('#studio-copy'), $('#cmd-output'))\n\n/* ---------- 4. In-Document Smooth Anchor + Accurate Scroll Spy ---------- */\nconst navLinks = $$('.spine-nav a[href^=\"#\"]')\nconst navSections = navLinks.map(a => ({ link: a, el: document.getElementById(a.getAttribute('href').slice(1)) })).filter(x => x.el)\n\nfunction syncActiveNav() {\n  const nearBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 24\n  let active = navSections[0]\n  if (nearBottom) {\n    active = navSections[navSections.length - 1]\n  } else {\n    for (const item of navSections) {\n      if (item.el.getBoundingClientRect().top \u003c= 110) active = item\n    }\n  }\n  navLinks.forEach(a => a.classList.toggle('active', active && a === active.link))\n}\n\nlet scrollRaf = 0\nwindow.addEventListener('scroll', () => {\n  if (scrollRaf) return\n  scrollRaf = requestAnimationFrame(() => { scrollRaf = 0; syncActiveNav() })\n}, { passive: true })\n\nnavLinks.forEach(link => {\n  link.addEventListener('click', event => {\n    const section = document.getElementById(link.getAttribute('href').slice(1))\n    if (!section) return\n    event.preventDefault()\n    section.scrollIntoView({ behavior: 'smooth', block: 'start' })\n    navLinks.forEach(a => a.classList.toggle('active', a === link))\n  })\n})\n\nrenderStage('board')\nupdatePrompt()\nsyncActiveNav()\ndocument.body.dataset.ready = '1'\n\u003c/script>\n\u003c/body>\n\u003c/html>\n"
const guideCover="\u003csvg xmlns=\"http://www.w3.org/2000/svg\" width=\"100%\" height=\"100vh\" viewBox=\"0 0 700 390\" preserveAspectRatio=\"xMidYMid slice\">\n\u003cdefs>\n\u003cpattern id=\"grid\" width=\"28\" height=\"28\" patternUnits=\"userSpaceOnUse\">\n\u003cpath d=\"M 28 0 L 0 0 0 28\" fill=\"none\" stroke=\"#e4e0d8\" stroke-width=\"0.9\"/>\n\u003c/pattern>\n\u003clinearGradient id=\"accent\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\">\n\u003cstop offset=\"0%\" stop-color=\"#1e52d8\"/>\n\u003cstop offset=\"100%\" stop-color=\"#0d826e\"/>\n\u003c/linearGradient>\n\u003cfilter id=\"sh\" x=\"-15%\" y=\"-15%\" width=\"140%\" height=\"140%\">\n\u003cfeDropShadow dx=\"0\" dy=\"10\" stdDeviation=\"12\" flood-color=\"#151b26\" flood-opacity=\"0.12\"/>\n\u003c/filter>\n\u003c/defs>\n\u003crect width=\"700\" height=\"390\" fill=\"#f7f5f0\"/>\n\u003crect width=\"700\" height=\"390\" fill=\"url(#grid)\" opacity=\".7\"/>\n\u003c!-- Binder rings on left edge -->\n\u003cg fill=\"#f7f5f0\" stroke=\"#c8c2b7\" stroke-width=\"2\">\n\u003ccircle cx=\"24\" cy=\"76\" r=\"7\"/>\n\u003ccircle cx=\"24\" cy=\"146\" r=\"7\"/>\n\u003ccircle cx=\"24\" cy=\"244\" r=\"7\"/>\n\u003ccircle cx=\"24\" cy=\"314\" r=\"7\"/>\n\u003c/g>\n\u003cline x1=\"46\" y1=\"0\" x2=\"46\" y2=\"390\" stroke=\"#e2ddd4\" stroke-width=\"1.2\"/>\n\u003c!-- Left typography -->\n\u003cg transform=\"translate(76,126)\" font-family=\"-apple-system,'PingFang SC','Microsoft YaHei',system-ui,sans-serif\">\n\u003crect x=\"0\" y=\"-34\" width=\"112\" height=\"24\" rx=\"12\" fill=\"#e6f3ef\"/>\n\u003ccircle cx=\"15\" cy=\"-22\" r=\"4\" fill=\"#0d826e\"/>\n\u003ctext x=\"26\" y=\"-17.5\" font-size=\"12.5\" font-weight=\"600\" fill=\"#0b6b5a\">LIVEPAGE 01\u003c/text>\n\u003ctext y=\"34\" font-size=\"44\" font-weight=\"700\" letter-spacing=\"-1\" fill=\"#151922\">活页使用指南\u003c/text>\n\u003ctext y=\"82\" font-size=\"19.5\" fill=\"#525b6b\">把一句话，变成可点可改的活页\u003c/text>\n\u003cg transform=\"translate(0,118)\">\n\u003crect width=\"72\" height=\"28\" rx=\"14\" fill=\"#151922\"/>\n\u003ctext x=\"36\" y=\"18.5\" text-anchor=\"middle\" font-size=\"12.5\" font-weight=\"600\" fill=\"#ffffff\">实景演练\u003c/text>\n\u003crect x=\"82\" width=\"76\" height=\"28\" rx=\"14\" fill=\"#ffffff\" stroke=\"#d9d4cb\"/>\n\u003ctext x=\"120\" y=\"18.5\" text-anchor=\"middle\" font-size=\"12.5\" fill=\"#3a4352\">灵感拼装\u003c/text>\n\u003crect x=\"168\" width=\"72\" height=\"28\" rx=\"14\" fill=\"#ffffff\" stroke=\"#d9d4cb\"/>\n\u003ctext x=\"204\" y=\"18.5\" text-anchor=\"middle\" font-size=\"12.5\" fill=\"#3a4352\">3 步上手\u003c/text>\n\u003c/g>\n\u003c/g>\n\u003c!-- Right layered loose-leaf sheets -->\n\u003cg transform=\"translate(430,52)\">\n\u003crect x=\"26\" y=\"24\" width=\"206\" height=\"262\" rx=\"16\" fill=\"#ebe7df\" transform=\"rotate(6 129 155)\"/>\n\u003crect x=\"10\" y=\"12\" width=\"206\" height=\"262\" rx=\"16\" fill=\"#ffffff\" stroke=\"#ded9cf\" transform=\"rotate(2.5 113 143)\"/>\n\u003cg filter=\"url(#sh)\">\n\u003crect width=\"208\" height=\"264\" rx=\"16\" fill=\"#ffffff\" stroke=\"#dad5cb\"/>\n\u003crect x=\"18\" y=\"18\" width=\"172\" height=\"68\" rx=\"10\" fill=\"url(#accent)\"/>\n\u003ctext x=\"32\" y=\"45\" font-family=\"ui-monospace,Menlo,monospace\" font-size=\"11\" fill=\"#c7e6ff\">/livepage\u003c/text>\n\u003ctext x=\"32\" y=\"69\" font-family=\"-apple-system,'PingFang SC',sans-serif\" font-size=\"15.5\" font-weight=\"650\" fill=\"#ffffff\">看板 · 计时 · 投票\u003c/text>\n\u003c!-- Mini interactive preview inside card -->\n\u003crect x=\"18\" y=\"102\" width=\"172\" height=\"36\" rx=\"8\" fill=\"#f7f6f2\"/>\n\u003ccircle cx=\"34\" cy=\"120\" r=\"6\" fill=\"#0d826e\"/>\n\u003crect x=\"48\" y=\"116\" width=\"96\" height=\"8\" rx=\"4\" fill=\"#151922\" opacity=\".82\"/>\n\u003crect x=\"18\" y=\"148\" width=\"172\" height=\"36\" rx=\"8\" fill=\"#f7f6f2\"/>\n\u003ccircle cx=\"34\" cy=\"166\" r=\"6\" fill=\"#2255d4\"/>\n\u003crect x=\"48\" y=\"162\" width=\"118\" height=\"8\" rx=\"4\" fill=\"#2255d4\" opacity=\".42\"/>\n\u003crect x=\"18\" y=\"198\" width=\"172\" height=\"46\" rx=\"8\" fill=\"#f2f6ff\" stroke=\"#d5e2fc\"/>\n\u003cpath d=\"M32 232 L62 222 L92 226 L124 212 L156 216 L176 205\" fill=\"none\" stroke=\"#2255d4\" stroke-width=\"2.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>\n\u003ccircle cx=\"176\" cy=\"205\" r=\"3.5\" fill=\"#0d826e\"/>\n\u003c/g>\n\u003c/g>\n\u003c/svg>\n"
const shareCaptureScript="// Runs in the rendered viewer frame. Only rendered elements/text and rasterized media leave it.\nfunction shareViewCapture(nonce,schema,limits){\n const {port1,port2}=new MessageChannel(), tags=new Set(schema.tags), styles=schema.styles\n const maxNodes=4000, maxBytes=limits.viewBytes\n const win=window, doc=document\n const getStyle=win.getComputedStyle.bind(win),getRect=Function.call.bind(Element.prototype.getBoundingClientRect)\n const elementAt=doc.elementFromPoint.bind(doc),createRange=doc.createRange.bind(doc)\n const invisibleTags=new Set(['script','style','link','meta','template','noscript','head','base','iframe','frame','object','embed','audio','source','track','title'])\n const clip=(a,b)=>({left:Math.max(a.left,b.left),right:Math.min(a.right,b.right),top:Math.max(a.top,b.top),bottom:Math.min(a.bottom,b.bottom)})\n const positive=r=>r&&r.right>r.left&&r.bottom>r.top\n const within=(a,b)=>a.left>=b.left-0.5&&a.right\u003c=b.right+0.5&&a.top>=b.top-0.5&&a.bottom\u003c=b.bottom+0.5\n const alphaZero=c=>c==='transparent'||/^rgba\\([^)]*,\\s*0(?:\\.0+)?\\s*\\)$/.test(c||'')\n let count=0\n function isCovered(el,rect){\n  const x=(rect.left+rect.right)/2,y=(rect.top+rect.bottom)/2\n  if(x\u003c0||y\u003c0||x>=win.innerWidth||y>=win.innerHeight)return false\n  const top=elementAt(x,y)\n  return !!top&&top!==el&&!el.contains(top)&&!top.contains(el)\n }\n function filterText(node,limit,css){\n  const raw=node.textContent||''\n  if(!raw||alphaZero(css.color)||parseFloat(css.fontSize)\u003c=0)return ''\n  const range=createRange();range.selectNodeContents(node)\n  const rects=[...range.getClientRects()].filter(positive)\n  if(!rects.length)return /^\\s+$/.test(raw)?raw:''\n  if(rects.every(r=>within(r,limit)&&!isCovered(node.parentElement,r)))return raw\n  if(raw.length>12000)return ''\n  let result=''\n  for(let i=0;i\u003craw.length;){\n   const size=raw.codePointAt(i)>0xffff?2:1\n   range.setStart(node,i);range.setEnd(node,i+size)\n   const rs=[...range.getClientRects()].filter(positive)\n   if(rs.some(r=>within(r,limit)&&!isCovered(node.parentElement,r)))result+=raw.slice(i,i+size)\n   i+=size\n  }\n  range.detach?.()\n  return result\n }\n function computed(css){\n  const result={}\n  for(const key of styles){\n   const value=css.getPropertyValue(key)\n   if(value&&value.length\u003c=512&&!/url\\s*\\(|expression\\s*\\(|var\\s*\\(/i.test(value))result[key]=value\n  }\n  // Keep safe CSS gradients without copying raw background URLs.\n  const image=css.backgroundImage\n  if(image&&/^(linear|radial|conic|repeating-linear|repeating-radial)-gradient\\(/i.test(image)&&!image.includes('url('))result['background-image']=image\n  return result\n }\n async function raster(el,tag,rect,limit,css){\n  const visible=clip(rect,limit)\n  if(!positive(visible))return null\n  let source=el\n  if(tag==='svg'){\n   const clone=el.cloneNode(true)\n   clone.setAttribute('xmlns','http://www.w3.org/2000/svg')\n   clone.setAttribute('width',String(Math.max(1,rect.width)))\n   clone.setAttribute('height',String(Math.max(1,rect.height)))\n   const srcEls=[el,...el.querySelectorAll('*')], dstEls=[clone,...clone.querySelectorAll('*')]\n   srcEls.forEach((x,i)=>{const c=getStyle(x);for(const k of ['fill','stroke','stroke-width','stroke-linecap','stroke-linejoin','font-family','font-size','font-weight','color','opacity'])dstEls[i]?.setAttribute(k,c.getPropertyValue(k))})\n   source=new Image()\n   source.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(clone))\n   await source.decode()\n  }\n  const sw=source.naturalWidth||source.videoWidth||source.width,sh=source.naturalHeight||source.videoHeight||source.height\n  if(!Number.isFinite(sw)||!Number.isFinite(sh)||sw\u003c=0||sh\u003c=0)return null\n  const ratio=Math.min(1,1200/Math.max(visible.right-visible.left,visible.bottom-visible.top))\n  const canvas=doc.createElement('canvas');canvas.width=Math.max(1,Math.round((visible.right-visible.left)*ratio));canvas.height=Math.max(1,Math.round((visible.bottom-visible.top)*ratio))\n  const ctx=canvas.getContext('2d')\n  ctx.scale(ratio,ratio)\n  let dw=rect.width,dh=rect.height\n  if(tag==='img'||tag==='video'){\n   const fit=css.objectFit\n   if(fit==='cover'||fit==='contain'||fit==='scale-down'){\n    const k=fit==='cover'?Math.max(dw/sw,dh/sh):Math.min(dw/sw,dh/sh,fit==='scale-down'?1:Infinity)\n    dw=sw*k;dh=sh*k\n   }else if(fit==='none'){dw=sw;dh=sh}\n  }\n  const pos=(css.objectPosition||'50% 50%').split(/\\s+/)\n  const offset=(space,p)=>/^-?\\d+(\\.\\d+)?%$/.test(p)?space*parseFloat(p)/100: /^-?\\d+(\\.\\d+)?px$/.test(p)?parseFloat(p):space/2\n  ctx.drawImage(source,rect.left-visible.left+offset(rect.width-dw,pos[0]),rect.top-visible.top+offset(rect.height-dh,pos[1]||'50%'),dw,dh)\n  const png=canvas.toDataURL('image/png')\n  if(png.length>limits.rasterUrlBytes)throw Error('当前视图图片过大')\n  return png\n }\n async function visit(el,limit,depth=0){\n  if(++count>maxNodes||depth>80)throw Error('当前视图过大')\n  const tag=el.localName.toLowerCase()\n  if(invisibleTags.has(tag)||el.hidden||tag==='input'&&el.type==='hidden')return null\n  const css=getStyle(el)\n  if(css.display==='none'||css.visibility!=='visible'||parseFloat(css.opacity)\u003c=0.01||css.contentVisibility==='hidden'||css.clipPath&&css.clipPath!=='none'||css.clip&&css.clip!=='auto'||css.maskImage&&css.maskImage!=='none'||css.filter&&css.filter!=='none')return null\n  const rect=getRect(el)\n  const body=el===doc.body\n  if(!body&&css.display!=='contents'&&(!positive(rect)||!positive(clip(rect,limit))))return null\n  if(!body&&isCovered(el,rect)&&el.childElementCount===0)return null\n  const node={tag:tags.has(tag)?tag:css.display.startsWith('inline')?'span':'div',style:computed(css),children:[]}\n  if(tag==='a')node.tag='span'\n  if(body)node.tag='div'\n  if(['svg','img','canvas','video'].includes(tag)){\n   try{\n    const png=await raster(el,tag,rect,limit,css)\n    if(!png){node.tag='div';return node}\n    node.tag='img';node.png=png\n    return node\n   }catch(e){throw Error('当前视图含无法安全捕获的图像，请先调整页面后再分享')}\n  }\n  if(tag==='select'){\n   node.children=[{tag:'option',selected:true,children:[el.selectedOptions[0]?.textContent||'']}]\n   return node\n  }\n  if(tag==='textarea'||tag==='input'){\n   // Do not publish hidden form values, password characters or clipped offscreen text.\n   const type=tag==='input'?el.type:'text'\n   if(tag==='input')node.inputType=type\n   if(['checkbox','radio'].includes(type)){node.checked=el.checked;return node}\n   let value=type==='password'?'•'.repeat(Math.min(el.value.length,100)):type==='file'?'':String(el.value||'')\n   const c=doc.createElement('canvas').getContext('2d');c.font=css.font\n   const available=el.clientWidth-parseFloat(css.paddingLeft||0)-parseFloat(css.paddingRight||0)\n   if(c.measureText(value).width>available){\n    const offset=el.scrollLeft||0\n    let start=0,x=0\n    while(start\u003cvalue.length&&x\u003coffset){x+=c.measureText(value[start]).width;start++}\n    let end=start,used=0\n    while(end\u003cvalue.length&&used+c.measureText(value[end]).width\u003c=available){used+=c.measureText(value[end]).width;end++}\n    value=value.slice(start,end)\n   }\n   if(tag==='textarea')node.children=[value];else node.value=value\n   return node\n  }\n  if(tag==='details')node.open=el.open\n  if(tag==='td'||tag==='th'){node.colSpan=el.colSpan;node.rowSpan=el.rowSpan}\n  let nextLimit=limit\n  if(!body){\n   const x=/^(hidden|clip|auto|scroll)$/.test(css.overflowX),y=/^(hidden|clip|auto|scroll)$/.test(css.overflowY)\n   if(x||y)nextLimit=clip(limit,{left:x?rect.left:-Infinity,right:x?rect.right:Infinity,top:y?rect.top:-Infinity,bottom:y?rect.bottom:Infinity})\n  }\n  // Only the visible summary of a collapsed details is copied.\n  for(const child of el.childNodes){\n   if(tag==='details'&&!el.open&&!(child.nodeType===1&&child.localName==='summary'))continue\n   if(child.nodeType===3){const value=filterText(child,nextLimit,css);if(value)node.children.push(value)}\n   else if(child.nodeType===1){const c=await visit(child,nextLimit,depth+1);if(c)node.children.push(c)}\n  }\n  return node\n }\n port1.onmessage=async e=>{\n  if(e.data?.kind!=='capture'||typeof e.data.id!=='string')return\n  try{\n   if(doc.readyState==='loading')await new Promise(resolve=>doc.addEventListener('DOMContentLoaded',resolve,{once:true}))\n   count=0\n   const width=win.innerWidth\n   const height=Math.max(doc.documentElement.scrollHeight,win.innerHeight)\n   if(!doc.body||width\u003c1||width>4096)throw Error('当前视图不可用')\n   const root=await visit(doc.body,{left:0,right:width,top:-win.scrollY,bottom:height-win.scrollY})\n   const view={width,root}\n   if(!root||new TextEncoder().encode(JSON.stringify(view)).length>maxBytes)throw Error('当前视图过大，请缩小内容后再分享')\n   port1.postMessage({id:e.data.id,view})\n  }catch(error){port1.postMessage({id:e.data.id,error:String(error?.message||'无法捕获当前视图')})}\n }\n parent.postMessage({kind:'share-view-ready',nonce},'*',[port2])\n}\n"
const shareViewSchema={
  "tags": ["div","span","main","header","footer","section","article","aside","nav","h1","h2","h3","h4","h5","h6","p","b","strong","em","i","u","small","time","blockquote","pre","code","ul","ol","li","dl","dt","dd","table","thead","tbody","tfoot","tr","th","td","caption","hr","br","label","button","select","option","input","textarea","details","summary","address","figure","figcaption","mark","sub","sup","img"],
  "styles": ["display","visibility","position","top","right","bottom","left","z-index","width","height","min-width","min-height","max-width","max-height","box-sizing","margin-top","margin-right","margin-bottom","margin-left","padding-top","padding-right","padding-bottom","padding-left","border-top-width","border-right-width","border-bottom-width","border-left-width","border-top-style","border-right-style","border-bottom-style","border-left-style","border-top-color","border-right-color","border-bottom-color","border-left-color","border-radius","box-shadow","background-color","background-image","color","font-family","font-size","font-weight","font-style","font-variant-numeric","line-height","letter-spacing","text-align","text-transform","text-decoration-line","text-decoration-color","text-decoration-style","text-indent","text-shadow","white-space","word-break","overflow-wrap","text-overflow","direction","vertical-align","opacity","overflow-x","overflow-y","flex-direction","flex-wrap","flex-grow","flex-shrink","flex-basis","align-items","align-self","align-content","justify-content","justify-items","justify-self","row-gap","column-gap","grid-template-columns","grid-template-rows","grid-auto-flow","grid-auto-columns","grid-auto-rows","grid-column-start","grid-column-end","grid-row-start","grid-row-end","order","transform","transform-origin","float","clear","list-style-type","list-style-position","table-layout","border-collapse","border-spacing","caption-side","object-fit","object-position","appearance","cursor"]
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
    plug: 'M9 3v4M15 3v4M6.5 7h11v3.5a5.5 5.5 0 0 1-11 0zM12 16v5'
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
      --bg: #f6f7f9;
      --surface: #ffffff;
      --surface-2: #f1f3f7;
      --ink: #141923;
      --sub: #556074;
      --muted: #727e92;
      --border: #e2e6ee;
      --border-strong: #cdd4e0;
      --blue: #2e60e5;
      --blue-hover: #214fc9;
      --blue-soft: #edf2fe;
      --jade: #09816a;
      --jade-soft: #e6f5f1;
      --jade-border: #b3e1d6;
      --amber: #9f5207;
      --amber-soft: #fef5e6;
      --amber-border: #f3ce88;
      --danger: #c72c3b;
      --danger-soft: #fdf0f1;
      --shadow-sm: 0 1px 2px rgba(17, 25, 40, .05);
      --shadow-md: 0 8px 24px -6px rgba(17, 32, 68, .12), 0 2px 6px -2px rgba(17, 32, 68, .05);
      --shadow-pop: 0 14px 36px -8px rgba(15, 23, 42, .18), 0 0 0 1px var(--border);
    }
    :host([data-night]) {
      --bg: #15171c;
      --surface: #1e2128;
      --surface-2: #272b35;
      --ink: #eef1f6;
      --sub: #a5afc2;
      --muted: #808b9f;
      --border: #2f3441;
      --border-strong: #41485a;
      --blue: #6490ff;
      --blue-hover: #7ca2ff;
      --blue-soft: rgba(100, 144, 255, .15);
      --jade: #38cba9;
      --jade-soft: rgba(56, 203, 169, .14);
      --jade-border: rgba(56, 203, 169, .34);
      --amber: #f4b65b;
      --amber-soft: rgba(244, 182, 91, .14);
      --amber-border: rgba(244, 182, 91, .34);
      --danger: #f5737f;
      --danger-soft: rgba(245, 115, 127, .14);
      --shadow-sm: 0 1px 2px rgba(0, 0, 0, .24);
      --shadow-md: 0 10px 28px -6px rgba(0, 0, 0, .42);
      --shadow-pop: 0 16px 38px -8px rgba(0, 0, 0, .55), 0 0 0 1px var(--border);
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
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 18px;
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
      top: 10px;
      left: 10px;
      display: flex;
      gap: 6px;
      pointer-events: none;
    }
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
    @container (min-width: 1360px) {
      #cards { grid-template-columns: repeat(4, minmax(0, 1fr)); }
    }
    @container (max-width: 920px) {
      #cards { grid-template-columns: repeat(2, minmax(0, 1fr)); }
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
    }
    @container (max-width: 500px) {
      #cards { grid-template-columns: 1fr; }
      #canvas { padding: 6px; }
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
          <label class="search-box">
            ${icon('search', 15)}
            <input id="query" type="text" placeholder="搜索活页或分类" autocomplete="off">
            <button type="button" id="clear-q" class="clear-q" hidden title="清除搜索" aria-label="清除搜索">${icon('close', 13)}</button>
            <span class="kbd" id="search-kbd">/</span>
          </label>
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
        </div>
      </div>

      <div class="grow"></div>

      <div class="seg seg-viewport" role="group" aria-label="预览宽度">
        ${bt('wide', 'monitor', '', 'active', '桌面宽度')}
        ${bt('narrow', 'phone', '', '', '手机宽度 (390px)')}
      </div>
      ${bt('run', 'reload', '', 'btn-icon', '重新运行页面')}
      ${bt('full', 'max', '', 'btn-icon', '全屏查看')}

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
        <iframe id="page" title="活页预览" sandbox="allow-scripts" allow="clipboard-write" referrerpolicy="no-referrer"></iframe>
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
  let capturePort=null, captureListener=null, capturePending=null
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

  const writeLocal = list => writeStore(localKey(scopeId),list.filter(a=>!a.indexedImport))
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

  function syncTheme() {
    const night = document.documentElement.classList.contains('dark') ||
      (() => { const c = getComputedStyle(el.parentNode || document.body).color.match(/\d+/g); return !!c && +c[0] > 170 })()
    const prev = el.hasAttribute('data-night')
    el.toggleAttribute('data-night', night)
    if (prev !== night && !page) render()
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
    return identify({...previous,name:'活页使用指南.v1.livepage.html',base:GUIDE_BASE,n:1,local:true,example:true,createdAt:guideCreatedAt,html:guideHTML})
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
      const fresh = lastKey && next.filter(x => !catalog.some(a => a.name === x.name)).length
      lastKey = skipped ? '' : key
      applyCatalog(next)
      setSync(
        skipped ? `已同步 (${skipped} 项跳过)` : '已同步 · 全局目录',
        skipped ? 'warn' : 'ok',
         `自动收录全局目录下的 *.vN.livepage.html，当前共 ${catalog.length} 张全局活页${skipped ? `，${skipped} 项超限或读取失败` : ''}。单文件上限 10 MiB。`
      )
      if (fresh) notify(`已自动收录 ${fresh} 项更新`)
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

  function sandbox(s, preview) {
    const csp = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'; script-src " + (preview ? "'none'" : "'unsafe-inline'")
    const head = '<!doctype html><meta http-equiv="Content-Security-Policy" content="' + csp + '"><style>body{margin:0}</style>'
    if (!preview) return head + s.replace(/<meta\s+[^>]*http-equiv\s*=\s*["']?refresh[^>]*>/gi, '')
    const tpl = document.createElement('template')
    tpl.innerHTML = s
    tpl.content.querySelectorAll('script,meta,iframe,object,embed,link,base,noscript,template,foreignObject,animate,set').forEach(e => e.remove())
    for (const node of tpl.content.querySelectorAll('*')) {
      for (const attr of [...node.attributes]) if (/^on/i.test(attr.name)) node.removeAttribute(attr.name)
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
    const bridge='<script>'+shareCaptureScript+';shareViewCapture('+JSON.stringify(nonce)+','+JSON.stringify(shareViewSchema)+','+JSON.stringify(fileLimits)+');<\/script>'
    frame.srcdoc=sandbox(bridge+html,false)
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
  const trashVersionList=files=>'<div class="cat-choice-list">'+files.map(name=>'<div class="line">'+esc(name)+'</div>').join('')+'</div>'
  async function confirmRecycle(a){
    const seq=++trashUiEpoch,current=()=>!signal.aborted&&dlg.open&&seq===trashUiEpoch
    box('移至回收站',a.title,'<p id="trash-inspecting">正在核对所有版本…</p>')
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
  async function confirmPurge(record){
    const seq=++trashUiEpoch,current=()=>!signal.aborted&&dlg.open&&seq===trashUiEpoch
    box('彻底删除','正在核对这条回收记录。','<p id="trash-purge-loading">正在读取版本…</p>')
    try{
      const data=await apiGet('/livepage-api/trash/purge-inspect?id='+encodeURIComponent(record.id))
      if(!current()||!$('#trash-purge-loading'))return
      if(data.id!==record.id||!Array.isArray(data.files)||!data.files.length||!data.files.every(f=>typeof f==='string'&&pattern.test(f)&&f.match(pattern)[1]===data.files[0].match(pattern)[1])||!(/^[a-f0-9]{24}$/.test(data.revision)))throw Error('无法核对回收记录')
      const title=data.files[0].match(pattern)[1]
      box('彻底删除','将永久删除回收站中「'+title+'」的全部 '+data.files.length+' 个版本。',
        '<p class="share-note">'+esc(trashRecordLabel(data))+'</p><p class="danger" role="note"><b>此操作不可恢复。</b> 请确认以下版本不再需要。全局目录中的同名活页和数据文件不会被删除。</p>'+trashVersionList(data.files)+'<p id="trash-purge-error" class="field-error" role="alert" hidden></p><div class="bar"><button id="trash-purge-cancel" class="btn-outline">取消</button><button id="trash-purge-confirm" class="btn-primary" style="background:var(--danger);border-color:var(--danger)">确认彻底删除</button></div>')
      on('#trash-purge-cancel',()=>void showTrash())
      on('#trash-purge-confirm',async()=>{
        if(!current())return
        const button=$('#trash-purge-confirm');button.disabled=true;button.textContent='正在删除…'
        const cancel=$('#trash-purge-cancel');cancel.disabled=true
        try{
          const result=await trashPost('purge',{id:record.id,revision:data.revision})
          if(signal.aborted)return
          if(result.id!==record.id||!Array.isArray(result.purged)||result.purged.length!==data.files.length)throw Error('无法确认删除结果，请刷新核对')
          if(current()&&$('#trash-purge-confirm'))void showTrash()
          notify('已彻底删除该回收记录')
        }catch(e){if(!signal.aborted){if(current()&&button.isConnected){const error=$('#trash-purge-error');error.textContent=e.message;error.hidden=false;error.scrollIntoView({block:'nearest'});cancel.disabled=false;button.textContent='重新核对';button.disabled=false;button.onclick=()=>void confirmPurge(record)}else notify(e.message)}}
      })
    }catch(e){
      if(current()&&$('#trash-purge-loading')){
        box('彻底删除','无法核对回收记录','<p class="danger">'+esc(e.message)+'</p><div class="bar"><button id="trash-purge-back" class="btn-outline">返回回收站</button></div>')
        on('#trash-purge-back',()=>void showTrash())
      }
    }
  }
  async function showTrash(){
    const seq=++trashUiEpoch,current=()=>!signal.aborted&&dlg.open&&seq===trashUiEpoch
    box('回收站','可恢复全部历史版本，也可彻底删除不再需要的记录。','<p id="trash-loading">正在读取回收站…</p>')
    try{
      const result=await apiGet('/livepage-api/trash')
      if(!current()||!$('#trash-loading'))return
      if(!Array.isArray(result.records))throw Error('回收站记录无效')
      const records=result.records.filter(x=>typeof x.id==='string'&&/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(x.id)&&Array.isArray(x.files)&&x.files.length&&x.files.every(f=>typeof f==='string'&&pattern.test(f)))
      box('回收站','可恢复全部历史版本，也可彻底删除不再需要的记录。','<div id="trash-list">'+(records.length?records.map((x,i)=>'<div class="share-entry" data-trash-id="'+esc(x.id)+'"><b>'+esc(x.files[0].match(pattern)[1])+'</b><p class="share-note">'+x.files.length+' 个版本 · '+esc(trashRecordLabel(x))+'</p>'+trashVersionList(x.files)+'<p id="trash-restore-error-'+i+'" class="field-error" role="alert" hidden></p><div class="bar"><button id="trash-restore-'+i+'" class="btn-outline">恢复</button><button id="trash-purge-'+i+'" class="btn-outline danger">彻底删除</button></div></div>').join(''):'<p>回收站为空。</p>')+'</div>')
      records.forEach((x,i)=>on('#trash-purge-'+i,()=>void confirmPurge(x)))
      records.forEach((x,i)=>on('#trash-restore-'+i,async()=>{
        const button=$('#trash-restore-'+i);button.disabled=true
        try{
          const restored=await trashPost('restore',{id:x.id})
          if(signal.aborted)return
          if(!Array.isArray(restored.restored)||!restored.restored.length)throw Error('无法确认恢复结果，请刷新核对')
          scanEpoch++;lastKey='';void scan(true);notify('已恢复活页及历史版本')
          if(current()&&$('#trash-list'))void showTrash()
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
    const seq=++shareUiEpoch, current=()=>seq===shareUiEpoch&&!signal.aborted&&dlg.open&&version===a
    box('局域网分享',a.title,'<p id="share-loading">正在读取本机分享服务…</p>')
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
    box('局域网分享管理','查看并停止正在运行的本机分享服务。','<p id="share-loading">正在读取本机分享服务…</p>')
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
      return Number(!!spec(b)) - Number(!!spec(a)) || Number(!!meta(b).star) - Number(!!meta(a).star) || b.n - a.n || a.title.localeCompare(b.title, 'zh')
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

      return `<article tabindex="0" class="card${starred ? ' starred' : ''}" data-i="${i}">
        <div class="cover">
          <iframe tabindex="-1" loading="lazy" sandbox="" referrerpolicy="no-referrer" title="${esc(a.title)} 预览"></iframe>
          ${sp ? `<div class="cover-badges"><span class="live-badge"><i></i>${esc(sp.shortLabel)}</span></div>` : ''}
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
      const cv = card.querySelector('.cover')
      const iframe = cv.querySelector('iframe')
      resizeObs.observe(cv)
      iframe.onload = () => iframe.classList.add('ready')
      iframe.srcdoc = sandbox(a.example?exampleCover(a):a.html, true)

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

  function openPage(a) {
    livePaused = false
    activeTrustKey = null
    sessionGrant = null
    page = { ...a }
    version = a
    $('#lib').hidden = true
    $('#viewer').hidden = false
    el.scrollTop = 0
    prefs[itemKey(a)] = { ...meta(a), time: Date.now() }
    writeStore(storage + 'prefs', prefs)
    const versions = a.versions || [a]
    $('#versions').innerHTML = versions.map((t, idx) => `<option value="${t.n}">V${t.n}${idx === 0 && versions.length > 1 ? ' · 最新' : ''}</option>`).join('')
    $('#versions').hidden = versions.length <= 1
    $('#menu-copy').hidden = !!a.local
    $('#menu-remove-label').textContent = a.example?'隐藏示例':a.local ? '移除本地导入' : '移至回收站'
    $('#edit').disabled = !!a.local
    $('#edit').hidden = !!a.local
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
    const extra = page.example ? (page.base === GUIDE_BASE ? '面向新手的功能介绍与常用指令，隐藏示例不影响全局目录文件。' : '按全部未归档会话汇总最近的文本变更，隐藏示例不影响全局目录文件。') : page.local ? '仅存在当前浏览器，未写入全局目录。' : '修改将打开 DSH 会话；移至回收站可在当前页面确认并恢复。'
    $('#file-info-pop').textContent = `${pathText}。${extra}`
  }

  function closeViewer(rescan = true) {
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
  on('#full', () => $('.frame-shell').requestFullscreen().catch(() => notify('当前环境不支持全屏')))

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
    if (!e.target.closest('.menu-wrap') && !e.target.closest('.live-capsule-wrap') && !e.target.closest('.cat-more-wrap')) closePopovers()
  })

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
  $('#query').oninput = render
  on('#clear-q', () => { $('#query').value = ''; $('#query').focus(); render() })

  on('#reset-filter', resetFilters)
  on('#refresh', () => scan(true))

  // Keyboard shortcuts: '/' focuses search, 'Esc' closes popovers or returns from viewer
  const onKey = e => {if(dlg.open||el.hidden)return
    if (e.key === 'Escape') {
      if (!$('#live-popover').hidden || !$('#more-menu').hidden || !$('#cat-more-pop').hidden) { closePopovers(); return }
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
    root.replaceChildren()
  }
}
return {inject:['slots','workspaces','sessions','uiWorkspace','conversation','remote','remote.skills'],apply}
}})
