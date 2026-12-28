import assert from 'node:assert/strict'
import http from 'node:http'
import {fileURLToPath} from 'node:url'
import fs from 'node:fs'
import {createRequire} from 'node:module'
import {ShareRegistry,SHARE_PATHS,registerShareRoutes,lanInterfaces,privateIP,sameSubnet} from '../../server/share.mjs'
const {chromium}=createRequire(import.meta.url)('../helpers/playwright-loader.cjs').loadPlaywright()
const registry=new ShareRegistry({interfaces:()=>[{name:'loopback-test-only',address:'127.0.0.1',mask:'255.0.0.0'}]})
const docHtml=value=>'<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>测试</title></head><body><h1>'+value+'</h1><div id="live"></div><script>window.LivePage?.subscribe(d=>{document.getElementById("live").textContent=String(d.text||"")})</script></body></html>'
const payload=(key,extra={})=>({key,name:key+'.v1.livepage.html',title:'测试 '+key,html:docHtml('SYNTHETIC_VISIBLE'),...extra})
const interactivePage=`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>交互切换演示页</title><style>body{font:15px/1.6 system-ui;padding:24px}.tabs{display:flex;gap:8px}.tab.active{background:#067b68;color:#fff}.panel{display:none;margin-top:16px}.panel.active{display:block}</style></head><body><h1>交互切换演示页</h1><div class="tabs"><button id="tab-a" class="tab active" type="button">概览视图</button><button id="tab-b" class="tab" type="button">明细视图</button><button id="counter" type="button">0</button></div><section id="panel-a" class="panel active">这是概览面板内容</section><section id="panel-b" class="panel">这是切换后的明细面板内容</section><div id="agent-state"></div><script>
const tabA=document.getElementById('tab-a'),tabB=document.getElementById('tab-b'),panelA=document.getElementById('panel-a'),panelB=document.getElementById('panel-b'),counter=document.getElementById('counter');
tabA.onclick=()=>{tabA.classList.add('active');tabB.classList.remove('active');panelA.classList.add('active');panelB.classList.remove('active')};
tabB.onclick=()=>{tabB.classList.add('active');tabA.classList.remove('active');panelB.classList.add('active');panelA.classList.remove('active')};
counter.onclick=()=>{counter.textContent=String(Number(counter.textContent)+1)};
document.getElementById('agent-state').textContent=window.LivePage?.agent?'AGENT_AVAILABLE':'AGENT_ABSENT';
</script></body></html>`
const get=async(path,options={})=>fetch(path,{...options,signal:AbortSignal.timeout(5000)})
const routeMap=new Map(),disposers=[]
const metrics=fs.readFileSync(new URL('../../examples/经营指标.v1.livepage.html',import.meta.url),'utf8')
let sales=4065900
const excel=fs.readFileSync(new URL('../../examples/华南区经营分析.v1.livepage.html',import.meta.url),'utf8')
registerShareRoutes({
 connection:{requestRejection:req=>req.headers.cookie?.includes('lp-test=ok')?undefined:401},
 webServer:{register:r=>{routeMap.set(r.path,r);return()=>routeMap.delete(r.path)}},
 effect:fn=>{const stop=fn();disposers.push(stop);return stop}
},{registry})
const owner=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1'),route=routeMap.get(url.pathname)
 if(route){void route.handler(req,res);return}
 if(url.pathname==='/'){
  res.setHeader('set-cookie','lp-test=ok; Path=/; HttpOnly; SameSite=Strict');res.setHeader('content-type','text/html; charset=utf-8')
  res.end('<html><body><div id="app" style="height:850px"></div></body></html>');return
 }
 let body
 if(url.pathname==='/livepage-api/list')body={ok:true,dir:'/synthetic',entries:[{name:'经营看板.v1.livepage.html',size:Buffer.byteLength(metrics)},{name:'demo.v1.livepage.html',size:Buffer.byteLength(interactivePage)},{name:'excel.v1.livepage.html',size:Buffer.byteLength(excel)}]}
 else if(url.pathname==='/livepage-api/file'&&url.searchParams.get('name')==='经营看板.v1.livepage.html')body={ok:true,html:metrics}
 else if(url.pathname==='/livepage-api/data')body={ok:true,value:{net:sales,target:4400000,month:11,secret:'OWNER_ONLY_FLAG'}}
 else if(url.pathname==='/livepage-api/file'&&url.searchParams.get('name')==='excel.v1.livepage.html')body={ok:true,html:excel}
 else if(url.pathname==='/livepage-api/file'&&url.searchParams.get('name')==='demo.v1.livepage.html')body={ok:true,html:interactivePage}
 else{res.statusCode=404;body={ok:false}}
 res.setHeader('content-type','application/json');res.end(JSON.stringify(body))
})
let browser
try{
 assert(privateIP('10.0.0.2')&&privateIP('172.16.3.4')&&privateIP('192.168.0.3'))
 assert(!privateIP('127.0.0.1')&&!privateIP('8.8.8.8')&&!privateIP('172.32.0.1'))
 assert(sameSubnet('192.168.1.4','255.255.255.0','192.168.1.7'))
 assert(!sameSubnet('192.168.1.4','255.255.255.0','192.168.2.7'))
 assert.deepEqual(lanInterfaces({en0:[{family:'IPv4',internal:false,address:'192.168.1.2',netmask:'255.255.255.0'}],utun1:[{family:'IPv4',internal:false,address:'10.0.0.2',netmask:'255.255.255.0'}],eth1:[{family:'IPv4',internal:false,address:'8.8.8.8',netmask:'255.255.255.0'}]}),[{name:'en0',address:'192.168.1.2',mask:'255.255.255.0'}])
 for(const extra of [{address:'0.0.0.0'},{snapshot:{private:'private'}},{password:'1'},{html:''}])await assert.rejects(registry.start(payload('bad',extra)))
 const share=await registry.start(payload('first'))
 assert.match(share.url,/^http:\/\/127\.0\.0\.1:\d+\/[a-f0-9]{64}$/);assert.equal(share.passwordProtected,false)
 assert.equal(share.mode,'interactive')
 assert(!share.url.includes(share.id))
 await assert.rejects(registry.start(payload('first')),/正在分享/)
 const home=await get(share.url);assert.equal(home.status,200);assert.equal(home.headers.get('cache-control'),'no-store')
 assert(home.headers.get('content-security-policy').includes("frame-src 'self'"))
 const shellBody=await home.text()
 const frameMatch=shellBody.match(/src="(\/[a-f0-9]{64}\/frame\/[a-f0-9]{48})"/)
 assert(frameMatch,'guest shell issues one-time frame handle')
 const frameRes=await get(new URL(frameMatch[1],share.url))
 assert.equal(frameRes.status,200)
 assert(frameRes.headers.get('content-security-policy').includes("connect-src 'none'"))
 assert((await frameRes.text()).includes('SYNTHETIC_VISIBLE'))
 // Frame handle is single-use.
 assert.equal((await get(new URL(frameMatch[1],share.url))).status,404)
 for(const p of ['/','/livepage-api/list','/livepage-api/share/stop','/etc/passwd','/'+share.id,'/random'])assert.equal((await get(new URL(p,share.url))).status,404,p)
 assert.equal((await get(share.url+'/state')).status,404)
 assert.equal((await get(share.url+'/page')).status,404)
 assert.equal((await get(share.url,{method:'POST'})).status,405)
 assert.equal((await get(share.url,{method:'HEAD'})).status,200)
 assert.equal(await new Promise((resolve,reject)=>http.get(share.url,{headers:{host:'untrusted.example'}},r=>{r.resume();resolve(r.statusCode)}).on('error',reject)),404)

 const protectedShare=await registry.start(payload('protected',{password:'synthetic-pass-123'}))
 assert.equal(protectedShare.passwordProtected,true)
 assert(!JSON.stringify(registry.list()).includes('synthetic-pass-123'))
 const denied=await get(protectedShare.url);assert.equal(denied.status,401);const deniedBody=await denied.text()
 assert(!deniedBody.includes('SYNTHETIC_VISIBLE')&&!deniedBody.includes('synthetic-pass-123'))
 assert.equal((await get(protectedShare.url+'/page')).status,404)
 const unlock=(password,options={})=>get(protectedShare.url+'/unlock',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({password}),redirect:'manual',...options})
 assert.equal((await unlock('wrong')).status,401)
 const auth=await unlock('synthetic-pass-123');assert.equal(auth.status,303)
 const cookie=auth.headers.get('set-cookie').split(';')[0]
 const unlockedShell=await (await get(protectedShare.url,{headers:{cookie}})).text()
 const unlockedFrame=unlockedShell.match(/src="(\/[a-f0-9]{64}\/frame\/[a-f0-9]{48})"/)?.[1]
 assert(unlockedFrame)
 // Sandboxed iframe loads via single-use handle without needing cookies.
 assert((await (await get(new URL(unlockedFrame,protectedShare.url))).text()).includes('SYNTHETIC_VISIBLE'))
 assert.equal((await get(protectedShare.url,{headers:{cookie:'lp_access=bad'}})).status,401)
 for(let i=0;i<3;i++)assert.equal((await unlock('wrong')).status,401)
 assert.equal((await unlock('wrong')).status,429)
 registry.stop(protectedShare.id);await assert.rejects(get(protectedShare.url,{headers:{cookie}}))
 assert.equal((await get(share.url)).status,200)
 registry.stop(share.id);await assert.rejects(get(share.url))

 await new Promise(resolve=>owner.listen(0,'127.0.0.1',resolve))
 const origin='http://127.0.0.1:'+owner.address().port
 const control=(suffix,{method='GET',auth=true,from=origin,body}={})=>get(origin+suffix,{method,headers:{...(auth?{cookie:'lp-test=ok'}:{}),...(from?{origin:from}:{}),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})})
 assert.equal((await control(SHARE_PATHS.list,{auth:false})).status,401)
 assert.equal((await control(SHARE_PATHS.start,{method:'POST',auth:false,body:payload('no-auth')})).status,401)
 assert.equal((await control(SHARE_PATHS.start,{method:'POST',from:'https://other.invalid',body:payload('cross-origin')})).status,403)
 assert.equal((await control(SHARE_PATHS.start,{method:'POST',from:null,body:payload('missing-origin')})).status,403)
 const update=(body,options={})=>control(SHARE_PATHS.update,{method:'POST',body,...options})
 const live=await registry.start(payload('dynamic',{dynamic:true,data:{text:'v1'}}))
 const change={id:live.id,key:live.key,name:live.name,data:{text:'v2'}}
 assert.equal((await update(change,{auth:false})).status,401)
 assert.equal((await update(change,{from:'https://other.invalid'})).status,403)
 assert.equal((await update({...change,name:'other'})).status,409)
 assert.equal((await update({...change,unknown:1})).status,400)
 assert.equal((await update(change)).status,200)
 assert.equal((await (await get(live.url+'/state')).json()).data.text,'v2')
 registry.stop(live.id)
 assert.equal((await update(change)).status,404)
 const bigHtml='<!doctype html><div>'+'x'.repeat(4*1024*1024)+'</div>'
 const big=await control(SHARE_PATHS.start,{method:'POST',body:payload('big-html',{html:bigHtml})})
 assert.equal(big.status,200);const bigShare=(await big.json()).share
 registry.stop(bigShare.id)
 const tooBig=await control(SHARE_PATHS.start,{method:'POST',body:payload('oversize-html',{html:'<!doctype html>'+'x'.repeat(11*1024*1024)})})
 assert.equal(tooBig.status,413)
 assert.equal(registry.list().length,0)
 console.log('OK: automatic private address, sandboxed frame + single-use handle, password/cookie/rate limits, stop, owner auth/CSRF')

 browser=await chromium.launch({channel:'chrome'})
 const p=await browser.newPage(), visitor=await browser.newPage(), visitor2=await browser.newPage()
 p.setDefaultTimeout(7000);visitor.setDefaultTimeout(7000);visitor2.setDefaultTimeout(7000)
 p.on('pageerror',e=>console.error('OWNER PAGEERROR:',e.message))
 visitor.on('pageerror',e=>console.error('VISITOR PAGEERROR:',e.message))
 await p.goto(origin)
 const code=fs.readFileSync(new URL('../../client.js',import.meta.url),'utf8')
 await p.addScriptTag({content:code.slice(code.indexOf('const sampleHTML='),code.lastIndexOf('return {inject:'))})
 await p.evaluate(()=>{
  const watchers=new Set(),now=new Date(),day=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-')
  const make=x=>({projectionValues:{livepageLines:{days:{[day]:{added:x,modified:3,deleted:2,skipped:0,secret:'PRIVATE_DATA_SENTINEL'}}}}})
  let byId={a:make(12),archived:make(999)}
  window.changeStats=x=>{byId={a:make(x),archived:make(999),outside:make(100)};watchers.forEach(fn=>fn())}
  mount(document.querySelector('#app'),{sessions:{list:{getSnapshot:()=>({phase:'ready',byId}),subscribe:fn=>{watchers.add(fn);return()=>watchers.delete(fn)}}},workspaces:{list:{getSnapshot:()=>({items:[{workspaceId:'chosen',title:'统计测试区',sessionIds:['a','archived']}],archivedSessionIds:['archived']}),subscribe:()=>()=>{}}}})
 })

 // 1. Interactive page with tab-switching buttons: visitors get the exact same interactive page and act independently.
 await p.locator('.card-title',{hasText:'交互切换演示页'}).click()
 await p.frameLocator('#page').locator('#agent-state').getByText('AGENT_ABSENT',{exact:true}).waitFor()
 await p.frameLocator('#page').locator('#tab-b').evaluate(e=>e.click())
 await p.frameLocator('#page').locator('#panel-b').waitFor({state:'visible'})
 await p.locator('#share').click();await p.locator('#share-start').waitFor()
 assert.equal(registry.list().length,0)
 assert.match(await p.locator('#share-disclosure').textContent(),/HTML 源码、脚本、隐藏内容/ )
 assert.equal(await p.locator('#share-address').count(),0)
 assert.equal(await p.locator('#share-snapshot').count(),0)
 assert.equal(await p.locator('#share-password').inputValue(),'')
 // Modal validation must be inline, not hidden behind the dialog backdrop.
 for(const viewport of [{width:1440,height:900},{width:900,height:340},{width:390,height:650}]){
   await p.setViewportSize(viewport)
   await p.locator('#share-password').fill('abc');await p.locator('#share-start').click()
   const error=p.locator('#share-password-error');await error.waitFor()
   assert.equal(await error.innerText(),'访问密码至少 4 个字符');assert.equal(await p.locator('#share-password').getAttribute('aria-invalid'),'true')
   const visible=await error.evaluate(el=>{const r=el.getBoundingClientRect(),d=el.closest('dialog').getBoundingClientRect();return r.top>=Math.max(0,d.top)-1&&r.bottom<=Math.min(innerHeight,d.bottom)+1&&r.width>0})
   assert(visible,'inline password error fully visible at '+JSON.stringify(viewport));assert.equal(registry.list().length,0)
   await p.locator('#share-password').fill('');assert.equal(await error.isVisible(),false)
 }
 await p.setViewportSize({width:1280,height:800})
 await p.locator('#share-start').click();await p.locator('#share-stop').waitFor({timeout:12000})
 const url=await p.locator('#share-url').inputValue()
 await visitor.goto(url);await visitor2.goto(url)
 const vf1=visitor.frameLocator('#lp-frame'),vf2=visitor2.frameLocator('#lp-frame')
 assert.equal(await visitor.locator('#lp-frame').getAttribute('sandbox'),'allow-scripts')
 assert.equal(await vf1.locator('h1').innerText(),'交互切换演示页')
 assert.equal(await vf1.locator('#agent-state').innerText(),'AGENT_ABSENT')
 // Visitor 1 switches tabs and clicks counter; visitor 2 stays independent.
 await vf1.locator('#tab-b').click()
 await vf1.locator('#panel-b').waitFor({state:'visible'})
 await vf1.locator('#counter').click()
 assert.equal(await vf1.locator('#counter').innerText(),'1')
 assert.equal(await vf2.locator('#panel-a').isVisible(),true)
 assert.equal(await vf2.locator('#counter').innerText(),'0')
 // Verify sandbox isolation: opaque origin has no access to parent document or cookies.
 assert.deepEqual(await vf1.locator('body').evaluate(()=>{
   const blocked=fn=>{try{fn();return false}catch{return true}}
   return {origin:window.origin,noParentDoc:blocked(()=>window.parent.document.title),noCookie:blocked(()=>document.cookie)}
 }),{origin:'null',noParentDoc:true,noCookie:true})
 await p.locator('#share-stop').click();await p.locator('#share-start').waitFor()
 await assert.rejects(get(url))
 await p.getByRole('button',{name:'关闭',exact:true}).click();await p.locator('#back').click()

 // 2. Built-in work stats with password protection + live session updates without resetting visitor's toggle.
 await p.locator('.card-title',{hasText:'工作统计'}).click()
 await p.frameLocator('#page').locator('article b').first().getByText('12',{exact:true}).waitFor()
 await p.locator('#share').click();await p.locator('#share-password').fill('synthetic-view-password')
 assert.match(await p.locator('#share-foreground').textContent(),/仅工作区「统计测试区」/)
 await p.locator('#share-start').click();await p.locator('#share-stop').waitFor({timeout:12000})
 const frozen=await p.locator('#share-url').inputValue()
 await visitor.goto(frozen)
 assert.equal(await visitor.locator('input[type=password]').count(),1)
 assert(!((await visitor.locator('body').innerText()).includes('工作统计')))
 await visitor.locator('#password').fill('synthetic-view-password');await visitor.getByRole('button',{name:'查看活页'}).click()
 const statsFrame=visitor.frameLocator('#lp-frame')
 await statsFrame.locator('#val-added').getByText('12',{exact:true}).waitFor()
 assert(!(await visitor.content()).includes('synthetic-view-password'))
 // Visitor switches range button to 3 天; live update keeps the visitor's selection without reloading.
 await statsFrame.locator('[data-range="3"]').click()
 assert.equal(await statsFrame.locator('#range-seg .on').getAttribute('data-range'),'3')
 let statsNavs=0;visitor.on('framenavigated',f=>{if(f===visitor.mainFrame())statsNavs++})
 await p.evaluate(()=>window.changeStats(84))
 await p.frameLocator('#page').locator('article b').first().getByText('184',{exact:true}).waitFor()
 await statsFrame.locator('#val-added').getByText('84',{exact:true}).waitFor({timeout:12000})
 assert.equal(statsNavs,0,'live data updates push through MessageChannel without reloading')
 assert.equal(await statsFrame.locator('#range-seg .on').getAttribute('data-range'),'3')
 assert.equal(visitor.url(),frozen)
 assert.equal((await get(frozen,{method:'HEAD'})).status,401)
 await p.locator('#share-stop').click();await p.locator('#share-start').waitFor()
 await assert.rejects(get(frozen))
 await p.getByRole('button',{name:'关闭',exact:true}).click()
 await p.locator('#back').click()

 // 3. Excel upload page: imported workbook replays on visitor, filter buttons work, replacing Excel syncs live.
 await p.locator('.card-title',{hasText:'华南区经营分析'}).click()
 const dashboard=p.frameLocator('#page')
 const loadBook=async month=>{
   const file=fileURLToPath(new URL('../../examples/华南区经营明细-'+month+'月.xlsx',import.meta.url))
   await dashboard.locator('#book').setInputFiles(file)
   await dashboard.locator('#filename',{hasText:month+'月.xlsx'}).waitFor()
 }
 await loadBook(11)
 p.on('dialog',d=>d.accept())
 await p.locator('#share').click()
 assert.match(await p.locator('#share-foreground').textContent(),/华南区经营明细-11月.xlsx.*整份文件.*隐藏工作表/)
 await p.locator('#share-start').click()
 const excelUrl=await p.locator('#share-url').inputValue()
 await visitor.goto(excelUrl)
 const excelFrame=visitor.frameLocator('#lp-frame')
 await excelFrame.getByText('406.6',{exact:true}).first().waitFor({timeout:12000})
 // Visitor can click filter toggle buttons interactively.
 const allRows=await excelFrame.locator('tbody tr').count()
 await excelFrame.locator('button[data-a="filter-miss"]').click()
 await excelFrame.locator('button[data-a="filter-miss"].chosen').waitFor()
 const missRows=await excelFrame.locator('tbody tr').count()
 assert(missRows>0&&missRows<allRows,'visitor filter toggle narrows store table interactively')
 // Agent button stays disabled on visitor side.
 assert.equal(await excelFrame.locator('#run').isDisabled(),true)
 await p.getByRole('button',{name:'关闭',exact:true}).click()
 // Owner swaps to 12 月 Excel; visitor updates on the same URL without reloading.
 let excelNavs=0;visitor.on('framenavigated',f=>{if(f===visitor.mainFrame())excelNavs++})
 await loadBook(12)
 await excelFrame.getByText('450.0',{exact:true}).first().waitFor({timeout:12000})
 assert.equal(excelNavs,0)
 assert.equal(visitor.url(),excelUrl)
 await p.locator('#share').click()
 await p.locator('#share-stop').click()
 await p.locator('#share-start').waitFor()
 await p.getByRole('button',{name:'关闭',exact:true}).click()
 await p.locator('#back').click()

 // Force prepare to fail. Inspect both owner POSTs and the actual visitor state.
 let attempts=0
 const posted=[]
 await p.route('**/livepage-api/share/prepare',route=>{attempts++;return route.fulfill({status:503,json:{ok:false}})})
 const observe=req=>{
   if([SHARE_PATHS.start,SHARE_PATHS.update].includes(new URL(req.url()).pathname))posted.push(req.postDataJSON())
 }
 p.on('request',observe)
 await p.locator('.card-title',{hasText:'经营看板'}).click()
 await p.locator('#connect').click()
 await p.frameLocator('#page').locator('#net').getByText('406.59',{exact:true}).waitFor()
 await p.locator('#share').click()
 assert.match(await p.locator('#share-foreground').textContent(),/仅同步公开数值.*净销售额（net）/)
 assert.equal(attempts,1)
 await p.locator('#share-start').click()
 const restricted=await p.locator('#share-url').inputValue()
 await visitor.goto(restricted)
 const metricFrame=visitor.frameLocator('#lp-frame')
 await metricFrame.locator('#net').getByText('406.59',{exact:true}).waitFor()
 sales=4500300
 await metricFrame.locator('#net').getByText('450.03',{exact:true}).waitFor({timeout:12000})
 assert(posted.length>=2)
 for(const request of posted){
   assert.deepEqual(Object.keys(request.data).sort(),['month','net','target'])
   assert(!JSON.stringify(request).includes('OWNER_ONLY_FLAG'))
   assert(!Object.hasOwn(request,'files'))
 }
 assert.deepEqual((await (await get(restricted+'/state')).json()).data,{month:11,net:sales,target:4400000})
 await p.locator('#share-stop').click();await p.locator('#share-start').waitFor()
 await p.getByRole('button',{name:'关闭',exact:true}).click();await p.locator('#back').click()
 p.off('request',observe)
 await p.unroute('**/livepage-api/share/prepare')
 console.log('OK: failed prepare keeps declared fields on start, update and guest state')

 // 4. Browser-imported local HTML with file input & toggle button: WYSIWYG interactive + file replay & sync.
 const imported='<!doctype html><html><title>本地导入交互页</title><body><h1 id="heading">未导入</h1><button id="toggle" type="button">模式A</button><input id="f" type="file"><script>document.getElementById("toggle").onclick=e=>{e.target.textContent=e.target.textContent==="模式A"?"模式B":"模式A"};document.getElementById("f").onchange=async e=>{const f=e.target.files[0];if(f)document.getElementById("heading").textContent="已导入:"+f.name+":"+(await f.text())}</script></body></html>'
 await p.locator('#upload').setInputFiles({name:'本地导入交互页.html',mimeType:'text/html',buffer:Buffer.from(imported)})
 await p.locator('.card-title').filter({hasText:'本地导入交互页'}).first().click()
 await p.frameLocator('#page').locator('#f').setInputFiles({name:'a.txt',mimeType:'text/plain',buffer:Buffer.from('HELLO_A')})
 await p.frameLocator('#page').locator('#heading').getByText('已导入:a.txt:HELLO_A',{exact:true}).waitFor()
 await p.locator('#share').click()
 assert.match(await p.locator('#share-foreground').textContent(),/a\.txt/)
 await p.frameLocator('#page').locator('#f').setInputFiles({name:'new.txt',mimeType:'text/plain',buffer:Buffer.from('UNCONFIRMED')})
 await p.locator('#share-start').click()
 await p.locator('#share-password-error').getByText(/导入文件已变化/).waitFor()
 assert.equal(registry.list().length,0)
 await p.getByRole('button',{name:'关闭',exact:true}).click()
 await p.frameLocator('#page').locator('#f').setInputFiles({name:'a.txt',mimeType:'text/plain',buffer:Buffer.from('HELLO_A')})
 await p.locator('#share').click()
 await p.locator('#share-start').click();const localUrl=await p.locator('#share-url').inputValue()
 await p.getByRole('button',{name:'关闭',exact:true}).click()
 await visitor.goto(localUrl)
 const localFrame=visitor.frameLocator('#lp-frame')
 await localFrame.locator('#heading').getByText('已导入:a.txt:HELLO_A',{exact:true}).waitFor()
 await localFrame.locator('#toggle').click()
 assert.equal(await localFrame.locator('#toggle').innerText(),'模式B')
 // Owner loads a new file -> visitor receives it automatically.
 await p.frameLocator('#page').locator('#f').setInputFiles({name:'b.txt',mimeType:'text/plain',buffer:Buffer.from('HELLO_B')})
 await localFrame.locator('#heading').getByText('已导入:b.txt:HELLO_B',{exact:true}).waitFor({timeout:12000})
 await p.locator('#share').click();await p.locator('#share-stop').click();await p.locator('#share-start').waitFor()

 assert.equal(registry.list().length,0)
 console.log('OK: WYSIWYG interactive share, tab/filter toggles, Excel & local file replay + live sync, password/sandbox isolation, revocation')
}finally{
 if(browser)await browser.close()
 registry.dispose()
 owner.closeAllConnections?.();await new Promise(resolve=>owner.close(()=>resolve()))
 for(const d of disposers)d()
}
