import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {globalDir,listEntries,readHtml,readData,MAX_HTML_BYTES} from './store.mjs'
import {changes,measure} from './changes.js'
import {apply,registerStoreRoutes,API_PATHS} from './index.js'

const root=fs.mkdtempSync(path.join(os.tmpdir(),'lp-global-'))
const wsA=path.join(root,'projectA'),wsB=path.join(root,'projectB'),storeDir=path.join(root,'shared-livepages'),dshHome=path.join(root,'custom-dsh-home')
fs.mkdirSync(wsA);fs.mkdirSync(wsB)
const cli=fileURLToPath(new URL('./manage.mjs',import.meta.url))

function envFor(mode='dir'){
 const env={...process.env}
 if(mode==='dir'){env.LIVEPAGE_DIR=storeDir;env.DSH_HOME=dshHome}
 else{delete env.LIVEPAGE_DIR;env.DSH_HOME=dshHome}
 return env
}
const run=(cwd,env,...args)=>spawnSync(process.execPath,[cli,...args],{cwd,env,encoding:'utf8'})
const cmd=(cwd,...args)=>{const r=run(cwd,envFor('dir'),...args);if(r.status)throw Error(r.stderr||r.stdout);return JSON.parse(r.stdout)}
const failCmd=(cwd,...args)=>{const r=run(cwd,envFor('dir'),...args);assert.notEqual(r.status,0,'expected failure: '+args.join(' '));return r.stderr}

// 1. Global directory precedence: LIVEPAGE_DIR > DSH_HOME > ~/.dsh/livepages.
assert.equal(globalDir({LIVEPAGE_DIR:storeDir,DSH_HOME:dshHome}),path.resolve(storeDir))
assert.equal(globalDir({DSH_HOME:dshHome}),path.join(path.resolve(dshHome),'livepages'))
assert.equal(globalDir({DSH_HOME:'   '}),path.join(os.homedir(),'.dsh','livepages'))
assert.equal(globalDir({}),path.join(os.homedir(),'.dsh','livepages'))

// 2. Cross-workspace create/update into one shared global directory (never ./livepages/).
assert.equal(cmd(wsA,'list').length,0)
const draftA=path.join(wsA,'测试.tmp')
fs.writeFileSync(draftA,'<html><title>跨项目</title><body>v1</body></html>')
assert.equal(cmd(wsA,'create','作品','测试.tmp').version,1)
assert.ok(fs.existsSync(path.join(storeDir,'作品.v1.livepage.html')))
assert.ok(!fs.existsSync(path.join(wsA,'livepages')))

const draftB=path.join(wsB,'draft2.tmp')
fs.writeFileSync(draftB,'<html><title>跨项目</title><body>v2</body></html>')
assert.deepEqual(cmd(wsB,'list'),['作品.v1.livepage.html'])
assert.equal(cmd(wsB,'update','作品',draftB,'1').version,2)
assert.ok(!fs.existsSync(path.join(wsB,'livepages')))
assert.throws(()=>cmd(wsA,'create','作品','测试.tmp'))
assert.throws(()=>cmd(wsA,'update','作品','测试.tmp','1'))

// Draft & name safety.
fs.writeFileSync(path.join(wsA,'bad.txt'),'<html><title>x</title></html>')
assert.throws(()=>cmd(wsA,'create','新作品','bad.txt'))
fs.symlinkSync(draftA,path.join(wsA,'link.tmp'))
assert.throws(()=>cmd(wsA,'create','新作品','link.tmp'))
assert.throws(()=>cmd(wsA,'create','新作品','missing.tmp'))
assert.throws(()=>cmd(wsA,'create','../x','测试.tmp'))
assert.throws(()=>cmd(wsA,'create','a.b','测试.tmp'))
assert.throws(()=>cmd(wsA,'create','has space','测试.tmp'))

// Revision-confirmed recycle and restore.
const rev=cmd(wsA,'inspect','作品').revision
assert.throws(()=>cmd(wsA,'delete','作品',rev,'--confirmed-extra'))
assert.throws(()=>cmd(wsA,'delete','作品',rev))
const id=cmd(wsB,'delete','作品',rev,'--confirmed').restoreId
assert.equal(cmd(wsA,'list').length,0)
assert.equal(cmd(wsA,'trash').find(t=>t.id===id).files.length,2)
assert.throws(()=>cmd(wsA,'restore','../'))

