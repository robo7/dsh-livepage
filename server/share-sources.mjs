// Only typed public numbers and an installed renderer cross the visitor boundary.
import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {FILE_RE,globalDir,MAX_HTML_BYTES,MAX_JSON_BYTES} from './store.mjs'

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
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)
const only=(x,keys)=>obj(x)&&Object.keys(x).every(k=>keys.includes(k))
const safeKey=k=>typeof k==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(k)&&!['constructor','prototype','toString','valueOf'].includes(k)
const label=(x,n)=>typeof x==='string'&&x.length>0&&x.length<=n&&/^[\p{L}\p{N} %％°·（）()_-]+$/u.test(x)
const digest=s=>createHash('sha256').update(s).digest('hex')
export function publicMetrics(html){
  // This marker only declares fields. No HTML, scripts, templates, or URLs are evaluated or transmitted.
  if(typeof html!=='string'||(html.match(/<script\b[^<>]*?\s+id\s*=\s*(?:"livepage"|'livepage'|livepage(?=[\s/>]))/gi)||[]).length!==1)return null
  const m=html.slice(0,65536).match(/<script id="livepage" type="application\/json">([^<]{1,6000})<\/script>/)
  if(!m)return null
  // Deliberately narrow header grammar: an example hidden in a comment or template is not a declaration.
  const before=html.slice(0,m.index);let pos=0
  const header=/\s+|<!doctype\s+html\s*>|<(?:html|head|meta)\b[^<>]*>|<title\b[^<>]*>[^<>]*<\/title\s*>|<!--[\s\S]*?-->/giy
  while(pos<before.length){header.lastIndex=pos;const part=header.exec(before);if(!part)return null;pos=header.lastIndex}
  let raw;try{raw=JSON.parse(m[1])}catch{return null}
  if(!obj(raw))return null
  const sh=raw?.share
  if(raw.v!==1||raw.source!=='json'||!only(sh,['view','fields','compare'])||sh.view!=='metrics'||!Array.isArray(sh.fields)||sh.fields.length<1||sh.fields.length>12)return null
  const fields=[],seen=new Set()
  for(const x of sh.fields){
    if(!only(x,['key','label','unit','divisor','digits'])||!safeKey(x.key)||seen.has(x.key)||!label(x.label,32)||
       (x.unit!==undefined&&!label(x.unit,8))||![1,100,1000,10000,1000000].includes(x.divisor??1)||
       !Number.isInteger(x.digits??0)||(x.digits??0)<0||(x.digits??0)>4)return null
    seen.add(x.key);fields.push({key:x.key,label:x.label,unit:x.unit||'',divisor:x.divisor??1,digits:x.digits??0})
  }
  let compare=null
  if(sh.compare!==undefined){
    const c=sh.compare
    if(!only(c,['actual','target'])||!seen.has(c.actual)||!seen.has(c.target)||c.actual===c.target)return null
    compare={actual:c.actual,target:c.target}
  }
  return {kind:'metrics',fields,compare}
}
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
        return {kind:'stats',config:{kind:'stats'},notice:'仅此工作区「'+(first.title||path.basename(wsPath))+'」近 30 天的未归档会话：每日新增、改写、删除、文档变更行数、文件数、活跃会话数和未计入项数，以及覆盖的会话数量。不会分享文件名、路径或对话内容。',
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
      const config=publicMetrics(html.bytes.toString('utf8'));if(!config)return null
      let last=html.stamp
      return {kind:'metrics',config,notice:'仅同名 JSON 中已声明的公开数值：'+config.fields.map(f=>f.label+'（'+f.key+'）').join('、')+'。访客使用只读指标视图，不会收到原始 JSON、活页代码或其他字段。',
        async read(){
          try{
            if(path.resolve(root())!==pinned.root)throw refused()
            const next=bounded(pinned,name,MAX_HTML_BYTES,last)
            if(next.bytes&&digest(next.bytes)!==input.digest)throw refused()
            last=next.stamp
          }catch{throw refused()}
          const row=JSON.parse(bounded(pinned,file[1]+'.data.json',MAX_JSON_BYTES).bytes.toString('utf8'))
          if(!obj(row))throw temporary()
          const values={}
          for(const f of config.fields){if(!Object.hasOwn(row,f.key)||!Number.isFinite(row[f.key])||Math.abs(row[f.key])>Number.MAX_SAFE_INTEGER)throw temporary();values[f.key]=row[f.key]}
          return values
        }}
    }
  }
}
