import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import http from 'node:http'
import {randomUUID} from 'node:crypto'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {createRequire} from 'node:module'
import {registerRecycleRoutes,RECYCLE_PATHS} from '../../server/recycle.mjs'
import {registerStoreRoutes} from '../../index.js'
const {chromium}=createRequire(import.meta.url)('../helpers/playwright-loader.cjs').loadPlaywright()
const root=fs.mkdtempSync(path.join(os.tmpdir(),'lp-purge-test-')),bin=path.join(root,'.trash'),old=process.env.LIVEPAGE_DIR
process.env.LIVEPAGE_DIR=root;fs.mkdirSync(bin)
const base='合成彻底删除',f1=base+'.v1.livepage.html',f2=base+'.v2.livepage.html',html=x=>`<html><title>${base}</title><body>${x}</body></html>`
function rec(files){const id=randomUUID(),dir=path.join(bin,id);fs.mkdirSync(dir);for(const [name,content] of Object.entries(files))fs.writeFileSync(path.join(dir,name),content);return {id,dir}}
const a=rec({[f1]:html('旧版'),[f2]:html('新版')}),b=rec({[f1]:html('另一条同名回收记录')})
fs.writeFileSync(path.join(root,f1),html('全局同名活页'))
const dataFile=path.join(root,base+'.data.json');fs.writeFileSync(dataFile,'{"untouched":true}')
const routes=new Map(),disposers=[]
const webCtx={connection:{requestRejection:req=>req.headers.cookie?.includes('lp-test=ok')?undefined:401},webServer:{register:r=>{routes.set(r.path,r);return()=>routes.delete(r.path)}},effect:fn=>{disposers.push(fn())}}
registerStoreRoutes(webCtx);registerRecycleRoutes(webCtx,{root})
const owner=http.createServer((req,res)=>{const u=new URL(req.url,'http://127.0.0.1'),route=routes.get(u.pathname);if(route)return void route.handler(req,res);if(u.pathname==='/'){res.setHeader('set-cookie','lp-test=ok; Path=/; HttpOnly; SameSite=Strict');res.setHeader('content-type','text/html');return res.end('<html><body><div id="app" style="height:800px"></div></body></html>')}if(u.pathname==='/livepage-api/shares'){res.setHeader('content-type','application/json');return res.end(JSON.stringify({ok:true,shares:[],networks:[]}))}res.statusCode=404;res.end()})
let browser
try{
 await new Promise(r=>owner.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+owner.address().port
 const req=(which,{method='GET',auth=true,from=origin,query='',body,site='same-origin'}={})=>fetch(origin+RECYCLE_PATHS[which]+query,{method,headers:{...(auth?{cookie:'lp-test=ok'}:{}),...(from?{origin:from}:{}),...(site?{'sec-fetch-site':site}:{}),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})})
 const inspect=async id=>{const r=await req('inspectPurge',{query:'?id='+id});assert.equal(r.status,200);return r.json()}
 const purge=(id,revision,opts={})=>req('purge',{method:'POST',body:{id,revision},...opts})
 const revision=(await inspect(a.id)).revision;assert(/^[a-f0-9]{24}$/.test(revision))
 assert.equal((await req('inspectPurge',{auth:false,query:'?id='+a.id})).status,401)
 assert.equal((await purge(a.id,revision,{auth:false})).status,401)
 assert.equal((await purge(a.id,revision,{from:'https://other.invalid'})).status,403)
 assert.equal((await purge(a.id,revision,{from:null})).status,403)
 assert.equal((await req('purge',{method:'GET'})).status,405)
 assert.equal((await req('inspectPurge',{query:'?id=../'})).status,400)
 assert.equal((await purge('../',revision)).status,400)
 assert.equal((await req('purge',{method:'POST',body:{id:a.id,revision,path:'../'}})).status,400)
 const cli=fileURLToPath(new URL('../../skill/manage.mjs',import.meta.url));assert.notEqual(spawnSync(process.execPath,[cli,'purge',a.id,revision],{env:process.env}).status,0)
 assert(fs.existsSync(a.dir))
 // A stale confirmation cannot delete a later version or a substituted file.
 fs.writeFileSync(path.join(a.dir,f2),html('更新后的待确认文件'));assert.equal((await purge(a.id,revision)).status,409);assert(fs.existsSync(path.join(a.dir,f1)))
 const fresh=(await inspect(a.id)).revision;assert.notEqual(fresh,revision)
 // A live lock must remain held even if its directory is older than the legacy timeout.
 const lock=path.join(root,'.livepage.lock');fs.mkdirSync(lock);fs.writeFileSync(path.join(lock,'owner.json'),JSON.stringify({pid:process.pid,token:randomUUID()}));const past=new Date(Date.now()-120000);fs.utimesSync(lock,past,past)
 assert.equal((await purge(a.id,fresh)).status,409);assert(fs.existsSync(a.dir));fs.unlinkSync(path.join(lock,'owner.json'));fs.rmdirSync(lock)
 // Symlinked record and unexpected files cannot be purged.
 const foreign=path.join(root,'foreign');fs.mkdirSync(foreign);fs.writeFileSync(path.join(foreign,f1),'outside-must-survive');const symlinkId=randomUUID();fs.symlinkSync(foreign,path.join(bin,symlinkId),'dir')
 assert.equal((await req('inspectPurge',{query:'?id='+symlinkId})).status,409);assert.equal((await purge(symlinkId,fresh)).status,409);assert.equal(fs.readFileSync(path.join(foreign,f1),'utf8'),'outside-must-survive');fs.unlinkSync(path.join(bin,symlinkId))
 const bad=rec({[f1]:html('bad'),'unrelated.txt':'must survive'});assert.equal((await req('inspectPurge',{query:'?id='+bad.id})).status,409);assert.equal((await purge(bad.id,fresh)).status,409);assert.equal(fs.readFileSync(path.join(bad.dir,'unrelated.txt'),'utf8'),'must survive')
 const symlinkFile=rec({});fs.symlinkSync(path.join(foreign,f1),path.join(symlinkFile.dir,f1));assert.equal((await req('inspectPurge',{query:'?id='+symlinkFile.id})).status,409);assert.equal((await purge(symlinkFile.id,fresh)).status,409);assert.equal(fs.readFileSync(path.join(foreign,f1),'utf8'),'outside-must-survive')
 // A concurrent restore and purge cannot both succeed.
 const racedName='合成竞争.v1.livepage.html',race=rec({[racedName]:'<html><title>合成竞争</title></html>'}),raceRev=(await inspect(race.id)).revision
 const results=await Promise.all([purge(race.id,raceRev),req('restore',{method:'POST',body:{id:race.id}})])
 assert.equal(results.filter(r=>r.status===200).length,1);assert(!fs.existsSync(race.dir));assert.equal(fs.existsSync(path.join(root,racedName)),results[1].status===200)
 console.log('OK purge authorization, CSRF, exact ID, confirmation revision, stale/active lock, symlink/unknown-file refusal, restore race')
 browser=await chromium.launch({channel:'chrome'});const p=await browser.newPage({viewport:{width:1280,height:900}});await p.goto(origin)
 const code=fs.readFileSync(new URL('../../client.js',import.meta.url),'utf8');await p.addScriptTag({content:code.slice(code.indexOf('const sampleHTML='),code.lastIndexOf('return {inject:'))})
 await p.evaluate(()=>{const list=v=>({getSnapshot:()=>v,subscribe:()=>()=>{}});window.newChat=()=>{throw Error('purge must not use LLM')};mount(document.querySelector('#app'),{sessions:{list:list({byId:{}})},workspaces:{list:list({items:[],archivedSessionIds:[]})}})})
 await p.locator('.card-title',{hasText:base}).waitFor();await p.locator('#trash').click()
 const row=id=>p.locator('[data-trash-id="'+id+'"]');await row(a.id).waitFor();await row(b.id).waitFor();assert((await row(a.id).innerText()).includes(a.id.slice(0,8)));assert((await row(b.id).innerText()).includes(b.id.slice(0,8)))
 const search=p.locator('#trash-search')
 await search.fill('没有匹配的活页名称')
 await p.locator('#trash-clear').click()
 await search.fill(a.id)
 assert(await row(a.id).isVisible())
 assert(await row(b.id).isHidden())
 const files=row(a.id).locator('.trash-files')
 assert(await files.isHidden())
 await row(a.id).locator('.trash-toggle').click()
 assert((await files.innerText()).includes(f1))
 await row(a.id).getByRole('button',{name:'彻底删除',exact:true}).click();await p.locator('#trash-purge-confirm').waitFor();const prompt=await p.locator('#catbox').innerText();assert(prompt.includes('不可恢复')&&prompt.includes('全部 2 个版本')&&prompt.includes(a.id.slice(0,8)));assert(fs.existsSync(a.dir));await p.locator('#trash-purge-cancel').click();await row(a.id).waitFor();assert.equal(await search.inputValue(),a.id);assert(fs.existsSync(a.dir))
 await row(a.id).getByRole('button',{name:'彻底删除',exact:true}).click();await p.locator('#trash-purge-confirm').waitFor();await p.locator('#trash-purge-confirm').click();await p.locator('#trash-list').waitFor();assert.equal(await row(a.id).count(),0);assert(!fs.existsSync(a.dir));assert(fs.existsSync(b.dir));assert.equal(fs.readFileSync(path.join(b.dir,f1),'utf8'),html('另一条同名回收记录'));assert.equal(fs.readFileSync(path.join(root,f1),'utf8'),html('全局同名活页'));assert.equal(fs.readFileSync(dataFile,'utf8'),'{"untouched":true}');assert.equal((await req('restore',{method:'POST',body:{id:a.id}})).status,404);assert.equal((await req('restore',{method:'POST',body:{id:b.id}})).status,409)
 console.log('OK real browser warning/cancel/confirm, exact selected record removed permanently; active same-name file, other same-name trash record and JSON untouched')
}finally{if(browser)await browser.close();owner.closeAllConnections?.();await new Promise(r=>owner.close(r));for(const d of disposers)d();if(old===undefined)delete process.env.LIVEPAGE_DIR;else process.env.LIVEPAGE_DIR=old;fs.rmSync(root,{recursive:true,force:true})}