// Restore conflict: existing same-name livepage blocks restore, original stays safe in trash.
cmd(wsB,'create','冲突品',draftB)
const conflictRev=cmd(wsB,'inspect','冲突品').revision
const conflictId=cmd(wsB,'delete','冲突品',conflictRev,'--confirmed').restoreId
cmd(wsB,'create','冲突品',draftB)
assert.match(failCmd(wsB,'restore',conflictId),/同名/)
const conflictRev2=cmd(wsB,'inspect','冲突品').revision
cmd(wsB,'delete','冲突品',conflictRev2,'--confirmed')
assert.equal(cmd(wsA,'restore',id).restored.length,2)

// Bundled sample works with create/update from any cwd.
const sampleHtml=fs.readFileSync(new URL('./sample/工作统计.v1.livepage.html',import.meta.url))
fs.writeFileSync(draftA,sampleHtml)
assert.equal(cmd(wsA,'create','工作统计','测试.tmp').version,1)
assert.equal(cmd(wsB,'update','工作统计',draftA,'1').version,2)
assert.throws(()=>cmd(wsA,'usage','test'))
assert.equal(cmd(wsA,'list').length,4)

// DSH_HOME mode (without LIVEPAGE_DIR) resolves to $DSH_HOME/livepages.
{
 const r=run(wsB,envFor('home'),'create','按Home存放',draftB)
 assert.equal(r.status,0,r.stderr)
 const saved=JSON.parse(r.stdout)
 assert.equal(saved.dir,path.join(dshHome,'livepages'))
 assert.ok(fs.existsSync(saved.saved))
}

// Lock safety: fresh lock blocks, stale lock (>60s) is reclaimed.
{
 const lock=path.join(storeDir,'.livepage.lock')
 fs.mkdirSync(lock)
 assert.match(failCmd(wsA,'list'),/正在进行/)
 fs.rmdirSync(lock)
 fs.mkdirSync(lock)
 const past=new Date(Date.now()-120000)
 fs.utimesSync(lock,past,past)
 assert.ok(Array.isArray(cmd(wsA,'list')))
 assert.ok(!fs.existsSync(lock))
}

// Store helpers: path confinement, symlink rejection, JSON limits.
fs.writeFileSync(path.join(storeDir,'指标看板.data.json'),JSON.stringify({n:7,label:'好'}))
assert.deepEqual(readData('指标看板',storeDir),{n:7,label:'好'})
fs.writeFileSync(path.join(storeDir,'坏数据.data.json'),'{broken')
assert.throws(()=>readData('坏数据',storeDir),e=>e.status===422)
assert.throws(()=>readData('../指标看板',storeDir),e=>e.status===400)
assert.throws(()=>readData('缺失',storeDir),e=>e.status===404)
fs.writeFileSync(path.join(storeDir,'大文件.data.json'),' '.repeat(262145))
assert.throws(()=>readData('大文件',storeDir),e=>e.status===404)
fs.symlinkSync(draftA,path.join(storeDir,'伪装.v1.livepage.html'))
assert.ok(!listEntries(storeDir).some(x=>x.name.startsWith('伪装')))
assert.throws(()=>readHtml('伪装.v1.livepage.html',storeDir),e=>e.status===404)
assert.throws(()=>readHtml('..%2Fpackage.json',storeDir),e=>e.status===400)
assert.ok(listEntries(storeDir).some(x=>x.name==='作品.v2.livepage.html'&&x.base==='作品'&&x.n===2))

