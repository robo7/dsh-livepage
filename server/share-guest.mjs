// Outer shell stays package-owned with a strict CSP; the livepage HTML runs in
// an opaque-origin sandboxed iframe with no host, network, or Agent access.
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'

const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const seed=x=>JSON.stringify(x).replaceAll('<','\\u003c').replaceAll('>','\\u003e').replaceAll('&','\\u0026')
const hash=x=>"'sha256-"+createHash('sha256').update(x).digest('base64')+"'"

const controller=`'use strict';(()=>{
 const initEl=document.getElementById('lp-init'),frame=document.getElementById('lp-frame'),status=document.getElementById('lp-status');
 let current=JSON.parse(initEl.textContent);initEl.remove();
 let port=null,timer=null,waiting=false,stopped=false,errors=0;
 let cachedFiles=null,cachedFilesRev=0,sentFilesRev=0,sentDataRev=-1,sentPageStateRev=-1,sentTheme='',fetchingFiles=false;
 const cover=msg=>{status.textContent=msg;status.hidden=!msg;frame.hidden=!!msg};
 const push=msg=>{if(!port)return false;try{port.postMessage(msg);return true}catch{return false}};
 const syncToFrame=()=>{
   if(!port)return;
   if(current.theme&&current.theme!==sentTheme){if(push({kind:'theme',theme:current.theme}))sentTheme=current.theme}
   if(current.hasData&&current.revision!==sentDataRev){if(push({kind:'data',data:current.data,at:current.updatedAt}))sentDataRev=current.revision}
   if((current.pageStateRevision||0)>sentPageStateRev){
     if(push({kind:'page-state',value:current.hasPageState?current.pageState:null,at:current.updatedAt}))sentPageStateRev=current.pageStateRevision||0;
   }
   if(current.filesRevision>sentFilesRev){
     if(cachedFilesRev===current.filesRevision&&cachedFiles){
       if(push({kind:'files',files:cachedFiles}))sentFilesRev=cachedFilesRev;
     }else void pullFiles(current.filesRevision);
   }
 };
 const pullFiles=async targetRev=>{
   if(fetchingFiles||stopped||!targetRev||targetRev<=cachedFilesRev)return;
   fetchingFiles=true;
   try{
     const r=await fetch(location.pathname+'/files',{credentials:'same-origin',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)});
     if(r.status===401){stopped=true;location.replace(location.pathname);return}
     if(r.status===404||r.status===410){if(current.poll){stopped=true;cover('分享已停止')}return}
     if(!r.ok)return;
     const payload=await r.json();
     if(payload&&Array.isArray(payload.files)&&payload.filesRevision>=cachedFilesRev){
       cachedFiles=payload.files;
       cachedFilesRev=payload.filesRevision;
       syncToFrame();
     }
   }catch{}
   finally{fetchingFiles=false;if(!stopped&&current.filesRevision>cachedFilesRev)setTimeout(()=>pullFiles(current.filesRevision),1200)}
 };
 const draw=()=>{
   if(current.status==='revoked'){cover('已停止同步：授权来源已改变，请联系分享者重新分享。');return}
   if(current.status==='paused'){cover('后台同步已暂停。请联系分享者检查数据源。');return}
   cover('');
   if(current.filesRevision>cachedFilesRev)void pullFiles(current.filesRevision);
   syncToFrame();
 };
 window.addEventListener('message',e=>{
   if(port||e.source!==frame.contentWindow||e.data?.kind!=='lp-guest-ready'||e.data?.nonce!==current.frameNonce||!e.ports[0])return;
   port=e.ports[0];
   draw();
 });
 const check=async()=>{
   if(!current.poll||waiting||stopped)return;waiting=true;clearTimeout(timer);
   try{
     const r=await fetch(location.pathname+'/state',{credentials:'same-origin',cache:'no-store',redirect:'error',headers:{'If-None-Match':'"'+current.revision+'"'},signal:AbortSignal.timeout(6000)});
     if(r.status===401){stopped=true;location.replace(location.pathname);return}
     if(r.status===404||r.status===410){stopped=true;cover('分享已停止');return}
     if(r.status===304){if(errors){errors=0;draw()}return}
     if(!r.ok)throw Error();
     const next=await r.json();
     if(next.revision>=current.revision){
       current={...current,...next,frameNonce:current.frameNonce,poll:current.poll};
       draw();
     }
     errors=0;
   }catch{errors++;cover('暂时无法连接分享服务，正在重试…')}
   finally{waiting=false;if(!stopped&&current.poll)timer=setTimeout(check,errors?Math.min(30000,2000*errors):document.hidden?8000:2000)}
 };
 draw();
 if(current.poll){
   timer=setTimeout(check,2000);
   document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()});
   addEventListener('pagehide',()=>{clearTimeout(timer);stopped=true});
   addEventListener('pageshow',ev=>{if(ev.persisted){stopped=false;check()}});
 }
})();`

