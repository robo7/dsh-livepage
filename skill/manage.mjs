import {checkAgent} from './check.mjs'
import fs from 'node:fs'
import path from 'node:path'
import {randomUUID} from 'node:crypto'
import {createHash} from 'node:crypto'
import {globalDir,ensureStoreDir,readRegularFile,MAX_HTML_BYTES} from '../server/store.mjs'
const [action,name,arg,extra,...rest]=process.argv.slice(2)
const dir=globalDir(),bin=path.join(dir,'.trash'),lock=path.join(dir,'.livepage.lock')
const fail=s=>{throw Error(s)}
const checkDir=root=>ensureStoreDir(root)
const safe=f=>{const b=readRegularFile(f,MAX_HTML_BYTES);if(!b)fail('不是普通文件或超过 10 MiB');return b}
const pattern=/^([-_\p{L}\d]{1,80})\.v([1-9]\d{0,6})\.livepage\.html$/u
const recycleId=/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
function versions(root,base){
 return fs.readdirSync(root).flatMap(file=>{const m=file.match(pattern);return m&&(!base||base===m[1])?[{file,base:m[1],n:Number(m[2])}]:[]}).sort((x,y)=>x.n-y.n)
}
const print=x=>console.log(JSON.stringify(x))
function revision(rows){const hash=createHash('sha256');for(const r of rows){const b=safe(path.join(dir,r.file));hash.update(JSON.stringify([r.file,b.length])).update(b)}return hash.digest('hex').slice(0,24)}
function move(rows,from,to){
 const moved=[]
 try{for(const {file} of rows){const a=path.join(from,file),b=path.join(to,file);safe(a);fs.linkSync(a,b);try{fs.unlinkSync(a)}catch(e){try{fs.unlinkSync(b)}catch{};throw e}moved.push([a,b])}}
 catch(e){for(const [a,b] of moved.reverse()){try{fs.linkSync(b,a);fs.unlinkSync(b)}catch{}}throw e}
}
// Only the exact, validated trash entry may be permanently deleted. Never recurse
// into unknown directories or use a title to select a global file.
const recycledAt=st=>new Date(st.birthtimeMs>0?st.birthtimeMs:st.mtimeMs).toISOString()
const sameEntry=(a,b)=>a.dev===b.dev&&a.ino===b.ino
const sameFile=(a,b)=>sameEntry(a,b)&&a.size===b.size&&a.mtimeMs===b.mtimeMs&&a.ctimeMs===b.ctimeMs
function checkedDirectory(file,prior){
 const st=fs.lstatSync(file)
 if(!st.isDirectory()||st.isSymbolicLink()||prior&&!sameEntry(st,prior))fail('回收目录异常')
 return st
}
function readTrashRecord(id){
 if(!recycleId.test(id||''))fail('回收编号无效')
 const from=path.join(bin,id),rootInfo=checkedDirectory(dir),binInfo=checkedDirectory(bin),dirInfo=checkedDirectory(from)
 const rows=versions(from),names=fs.readdirSync(from)
 if(!rows.length||new Set(rows.map(r=>r.base)).size!==1||rows.length!==names.length)fail('回收记录异常')
 const hash=createHash('sha256').update(JSON.stringify([id,dirInfo.dev,dirInfo.ino]))
 const checked=[]
 for(const row of rows){
  checkedDirectory(dir,rootInfo);checkedDirectory(bin,binInfo);checkedDirectory(from,dirInfo)
  const f=path.join(from,row.file),before=fs.lstatSync(f)
  if(!before.isFile()||before.isSymbolicLink()||before.size>MAX_HTML_BYTES)fail('不是普通文件或超过 10 MiB')
  let fd
  try{
   fd=fs.openSync(f,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0))
   const st=fs.fstatSync(fd)
   if(!st.isFile()||!sameFile(st,before)||st.size>MAX_HTML_BYTES)fail('回收记录已变化，请重新确认')
   const data=fs.readFileSync(fd)
   if(data.length>MAX_HTML_BYTES||data.length!==st.size||!sameFile(fs.fstatSync(fd),st)||!sameFile(fs.lstatSync(f),st))fail('回收记录已变化，请重新确认')
   if(checked.some(item=>sameEntry(item.st,st)))fail('回收记录异常')
   hash.update(JSON.stringify([row.file,st.dev,st.ino,st.size,st.mtimeMs,st.ctimeMs])).update(data)
   checked.push({file:row.file,st})
  }finally{if(fd!==undefined)fs.closeSync(fd)}
 }
 checkedDirectory(dir,rootInfo);checkedDirectory(bin,binInfo);checkedDirectory(from,dirInfo)
 if(fs.readdirSync(from).sort().join('\0')!==rows.map(x=>x.file).sort().join('\0'))fail('回收记录已变化，请重新确认')
 return {from,rootInfo,binInfo,dirInfo,checked,recycledAt:recycledAt(dirInfo),files:rows.map(x=>x.file),revision:hash.digest('hex').slice(0,24)}
}
function purge(record){
 let deleted=0
 try{
  for(const item of record.checked){
   checkedDirectory(dir,record.rootInfo);checkedDirectory(bin,record.binInfo);checkedDirectory(record.from,record.dirInfo)
   const target=path.join(record.from,item.file),st=fs.lstatSync(target)
   if(!st.isFile()||st.isSymbolicLink()||!sameFile(st,item.st))fail('回收记录已变化，请重新确认')
   fs.unlinkSync(target);deleted++
  }
  checkedDirectory(dir,record.rootInfo);checkedDirectory(bin,record.binInfo);checkedDirectory(record.from,record.dirInfo)
  // rmdir refuses unexplained extra files; do not recursively delete them.
  fs.rmdirSync(record.from)
 }catch(e){if(deleted)fail('彻底删除未完成，剩余文件已保留，请刷新核对');throw e}
}
function readDraft(input){
 if(!input||!/^[-_\p{L}\d]{1,80}\.tmp$/u.test(path.basename(input)))fail('需要以 .tmp 结尾的草稿文件（可写相对或绝对路径）')
 const buf=readRegularFile(path.resolve(input),MAX_HTML_BYTES)
 if(!buf)fail('草稿文件不存在或超过 10 MiB')
 const html=buf.toString('utf8')
 if(!/<title>[^<]+<\/title>/i.test(html)||!/<\/html>\s*$/i.test(html)||Buffer.byteLength(html)>MAX_HTML_BYTES)fail('页面未完成或过大')
 return html
}
function writeVersion(v,html){
 const out=path.join(dir,name+'.v'+(v+1)+'.livepage.html'),temp=path.join(dir,'.'+randomUUID()+'.part')
 fs.writeFileSync(temp,html,{flag:'wx'})
 try{fs.linkSync(temp,out)}catch(e){if(e.code==='EEXIST')fail('目标版本已存在，请重新核对');throw e}finally{try{fs.unlinkSync(temp)}catch{}}
 print({saved:out,version:v+1,dir})
}
function task(){
 const rows=versions(dir,name),v=rows.at(-1)?.n||0
 if(action==='list')return print(versions(dir).map(({file})=>file))
 if(action==='trash')return print(fs.readdirSync(bin,{withFileTypes:true}).filter(e=>e.isDirectory()&&recycleId.test(e.name)).map(e=>({id:e.name,recycledAt:recycledAt(checkedDirectory(path.join(bin,e.name))),files:versions(path.join(bin,e.name)).map(r=>r.file)})))
 if(action==='inspect-trash'||action==='purge'){
 const record=readTrashRecord(name)
 if(action==='inspect-trash')return print({id:name,files:record.files,recycledAt:record.recycledAt,revision:record.revision})
 if(!/^[a-f0-9]{24}$/.test(arg||'')||arg!==record.revision||extra!=='--confirmed')fail('回收记录已变化，请重新确认')
 purge(record);return print({purged:record.files,id:name})
 }
 if(action==='restore'){
 if(!/^[0-9a-f]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(name))fail('回收编号无效')
 const from=path.join(bin,name)
 if(!fs.lstatSync(from).isDirectory())fail('回收目录异常')
 const saved=versions(from)
 if(!saved.length||new Set(saved.map(r=>r.base)).size!==1||saved.length!==fs.readdirSync(from).length)fail('回收记录异常')
 if(versions(dir,saved[0].base).length)fail('已有同名活页，停止恢复')
 move(saved,from,dir);fs.rmdirSync(from);return print({restored:saved.map(r=>r.file)})
 }
 if(!name||!/^[-_\p{L}\d]{1,80}$/u.test(name))fail('需要精确作品名')
 if(action==='inspect'||action==='delete'){
 if(!v)fail('未找到作品')
 const rev=revision(rows)
 if(action==='inspect')return print({name,files:rows.map(r=>r.file),revision:rev,dir})
 if(rev!==arg||extra!=='--confirmed')fail('需要确认且作品版本和内容必须与预览一致')
 const id=randomUUID(),to=path.join(bin,id);fs.mkdirSync(to)
 move(rows,dir,to);return print({recycled:rows.map(r=>r.file),restoreId:id})
 }
 if(!['create','update'].includes(action))fail('未知操作')
 const update=action==='update'
 if(!update&&v)fail('已存在同名活页')
 if(update&&(!v||String(v)!==extra))fail('目标版本已经变化，请重新核对')
 if(v>=9999999)fail('版本号超限')
 const html=readDraft(arg)
 checkAgent(html)
 writeVersion(v,html)
}
function acquireLock(){
 const owner=path.join(lock,'owner.json'),token=randomUUID(),record=JSON.stringify({pid:process.pid,token})
 const locked=()=>fail('另一个活页操作正在进行，请稍后重试')
 for(let i=0;i<2;i++){
  try{
   fs.mkdirSync(lock)
   try{fs.writeFileSync(owner,record,{flag:'wx',mode:0o600})}catch(e){try{fs.rmdirSync(lock)}catch{};throw e}
   return()=>{try{if(fs.readFileSync(owner,'utf8')===record){fs.unlinkSync(owner);fs.rmdirSync(lock)}}catch{}}
  }catch(e){
   if(e.code!=='EEXIST')throw e
   try{
    const st=fs.lstatSync(lock)
    if(!st.isDirectory()||st.isSymbolicLink()||Date.now()-st.mtimeMs<=60000)locked()
    const entries=fs.readdirSync(lock)
    if(entries.length){
     if(entries.length!==1||entries[0]!=='owner.json')locked()
     const marker=fs.lstatSync(owner);if(!marker.isFile()||marker.isSymbolicLink()||marker.size>512)locked()
     const raw=fs.readFileSync(owner,'utf8'),prior=JSON.parse(raw)
     if(!Number.isInteger(prior.pid)||prior.pid<=0||typeof prior.token!=='string')locked()
     let alive=true;try{process.kill(prior.pid,0)}catch(e){if(e.code==='ESRCH')alive=false}
     if(alive)locked()
     if(!sameEntry(fs.lstatSync(lock),st)||fs.readFileSync(owner,'utf8')!==raw)locked()
     fs.unlinkSync(owner)
    }
    if(!sameEntry(fs.lstatSync(lock),st))locked()
    fs.rmdirSync(lock);continue
   }catch{locked()}
  }
 }
 fail('无法获取活页写入锁')
}
let unlock
try{
 if(action==='check'){
  if(!name||extra!==undefined||rest.length)fail('用法 check 草稿.tmp [请求样例.json]')
  let sample
  if(arg!==undefined){
    if(!arg.endsWith('.json'))fail('请使用 JSON 样例文件')
    const buf=readRegularFile(path.resolve(arg),65536)
    if(!buf)fail('样例文件不存在或超过 64 KiB')
    sample=buf.toString('utf8')
  }
  print({valid:true,agent:checkAgent(readDraft(name),sample)})
 }else{
  checkDir(dir);if(['trash','restore','delete','inspect-trash','purge'].includes(action))checkDir(bin)
  if(rest.length)fail('参数过多')
  unlock=acquireLock()
  task()
 }
}catch(e){console.error(e.message);process.exitCode=1}
finally{unlock?.()}