// Exact byte boundary, including UTF-8 text; draft/create/update, read and API use the same cap.
assert.equal(MAX_HTML_BYTES,10*1024*1024)
const edgePrefix='<html><title>大小边界</title><body>中文<!--',edgeSuffix='--></body></html>'
const edge=(bytes)=>edgePrefix+'x'.repeat(bytes-Buffer.byteLength(edgePrefix+edgeSuffix))+edgeSuffix
const maxDraft=path.join(wsA,'max.tmp')
fs.writeFileSync(maxDraft,edge(MAX_HTML_BYTES))
assert.equal(cmd(wsA,'create','大小边界',maxDraft).version,1)
assert.equal(readHtml('大小边界.v1.livepage.html',storeDir).size,MAX_HTML_BYTES)
assert.equal(cmd(wsA,'update','大小边界',maxDraft,'1').version,2)
fs.writeFileSync(maxDraft,edge(MAX_HTML_BYTES+1))
assert.match(failCmd(wsA,'update','大小边界',maxDraft,'2'),/10 MiB/)
assert.match(failCmd(wsA,'create','超限边界',maxDraft),/10 MiB/)
fs.writeFileSync(path.join(storeDir,'超限边界.v1.livepage.html'),edge(MAX_HTML_BYTES+1))
assert.throws(()=>readHtml('超限边界.v1.livepage.html',storeDir),e=>e.status===404&&e.message.includes('10 MiB'))
assert(listEntries(storeDir).some(x=>x.name==='大小边界.v2.livepage.html'&&x.size===MAX_HTML_BYTES))
assert(listEntries(storeDir).some(x=>x.name==='超限边界.v1.livepage.html'&&x.size===MAX_HTML_BYTES+1))

// Host HTTP routes: authentication fence, method guard, strict name validation.
const prevEnvDir=process.env.LIVEPAGE_DIR
process.env.LIVEPAGE_DIR=storeDir
try{
 const routes=new Map(),disposers=[]
 const webCtx={
  connection:{requestRejection:req=>req.headers['x-test-token']==='ok'?undefined:(req.headers['x-test-forbid']==='1'?403:401)},
  webServer:{register:r=>{routes.set(r.path,r);return()=>routes.delete(r.path)}},
  effect:(fn,label)=>{const d=fn();disposers.push(d);return d},
 }
 registerStoreRoutes(webCtx)
 assert.equal(routes.size,3)
 async function call(routeKey,{method='GET',query='',headers={}}={}){
  const req={method,url:'http://localhost'+API_PATHS[routeKey]+query,headers:{host:'127.0.0.1:3080',...headers}}
  const res={statusCode:200,headers:{},body:'',setHeader(k,v){this.headers[k.toLowerCase()]=v},end(s=''){this.body=String(s)}}
  await routes.get(API_PATHS[routeKey]).handler(req,res)
  let json=null
  try{json=res.body?JSON.parse(res.body):null}catch{}
  return {status:res.statusCode,headers:res.headers,text:res.body,body:json}
 }
 const ok={ 'x-test-token':'ok' }
 for(const k of Object.keys(API_PATHS)){
  assert.equal((await call(k)).status,401)
  assert.equal((await call(k)).text,'')
  assert.equal((await call(k,{headers:{'x-test-forbid':'1'}})).status,403)
 }
 assert.equal((await call('list',{method:'POST',headers:ok})).status,405)
 assert.equal((await call('list',{method:'POST',headers:ok})).headers.allow,'GET')
 const listRes=await call('list',{headers:ok})
 assert.equal(listRes.status,200)
 assert.equal(listRes.body.ok,true)
 assert.equal(listRes.body.dir,path.resolve(storeDir))
 assert.ok(!listRes.body.entries.some(e=>e.name.endsWith('.json')))

 const fRes=await call('file',{query:'?name='+encodeURIComponent('作品.v2.livepage.html'),headers:ok})
 assert.equal(fRes.status,200)
 assert.equal(fRes.body.html,fs.readFileSync(path.join(storeDir,'作品.v2.livepage.html'),'utf8'))
 assert.equal((await call('file',{query:'?name='+encodeURIComponent('../package.json'),headers:ok})).status,400)
 assert.equal((await call('file',{query:'?name='+encodeURIComponent('缺失.v1.livepage.html'),headers:ok})).status,404)
 const maxRes=await call('file',{query:'?name='+encodeURIComponent('大小边界.v2.livepage.html'),headers:ok})
 assert.equal(maxRes.status,200);assert.equal(Buffer.byteLength(maxRes.body.html),MAX_HTML_BYTES)
 assert.equal((await call('file',{query:'?name='+encodeURIComponent('超限边界.v1.livepage.html'),headers:ok})).status,404)


 const dRes=await call('data',{query:'?base='+encodeURIComponent('指标看板'),headers:ok})
 assert.equal(dRes.status,200)
 assert.deepEqual(dRes.body.value,{n:7,label:'好'})
 assert.equal((await call('data',{query:'?base='+encodeURIComponent('坏数据'),headers:ok})).status,422)
 assert.equal((await call('data',{query:'?base=..',headers:ok})).status,400)

 for(const d of disposers.splice(0))d()
 assert.equal(routes.size,0)
}finally{
 if(prevEnvDir===undefined)delete process.env.LIVEPAGE_DIR
 else process.env.LIVEPAGE_DIR=prevEnvDir
}