const shellCSS='html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#fff}[hidden]{display:none!important}#lp-frame{border:0;width:100%;height:100%;display:block;background:#fff}#lp-status{margin:10vh auto;padding:20px;max-width:520px;text-align:center;font:15px/1.6 system-ui,sans-serif;color:#475569}'

const shellPolicy="default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'self'; frame-src 'self'; script-src "+hash(controller)+"; base-uri 'none'; frame-ancestors 'none'; form-action 'none'; object-src 'none'"

export const framePolicy="default-src 'none'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'; script-src 'unsafe-inline'"

function guestFrameBridge(nonce,theme,includeState){
  const applyTheme=t=>{
    if(t!=='dark'&&t!=='light')return
    document.documentElement.dataset.theme=t
    const h=document.getElementById('help')
    if(h)h.dataset.theme=t
  }
  applyTheme(theme)
  const ch=new MessageChannel(),callbacks=new Set(),stateCallbacks=new Set()
  let last=null,hasData=false,pendingFiles=null,ready=document.readyState==='complete'
  let stateLoaded=false,stateValue=null,stateAt=null,resolveStateInit
  const stateInitPromise=new Promise(resolve=>{resolveStateInit=resolve})
  const cloneJson=v=>(v===null||v===undefined?null:JSON.parse(JSON.stringify(v)))
  function applyFiles(entries){
    if(!Array.isArray(entries)||!entries.length)return
    const inputs=[...document.querySelectorAll('input[type="file"]')]
    for(const entry of entries){
      let input=null
      if(entry.inputId){
        const byId=document.getElementById(entry.inputId)
        if(byId&&byId.tagName==='INPUT'&&byId.type==='file')input=byId
      }
      if(!input&&entry.inputName)input=inputs.find(el=>el.name===entry.inputName)||null
      if(!input&&Number.isInteger(entry.inputIndex))input=inputs[entry.inputIndex]||null
      if(!input)continue
      const dt=new DataTransfer()
      for(const f of entry.files||[]){
        const bin=atob(f.base64),bytes=new Uint8Array(bin.length)
        for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i)
        dt.items.add(new File([bytes],f.name,{type:f.type||'',lastModified:f.lastModified||Date.now()}))
      }
      input.files=dt.files
      input.dispatchEvent(new Event('change',{bubbles:true}))
    }
  }
  function flush(){
    ready=true
    applyTheme(theme)
    if(pendingFiles){
      const next=pendingFiles
      pendingFiles=null
      setTimeout(()=>applyFiles(next),0)
    }
  }
  if(!ready)window.addEventListener('load',flush,{once:true})
  const guestState=Object.freeze({
    readonly:true,
    async get(){
      if(!stateLoaded)await stateInitPromise
      return cloneJson(stateValue)
    },
    async set(value){
      if(value===undefined)throw Object.assign(Error('状态数据无效'),{code:'INVALID_STATE'})
      let normalized
      try{normalized=value===null?null:JSON.parse(JSON.stringify(value))}
      catch{throw Object.assign(Error('状态数据无法序列化'),{code:'INVALID_STATE'})}
      stateLoaded=true;stateValue=normalized;stateAt=Date.now()
      return {ok:true,updatedAt:stateAt,readonly:true}
    },
    async clear(){
      stateLoaded=true;stateValue=null;stateAt=null
      return {ok:true,readonly:true}
    },
    subscribe(fn){
      if(typeof fn!=='function')return ()=>{}
      stateCallbacks.add(fn)
      if(stateLoaded){try{fn(cloneJson(stateValue),stateAt)}catch(err){console.error(err)}}
      return ()=>stateCallbacks.delete(fn)
    }
  })
  const liveApi={
    subscribe(fn){
      if(typeof fn!=='function')return ()=>{}
      callbacks.add(fn)
      if(hasData){try{fn(last.data,last.at)}catch(err){console.error(err)}}
      return ()=>callbacks.delete(fn)
    }
  }
  if(includeState)liveApi.state=guestState
  window.LivePage=Object.freeze(liveApi)
  ch.port1.onmessage=e=>{
    const msg=e.data
    if(!msg||typeof msg!=='object')return
    if(msg.kind==='data'){
      hasData=true;last={data:msg.data,at:msg.at}
      for(const fn of callbacks){try{fn(last.data,last.at)}catch(err){console.error(err)}}
    }else if(msg.kind==='page-state'){
      stateLoaded=true;stateValue=msg.value??null;stateAt=msg.at??null
      if(resolveStateInit){const r=resolveStateInit;resolveStateInit=null;r()}
      for(const fn of stateCallbacks){try{fn(cloneJson(stateValue),stateAt)}catch(err){console.error(err)}}
    }else if(msg.kind==='files'){
      if(ready)applyFiles(msg.files)
      else pendingFiles=msg.files
    }else if(msg.kind==='theme'){
      theme=msg.theme
      applyTheme(theme)
    }
  }
  parent.postMessage({kind:'lp-guest-ready',nonce},'*',[ch.port2])
}

