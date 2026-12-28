// Verified background sources for statistics and JSON livepages.
import {sharePolicy} from './share-policy.mjs'
import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {FILE_RE,globalDir,MAX_HTML_BYTES,MAX_JSON_BYTES} from './store.mjs'
import {trustedStatsHTML} from './share-guest.mjs'

const refused=()=>Object.assign(Error('来源或授权范围已改变，请重新分享'),{final:true})
const temporary=()=>Error('数据暂不可用')
const sameFile=(a,b)=>a.dev===b.dev&&a.ino===b.ino
const stamp=s=>[s.dev,s.ino,s.size,s.mtimeMs,s.ctimeMs].join(':')
const pinRoot=root=>{
  const st=fs.lstatSync(root)
  if(!st.isDirectory()||st.isSymbolicLink())throw refused()
  return {root,real:fs.realpathSync(root),st}
}
function checkRoot(p){
  const st=fs.lstatSync(p.root)
  if(!st.isDirectory()||!sameFile(st,p.st)||fs.realpathSync(p.root)!==p.real)throw refused()
}
// Open the checked ordinary file and read no more than its declared limit.
// Recheck the directory and named entry so an in-flight replacement isn't published.
function bounded(p,name,limit,previous){
  checkRoot(p)
  const file=path.join(p.real,name), named=fs.lstatSync(file)
  if(!named.isFile()||named.nlink!==1)throw refused()
  if(named.size>limit)throw temporary()
  if(previous&&stamp(named)===previous)return {stamp:previous}
  const fd=fs.openSync(file,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0)|(fs.constants.O_NONBLOCK||0))
  try{
    const a=fs.fstatSync(fd)
    if(!a.isFile()||!sameFile(a,named)||a.nlink!==1)throw refused()
    if(a.size>limit)throw temporary()
    const buf=Buffer.alloc(a.size+1)
    let n=0
    while(n<buf.length){const k=fs.readSync(fd,buf,n,buf.length-n,null);if(!k)break;n+=k}
    const b=fs.fstatSync(fd), final=fs.lstatSync(file)
    checkRoot(p)
    if(!sameFile(a,final)||!final.isFile()||final.nlink!==1||stamp(a)!==stamp(b)||n!==a.size)throw temporary()
    return {bytes:buf.subarray(0,n),stamp:stamp(b)}
  }finally{fs.closeSync(fd)}
}
const {only,obj,publicMetrics,jsonShareConfig}=sharePolicy
export {publicMetrics}
const digest=s=>createHash('sha256').update(s).digest('hex')

const statFields=['added','modified','deleted','docAdded','docModified','files','sessions','skipped']
const dateKey=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
const statsKey='example:DSH文档变更',statsName='工作统计.v1.livepage.html'
async function baseline(ctx,signal){
  const local=new AbortController(),s=AbortSignal.any([signal,local.signal])
  const it=ctx.workspaceController.follow(s)[Symbol.asyncIterator]()
  try{
    const x=await it.next()
    if(x.done||x.value?.type!=='baseline'||!Array.isArray(x.value.value?.items)||!Array.isArray(x.value.value?.archivedSessionIds))throw temporary()
    return x.value.value
  }finally{local.abort();await it.return?.().catch(()=>{})}
}
function foldStats(items,ws,archived){
  const allowed=new Set(ws.sessionIds),skip=new Set(archived)
  const days={}
  for(let i=29;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);days[dateKey(d)]=Object.fromEntries(statFields.map(k=>[k,0]))}
  let count=0,reported=0
  for(const row of items){
    if(!allowed.has(row.sessionId)||skip.has(row.sessionId)||row.cwd&&row.cwd!==ws.path)continue
    count++
    const src=row.projections?.values?.livepageLines?.days
    if(!obj(src))continue
    reported++
    for(const [date,d] of Object.entries(days)){
      const v=src[date];if(!obj(v))continue
      for(const k of statFields){const n=v[k];if(Number.isSafeInteger(n)&&n>=0&&Number.isSafeInteger(d[k]+n))d[k]+=n}
    }
  }
  return {days,count,reported}
}
export function createShareSources({root=globalDir}={}){
  let ctx=null,generation=0
  return {
    bind(c){ctx=c;generation++;return()=>{if(ctx===c){ctx=null;generation++}}},
    async prepare(input,signal){
      if(!only(input,['key','name','digest','workspaceId']))return null
      const {key,name}=input
      if(key===statsKey&&name===statsName){
        if(!ctx||!ctx.workspaceController?.follow||!ctx.sessionController?.list||typeof input.workspaceId!=='string'||!input.workspaceId||input.workspaceId.length>256)return null
        const host=ctx,gen=generation,id=input.workspaceId
        const locate=b=>b.items.find(x=>x.workspaceId===id)
        const first=locate(await baseline(host,signal))
        if(!first||!Array.isArray(first.sessionIds))return null
        const wsPath=first.path
        return {kind:'stats',config:{kind:'stats'},html:trustedStatsHTML(),notice:'仅此工作区「'+(first.title||path.basename(wsPath))+'」近 30 天的未归档会话：每日新增、改写、删除、文档变更行数、文件数、活跃会话数和未计入项数，以及覆盖的会话数量。不会分享文件名、路径或对话内容。',
          async read(s){
            if(host!==ctx||gen!==generation)throw refused()
            const list=await host.sessionController.list({},s),b=await baseline(host,s)
            if(host!==ctx||gen!==generation)throw refused()
            const ws=locate(b)
            if(!ws||ws.path!==wsPath||!Array.isArray(ws.sessionIds))throw refused()
            if(!Array.isArray(list?.items))throw temporary()
            return foldStats(list.items,ws,b.archivedSessionIds)
          }}
      }
      const file=typeof name==='string'&&name.match(FILE_RE)
      if(!file||key!=='file:'+file[1]||typeof input.digest!=='string'||!/^([a-f0-9]{64})$/.test(input.digest))return null
      const pinned=pinRoot(root()),html=bounded(pinned,name,MAX_HTML_BYTES)
      if(digest(html.bytes)!==input.digest)return null
      const htmlText=html.bytes.toString('utf8')
      const config=jsonShareConfig(htmlText);if(!config)return null
      let last=html.stamp
      const verifyPinned=()=>{
        try{
          if(path.resolve(root())!==pinned.root)throw refused()
          const next=bounded(pinned,name,MAX_HTML_BYTES,last)
          if(next.bytes&&digest(next.bytes)!==input.digest)throw refused()
          last=next.stamp
        }catch{throw refused()}
      }
      if(config.kind==='metrics'){
        return {kind:'metrics',config,html:htmlText,notice:'同名 JSON 仅同步这些公开数值：'+config.fields.map(f=>f.label+'（'+f.key+'）').join('、')+'。',
          async read(){
            verifyPinned()
            const row=JSON.parse(bounded(pinned,file[1]+'.data.json',MAX_JSON_BYTES).bytes.toString('utf8'))
            try{return sharePolicy.project(config,row)}catch{throw temporary()}
          }}
      }
      return {kind:'json',config,html:htmlText,notice:'持续同步数据文件「'+file[1]+'.data.json」中的全部数据，包括页面未展示的字段和后续新增字段。',
        async read(){
          verifyPinned()
          return JSON.parse(bounded(pinned,file[1]+'.data.json',MAX_JSON_BYTES).bytes.toString('utf8'))
        }}
    }
  }
}
