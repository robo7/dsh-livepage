import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import http from 'node:http'
import {createRequire} from 'node:module'
import {registerRecycleRoutes,RECYCLE_PATHS} from '../../server/recycle.mjs'
import {registerStoreRoutes} from '../../index.js'
const {chromium}=createRequire(import.meta.url)('../helpers/playwright-loader.cjs').loadPlaywright()
const root=fs.mkdtempSync(path.join(os.tmpdir(),'lp-recycle-test-')),old=process.env.LIVEPAGE_DIR
process.env.LIVEPAGE_DIR=root
const base='合成回收',name1=base+'.v1.livepage.html',name2=base+'.v2.livepage.html',v1='<html><title>合成回收</title><body>旧版本</body></html>',v2='<html><title>合成回收</title><body>最新版本</body></html>'
fs.writeFileSync(path.join(root,name1),v1);fs.writeFileSync(path.join(root,name2),v2)
const fileList=()=>[name1,name2].filter(n=>fs.existsSync(path.join(root,n)))
const routes=new Map(),disposers=[];let sharing=false
const webCtx={connection:{requestRejection:req=>req.headers.cookie?.includes('lp-test=ok')?undefined:401},webServer:{register:r=>{routes.set(r.path,r);return()=>routes.delete(r.path)}},effect:fn=>{disposers.push(fn())}}
registerStoreRoutes(webCtx);registerRecycleRoutes(webCtx,{root,shares:{list:()=>sharing?[{key:'file:'+base}]:[]}})
const owner=http.createServer((req,res)=>{const u=new URL(req.url,'http://127.0.0.1'),route=routes.get(u.pathname);if(route)return void route.handler(req,res);if(u.pathname==='/'){res.setHeader('set-cookie','lp-test=ok; Path=/; HttpOnly; SameSite=Strict');res.setHeader('content-type','text/html');return res.end('<html><body><div id="app" style="height:800px"></div></body></html>')}if(u.pathname==='/livepage-api/shares'){res.setHeader('content-type','application/json');return res.end(JSON.stringify({ok:true,shares:[],networks:[]}))}res.statusCode=404;res.end()})
let browser
try{
 await new Promise(r=>owner.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+owner.address().port
 const req=(which,{method='GET',auth=true,from=origin,query='',body,site='same-origin'}={})=>fetch(origin+RECYCLE_PATHS[which]+query,{method,headers:{...(auth?{cookie:'lp-test=ok'}:{}),...(from?{origin:from}:{}),...(site?{'sec-fetch-site':site}:{}),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})})
 const inspect=async()=>{const r=await req('inspect',{query:'?base='+encodeURIComponent(base)});assert.equal(r.status,200);return r.json()}
 assert.equal((await req('list',{auth:false})).status,401)
 assert.equal((await req('recycle',{method:'POST',auth:false,body:{base,revision:'a'.repeat(24)}})).status,401)
 assert.equal((await req('recycle',{method:'POST',from:null,body:{base,revision:'a'.repeat(24)}})).status,403)
 assert.equal((await req('recycle',{method:'POST',from:'https://else.invalid',body:{base,revision:'a'.repeat(24)}})).status,403)
 assert.equal((await req('restore',{method:'GET'})).status,405)
 assert.equal((await req('inspect',{query:'?base=../private'})).status,400)
 const rev=await inspect();assert.deepEqual(rev.files,[name1,name2]);assert.equal(fileList().length,2)
 assert.equal((await req('recycle',{method:'POST',body:{base,revision:rev.revision,path:'/tmp'}})).status,400)
 fs.writeFileSync(path.join(root,name2),v2.replace('最新','变更'))
 assert.equal((await req('recycle',{method:'POST',body:{base,revision:rev.revision}})).status,409);assert.equal(fileList().length,2)
 fs.writeFileSync(path.join(root,name2),v2)
 sharing=true;assert.equal((await req('recycle',{method:'POST',body:{base,revision:rev.revision}})).status,409);assert.equal(fileList().length,2);sharing=false
 console.log('OK recycle auth/CSRF, path restrictions, stale revision refusal, share guard')
 browser=await chromium.launch({channel:'chrome'});const p=await browser.newPage({viewport:{width:1280,height:900}});await p.goto(origin)
 const code=fs.readFileSync(new URL('../../client.js',import.meta.url),'utf8');await p.addScriptTag({content:code.slice(code.indexOf('const sampleHTML='),code.lastIndexOf('return {inject:'))})
 await p.evaluate(()=>{const list=v=>({getSnapshot:()=>v,subscribe:()=>()=>{}});window.newChat=()=>{throw Error('recycle must not start an LLM session')};mount(document.querySelector('#app'),{sessions:{list:list({byId:{}})},workspaces:{list:list({items:[],archivedSessionIds:[]})}})})
 const card=p.locator('.card-title',{hasText:base});await card.waitFor();await card.click();await p.locator('#more-btn').click();await p.locator('#menu-remove').click();await p.locator('#trash-confirm').waitFor()
 assert((await p.locator('#catbox').innerText()).includes('全部 2 个版本'));assert.equal(fileList().length,2);await p.locator('#trash-cancel').click();assert.equal(fileList().length,2)
 await p.locator('#more-btn').click();await p.locator('#menu-remove').click();await p.locator('#trash-confirm').waitFor();await p.locator('#trash-confirm').click();await card.waitFor({state:'detached'});assert.equal(fileList().length,0)
 const trash=await(await req('list')).json();assert.equal(trash.records.length,1);assert.deepEqual(trash.records[0].files,[name1,name2]);const id=trash.records[0].id
 // Conflict remains recoverable and does not overwrite a new file.
 fs.writeFileSync(path.join(root,name1),'<html><title>同名冲突</title></html>');assert.equal((await req('restore',{method:'POST',body:{id}})).status,409);assert.equal(fs.readFileSync(path.join(root,name1),'utf8'),'<html><title>同名冲突</title></html>');fs.unlinkSync(path.join(root,name1))
 await p.locator('#trash').click();await p.locator('#trash-restore-0').waitFor();assert((await p.locator('#catbox').innerText()).includes(base));await p.locator('#trash-restore-0').click();await p.getByText('回收站为空。',{exact:true}).waitFor();await p.getByRole('button',{name:'关闭',exact:true}).click();await card.waitFor();assert.equal(fs.readFileSync(path.join(root,name1),'utf8'),v1);assert.equal(fs.readFileSync(path.join(root,name2),'utf8'),v2)
 await card.click();assert.equal(await p.locator('#versions option').count(),2);await p.frameLocator('#page').getByText('最新版本').waitFor()
 console.log('OK actual browser confirmation/cancel, all versions moved and absent from list, trash visible, conflict prevented, restore exact bytes & version list')
}finally{if(browser)await browser.close();owner.closeAllConnections?.();await new Promise(r=>owner.close(r));for(const d of disposers)d();if(old===undefined)delete process.env.LIVEPAGE_DIR;else process.env.LIVEPAGE_DIR=old;fs.rmSync(root,{recursive:true,force:true})}