let statsHTML
export function trustedStatsHTML(){
  if(statsHTML)return statsHTML
  const page=readFileSync(new URL('./guest-workstats.html',import.meta.url),'utf8').replace(/\r\n?/g,'\n')
  if(createHash('sha256').update(page).digest('hex')!=='63929a6b458c8cb78fffa85250b99c75528d6f42bd99a2e5c9cb5b5c11318e39')throw Error('内置访客视图不可用')
  statsHTML=page.replace('全部未归档会话','所选工作区 · 未归档会话')
  return statsHTML
}
export function readyRenderer(kind){if(kind==='stats')trustedStatsHTML();return true}

export function publicState(r){
  const status=r.source?(r.bgStatus||'live'):'live'
  const hasData=r.source?(status==='live'&&r.publicData!==null&&r.publicData!==undefined):!!r.hasData
  const data=r.source?(status==='live'?r.publicData:null):(r.hasData?r.stateData:null)
  return {
    revision:r.revision,
    status,
    updatedAt:r.updatedAt||r.startedAt,
    theme:r.theme||'',
    hasData,
    data,
    filesRevision:r.filesRevision||0,
    hasPageState:!!r.hasPageState,
    pageState:r.hasPageState?r.pageState:null,
    pageStateRevision:r.pageStateRevision||0
  }
}

export function publicFiles(r){
  return {filesRevision:r.filesRevision||0,files:Array.isArray(r.files)?r.files:[]}
}

export function guestShell(r,frameHandle,frameNonce){
  const init={...publicState(r),frameNonce,poll:!!(r.source||r.dynamic)}
  const frameSrc='/'+r.publicToken+'/frame/'+frameHandle
  const body='<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(r.title)+'</title><style>'+shellCSS+'</style></head><body><div id="lp-status" role="status" hidden></div><iframe id="lp-frame" title="'+esc(r.title)+'" sandbox="allow-scripts" referrerpolicy="no-referrer" src="'+frameSrc+'"></iframe><script type="application/json" id="lp-init">'+seed(init)+'</script><script>'+controller+'</script></body></html>'
  return {policy:shellPolicy,body}
}

export function guestFrameDocument(r,frameNonce){
  const raw=(typeof r.html==='string'?r.html:'').replace(/<meta\s+[^>]*http-equiv\s*=\s*["']?refresh[^>]*>/gi,'')
  const includeState=Boolean(r.allowState||(!r.source&&/\bLivePage\b/.test(raw)&&/\bstate\b/.test(raw)))
  const inject='<style>body{margin:0}</style><script>('+guestFrameBridge.toString()+')('+seed(frameNonce)+','+seed(r.theme||'')+','+seed(includeState)+')<\/script>'
  // Only scan the document prologue before any <body/<script/<style so strings inside JS are never matched.
  const limit=raw.slice(0,4096)
  const stop=limit.search(/<(?:body|script|style)\b/i)
  const prologue=stop>=0?limit.slice(0,stop):limit
  let body
  const headMatch=/<head\b[^>]*>/i.exec(prologue)
  if(headMatch){
    const pos=headMatch.index+headMatch[0].length
    body=raw.slice(0,pos)+inject+raw.slice(pos)
  }else{
    const htmlMatch=/<html\b[^>]*>/i.exec(prologue)
    if(htmlMatch){
      const pos=htmlMatch.index+htmlMatch[0].length
      body=raw.slice(0,pos)+inject+raw.slice(pos)
    }else{
      const stripped=raw.replace(/^\s*<!doctype\s+html[^>]*>/i,'')
      body='<!doctype html>'+inject+stripped
    }
  }
  return {policy:framePolicy,body}
}
