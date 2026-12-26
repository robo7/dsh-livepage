import assert from 'node:assert/strict'
import http from 'node:http'
import fs from 'node:fs'
import {createRequire} from 'node:module'
import {ShareRegistry,SHARE_PATHS,registerShareRoutes,lanInterfaces,privateIP,sameSubnet} from '../../server/share.mjs'
const {chromium}=createRequire(import.meta.url)('../helpers/playwright-loader.cjs').loadPlaywright()
const registry=new ShareRegistry({interfaces:()=>[{name:'loopback-test-only',address:'127.0.0.1',mask:'255.0.0.0'}]})
const view=value=>({width:840,root:{tag:'div',children:[{tag:'h1',children:[value]}]}})
const payload=(key,extra={})=>({key,name:key+'.v1.livepage.html',title:'测试 '+key,view:view('SYNTHETIC_VISIBLE'),...extra})
let synthetic='<html><title>合成分享页</title><body><h1>仅合成内容</h1><button id="counter">0</button><div style="display:none">PRIVATE_HIDDEN_SENTINEL</div><div style="visibility:hidden">PRIVATE_INVISIBLE_SENTINEL</div><div style="clip-path:circle(0)">PRIVATE_CLIPPED_SENTINEL</div><div style="opacity:0">PRIVATE_TRANSPARENT_SENTINEL</div><input type="password" value="PRIVATE_PASSWORD_SENTINEL"><script>const privateScript="PRIVATE_SCRIPT_SENTINEL";counter.onclick=()=>counter.textContent=String(Number(counter.textContent)+1)</script></body></html>'
// A full-sized source still shares only its rendered content.
synthetic=synthetic.replace('</body>','<!--'+'x'.repeat(10*1024*1024-Buffer.byteLength(synthetic)-7)+'--></body>')
assert.equal(Buffer.byteLength(synthetic),10*1024*1024)
const get=async(path,options={})=>fetch(path,{...options,signal:AbortSignal.timeout(5000)})
const routeMap=new Map(),disposers=[]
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
 if(url.pathname==='/livepage-api/list')body={ok:true,dir:'/synthetic',entries:[{name:'demo.v1.livepage.html',size:Buffer.byteLength(synthetic)}]}
 else if(url.pathname==='/livepage-api/file'&&url.searchParams.get('name')==='demo.v1.livepage.html')body={ok:true,html:synthetic}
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
 for(const extra of [{address:'0.0.0.0'},{html:'<html>private</html>'},{snapshot:{private:'private'}},{password:'1'}])await assert.rejects(registry.start(payload('bad',extra)))
 await assert.rejects(registry.start(payload('script',{view:{width:600,root:{tag:'script',children:['alert(1)']}}})))
 const forged=Buffer.alloc(33);Buffer.from('89504e470d0a1a0a','hex').copy(forged);forged.writeUInt32BE(13,8);forged.write('IHDR',12);forged.writeUInt32BE(100_000,16);forged.writeUInt32BE(100_000,20)
 await assert.rejects(registry.start(payload('img-bomb',{view:{width:600,root:{tag:'img',png:'data:image/png;base64,'+forged.toString('base64')}}})))
 const share=await registry.start(payload('first'))
 assert.match(share.url,/^http:\/\/127\.0\.0\.1:\d+\/[a-f0-9]{64}$/);assert.equal(share.passwordProtected,false)
 assert(!share.url.includes(share.id))
 await assert.rejects(registry.start(payload('first')),/正在分享/)
 const home=await get(share.url);assert.equal(home.status,200);assert.equal(home.headers.get('cache-control'),'no-store')
 assert(home.headers.get('content-security-policy').includes("script-src 'none'"))
 assert((await home.text()).includes('SYNTHETIC_VISIBLE'))
 for(const p of ['/','/livepage-api/list','/livepage-api/share/stop','/etc/passwd','/'+share.id,'/random'])assert.equal((await get(new URL(p,share.url))).status,404,p)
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
 assert((await (await get(protectedShare.url,{headers:{cookie}})).text()).includes('SYNTHETIC_VISIBLE'))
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
 const bigView=view('x'.repeat(4*1024*1024))
 const big=await control(SHARE_PATHS.start,{method:'POST',body:payload('big-view',{view:bigView})})
 assert.equal(big.status,200);const bigShare=(await big.json()).share
 assert((await(await get(bigShare.url)).text()).length>3_000_000)
 registry.stop(bigShare.id)
 const tooBig=await control(SHARE_PATHS.start,{method:'POST',body:payload('oversize-view',{view:view('x'.repeat(12*1024*1024))})})
 assert.equal(tooBig.status,400)
 assert.equal(registry.list().length,0)
 console.log('OK: automatic private address, schema-only view, exact token routes, password/cookie/rate limits, stop, owner auth/CSRF')
 browser=await chromium.launch({channel:'chrome'})
 const p=await browser.newPage(), visitor=await browser.newPage()
 p.setDefaultTimeout(7000);visitor.setDefaultTimeout(7000)
 await p.goto(origin)
 const code=fs.readFileSync(new URL('../../client.js',import.meta.url),'utf8')
 await p.addScriptTag({content:code.slice(code.indexOf('const sampleHTML='),code.lastIndexOf('return {inject:'))})
 await p.evaluate(()=>{
  const watchers=new Set(),now=new Date(),day=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-')
  const make=x=>({projectionValues:{livepageLines:{days:{[day]:{added:x,modified:3,deleted:2,skipped:0,secret:'PRIVATE_DATA_SENTINEL'}}}}})
  let byId={a:make(12),archived:make(999)}
  window.changeStats=x=>{byId={a:make(x),archived:make(999)};watchers.forEach(fn=>fn())}
  mount(document.querySelector('#app'),{sessions:{list:{getSnapshot:()=>({phase:'ready',byId}),subscribe:fn=>{watchers.add(fn);return()=>watchers.delete(fn)}}},workspaces:{list:{getSnapshot:()=>({items:[],archivedSessionIds:['archived']}),subscribe:()=>()=>{}}}})
 })
 await p.locator('.card-title',{hasText:'合成分享页'}).click()
 const counter=p.frameLocator('#page').locator('#counter')
 for(let i=0;i<25&&!await counter.evaluate(e=>typeof e.onclick==='function');i++)await p.waitForTimeout(20)
 await counter.evaluate(e=>e.click())
 assert.equal(await counter.innerText(),'1')
 await p.locator('#share').click();await p.locator('#share-start').waitFor()
 assert.equal(registry.list().length,0)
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
 const raw=await (await get(url)).text()
 for(const sentinel of ['PRIVATE_HIDDEN_SENTINEL','PRIVATE_INVISIBLE_SENTINEL','PRIVATE_CLIPPED_SENTINEL','PRIVATE_TRANSPARENT_SENTINEL','PRIVATE_PASSWORD_SENTINEL','PRIVATE_SCRIPT_SENTINEL'])assert(!raw.includes(sentinel),sentinel+' was leaked')
 await visitor.goto(url)
 assert.equal(await visitor.locator('h1').innerText(),'仅合成内容')
 assert.equal(await visitor.locator('button').innerText(),'1','actual owner-rendered state shared')
 assert.equal(await visitor.locator('script').count(),0)
 await p.locator('#share-stop').click();await p.locator('#share-start').waitFor()
 await assert.rejects(get(url))
 await p.getByRole('button',{name:'关闭',exact:true}).click();await p.locator('#back').click()
 await p.locator('.card-title',{hasText:'工作统计'}).click()
 await p.frameLocator('#page').locator('article b').first().getByText('12',{exact:true}).waitFor()
 await p.locator('#share').click();await p.locator('#share-password').fill('synthetic-view-password')
 await p.locator('#share-start').click();await p.locator('#share-stop').waitFor({timeout:12000})
 const frozen=await p.locator('#share-url').inputValue()
 await visitor.goto(frozen)
 assert.equal(await visitor.locator('input[type=password]').count(),1)
 assert(!((await visitor.locator('body').innerText()).includes('工作统计')))
 await visitor.locator('#password').fill('synthetic-view-password');await visitor.getByRole('button',{name:'查看活页'}).click()
 try{await visitor.getByText('12',{exact:true}).first().waitFor()}catch(e){console.error('synthetic visitor content:',(await visitor.locator('body').innerText()).slice(0,600));throw e}
 const protectedHtml=await visitor.content()
 assert(!protectedHtml.includes('PRIVATE_DATA_SENTINEL'))
 assert(!protectedHtml.includes('synthetic-view-password'))
 await p.evaluate(()=>window.changeStats(84))
 await p.frameLocator('#page').locator('article b').first().getByText('84',{exact:true}).waitFor()
 assert(await visitor.getByText('12',{exact:true}).first().isVisible(),'shared displayed state stays fixed')
 assert.equal(await visitor.getByText('84',{exact:true}).count(),0)
 await p.locator('#share-stop').click();await p.locator('#share-start').waitFor()
 await assert.rejects(get(frozen))
 assert.equal(registry.list().length,0)
 console.log('OK: one-action actual rendered state share, hidden source/data/password excluded, visible session numbers captured, optional password UI, revocation')
}finally{
 if(browser)await browser.close()
 registry.dispose()
 owner.closeAllConnections?.();await new Promise(resolve=>owner.close(()=>resolve()))
 for(const d of disposers)d()
}
