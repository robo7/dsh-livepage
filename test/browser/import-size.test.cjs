// Browser boundary and persistence regression: exact-sized synthetic files, reload, removal, undo.
const assert=require('node:assert/strict'), fs=require('node:fs')
const {chromium}=require('../helpers/playwright-loader.cjs').loadPlaywright()
const LIMIT=10*1024*1024
const pageHTML=(title,bytes)=>{const a=`<html><title>${title}</title><body><h1>中文内容</h1><!--`,b='--></body></html>';return a+'x'.repeat(bytes-Buffer.byteLength(a+b))+b}
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try {
 const p=await browser.newPage()
 const source=fs.readFileSync(__dirname+'/../../client.js','utf8')
 await p.route('http://localhost/',r=>r.fulfill({contentType:'text/html',body:'<div id="app" style="height:800px"></div>'}))
 await p.goto('http://localhost/')
 await p.evaluate(()=>localStorage.setItem('livepage:v1:'+location.origin+':global',JSON.stringify([{name:'legacy.html',n:1,base:'legacy',local:true,html:'<html><title>旧导入</title></html>',title:'旧导入'},{name:'V6.html',base:'V6.html-1700000000000',title:'旧六',local:true,html:'<html><title>旧六</title></html>'},{name:'V7.html',base:'V7-1700000000001',title:'旧七',local:true,html:'<html><title>旧七</title></html>'}])))
 async function mountPage(){
  await p.addScriptTag({content:source.slice(source.indexOf('const sampleHTML='),source.lastIndexOf('return {inject:'))})
  await p.evaluate(async()=>{
   const limit=10*1024*1024,a='<html><title>全局边界</title><body>汉字<!--',b='--></body></html>'
   const html=a+'x'.repeat(limit-new TextEncoder().encode(a+b).length)+b
   window.fetch=async url=>{
    const u=new URL(String(url),location.origin),result=u.pathname==='/livepage-api/list'?{ok:true,entries:[{name:'全局边界.v1.livepage.html',size:limit},{name:'超限文件.v1.livepage.html',size:limit+1}]}:u.pathname==='/livepage-api/file'?{ok:true,html}:{ok:true,shares:[],networks:[]}
    return new Response(JSON.stringify(result),{headers:{'content-type':'application/json'}})
   }
   const list=v=>({getSnapshot:()=>v,subscribe:()=>()=>{}})
   mount(document.querySelector('#app'),{sessions:{list:list({byId:{}})},workspaces:{list:list({items:[],archivedSessionIds:[]})}})
  })
 }
 await mountPage()
 const card=title=>p.locator('.card-title',{hasText:title})
 await card('全局边界').waitFor({timeout:20000});await card('旧导入').waitFor()
 const stamp=t=>p.locator('.card').filter({has:card(t)}).locator('.card-created')
 assert.equal(await stamp('旧导入').innerText(),'导入时间 未记录')
 assert.equal(await stamp('旧六').locator('time').getAttribute('datetime'),new Date(1700000000000).toISOString())
 assert.equal(await stamp('旧七').locator('time').getAttribute('datetime'),new Date(1700000000001).toISOString())
 assert.equal(await card('超限文件').count(),0)
 assert((await p.locator('#sync-tip').innerText()).includes('10 MiB'))
 const started=Date.now()
 await p.locator('#upload').setInputFiles({name:'exact.html',mimeType:'text/html',buffer:Buffer.from(pageHTML('本机边界',LIMIT))})
 await card('本机边界').waitFor({timeout:20000})
 const imported=await stamp('本机边界').locator('time').getAttribute('datetime')
 assert(Date.parse(imported)>=started&&Date.parse(imported)<=Date.now())
 await p.locator('#upload').setInputFiles({name:'oversize.html',mimeType:'text/html',buffer:Buffer.from(pageHTML('本机超限',LIMIT+1))})
 await p.locator('#toast-text',{hasText:'10 MiB'}).waitFor({timeout:10000});assert.equal(await card('本机超限').count(),0)
 assert(!await p.evaluate(()=>localStorage.getItem('livepage:v1:'+location.origin+':global').includes('本机边界')))
 await p.reload();await mountPage();await card('本机边界').waitFor({timeout:20000});await card('旧导入').waitFor()
 assert.equal(await stamp('本机边界').locator('time').getAttribute('datetime'),imported)
 await card('本机边界').click();await p.frameLocator('#page').locator('h1',{hasText:'中文内容'}).waitFor({timeout:15000})
 await p.locator('#more-btn').click();await p.locator('#menu-remove').click()
 await card('本机边界').waitFor({state:'detached',timeout:15000});await p.locator('#toast-action').click();await card('本机边界').waitFor({timeout:15000})
 await p.reload();await mountPage();await card('本机边界').waitFor({timeout:20000});await card('旧导入').waitFor();await card('本机边界').click();await p.locator('#more-btn').click();await p.locator('#menu-remove').click();await card('本机边界').waitFor({state:'detached',timeout:15000})
 await p.reload();await mountPage();await card('全局边界').waitFor({timeout:20000});await card('旧导入').waitFor();await p.waitForTimeout(800);assert.equal(await card('本机边界').count(),0)
 console.log('OK exact 10 MiB global discovery & browser import, +1 byte rejected, IndexedDB reload/remove/undo, old imports retained')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