// Full plugin apply registers projections, skill and web routes.
{
 let routeCount=0
 const ctx={
  sessionProjections:{register:p=>{assert.equal(p,changes)}},
  skills:{register:s=>{assert.equal(s.name,'livepage');assert.ok(s.content.startsWith('\n# 活页'))}},
  inject:(deps,fn)=>{assert.deepEqual(deps,['webServer','connection']);fn({
   connection:{requestRejection:()=>401},
   webServer:{register:r=>{routeCount++;return()=>{}}},
   effect:fn2=>fn2(),
  })},
 }
 await apply(ctx)
 assert.equal(routeCount,12)
}

// Line-count projection accuracy, doc/file/session dimensions, retention and privacy.
assert.deepEqual(measure('a\nb\nc\nd\ne\nf','a\nB\nC\nz\nd\nf'),{added:1,modified:2,deleted:1,skipped:0})
assert.deepEqual(measure('a\nb\nc','b\nc\nd'),{added:1,modified:0,deleted:1,skipped:0})
assert.deepEqual(measure('a\r\nb\r\n','a\nb\n'),{added:0,modified:0,deleted:0,skipped:0})
let st=changes.init()
function applyEvent(type,data,time=Date.now(),surfaceOp='append'){
 st=changes.apply(st,{type,data,time,surfaceOp})
 changes.stateSchema.parse(st)
}
const baseTime=Date.now()
const callEv={callId:'w',name:'write',arguments:JSON.stringify({filePath:'docs/secret-plan.md',content:'abc\nsecond\n'})}
const createEv={message:{source:{callId:'w'}},meta:{operation:'create',diffs:[]}}
applyEvent('tool/call',callEv,baseTime)
applyEvent('tool/result',createEv,baseTime)
applyEvent('tool/result',createEv,baseTime,'replace')
applyEvent('tool/call',callEv,baseTime)
applyEvent('tool/result',{...createEv,error:{code:'failed'}},baseTime)
// Edit same doc file again: docModified increases, file count stays deduplicated (1).
applyEvent('tool/call',{callId:'d2',name:'edit',arguments:JSON.stringify({filePath:'docs/secret-plan.md'})},baseTime)
applyEvent('tool/result',{message:{source:{callId:'d2'}},meta:{diffs:[{oldText:'abc\nsecond',newText:'abc\nrevised\nextra'}]}},baseTime)
// Edit a code file: added/deleted increase, doc metrics stay unchanged, file count becomes 2.
applyEvent('tool/call',{callId:'e',name:'edit',arguments:JSON.stringify({filePath:'src/private-core.ts'})},baseTime)
applyEvent('tool/result',{message:{source:{callId:'e'}},meta:{diffs:[{oldText:'a\nb\nc',newText:'c'}]}},baseTime)
assert.deepEqual(Object.values(st.days),[{added:3,modified:1,deleted:2,docAdded:3,docModified:1,files:2,sessions:1,skipped:0}])
for(let i=1;i<36;i++)applyEvent('tool/result',{message:{source:{callId:'e'+i}},meta:{diffs:[{oldText:'x',newText:'y'}]}},baseTime+i*86400000)
assert.equal(Object.keys(st.days).length,31)
assert.equal(Object.keys(st.filesByDay).length,31)
assert.deepEqual(Object.keys(changes.wire.view(st)),['days'])
assert(!JSON.stringify(st).includes('second'))
assert(!JSON.stringify(st).includes('secret-plan'))
assert(!JSON.stringify(st).includes('private-core'))

fs.rmSync(root,{recursive:true,force:true})
console.log('OK: global dir precedence, cross-workspace CRUD, draft/lock safety, HTTP auth & validation, skill assembly, projection privacy')
