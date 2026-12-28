import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {setTimeout as sleep} from 'node:timers/promises'
import {ShareRegistry} from '../../server/share.mjs'
import {createShareSources,publicMetrics} from '../../server/share-sources.mjs'

const dir=fs.mkdtempSync(path.join(os.tmpdir(),'lp-bg-unit-'))
const ip=()=>[{name:'isolated',address:'127.0.0.1',mask:'255.0.0.0'}],sources=createShareSources({root:()=>dir})
const reg=new ShareRegistry({interfaces:ip,sources,interval:60000})
const name='月报.v1.livepage.html',key='file:月报'
const html=fs.readFileSync(new URL('../../examples/经营指标.v1.livepage.html',import.meta.url),'utf8')
fs.writeFileSync(path.join(dir,name),html)
const json=path.join(dir,'月报.data.json'),replace=obj=>{fs.writeFileSync(json+'.next',JSON.stringify(obj));fs.renameSync(json+'.next',json)}
const req={key,name,digest:createHash('sha256').update(html).digest('hex')}
const start=t=>reg.start({key,name,title:'测试',backgroundTicket:t})
const get=async u=>{const r=await fetch(u+'/state');return r.json()}
try{
 replace({month:1,net:12300,target:12500,private:'unused-test-data'})
 assert.equal(publicMetrics('<html></html>'),null);assert.equal(publicMetrics(html).fields.length,3)
 assert.equal(publicMetrics('<!--'+html+'-->'),null)
 assert.equal(publicMetrics('<html><body><template>'+html+'</template></body></html>'),null)
 assert.equal(publicMetrics(html.replace('"divisor":10000','"divisor":-1')),null)
 assert.equal(await reg.prepare({...req,digest:'0'.repeat(64)}),null)
 // Invalid share declaration must still be refused by prepare.
 const badName='异常声明.v1.livepage.html',badHtml=html.replace('"divisor":10000','"divisor":-1')
 fs.writeFileSync(path.join(dir,badName),badHtml)
 fs.writeFileSync(path.join(dir,'异常声明.data.json'),JSON.stringify({month:1,net:12300,target:12500}))
 assert.equal(await reg.prepare({key:'file:异常声明',name:badName,digest:createHash('sha256').update(badHtml).digest('hex')}),null)

 // Deliberately send the entire owner row to exercise the Host independently of the UI.
 const row={month:1,net:12300,target:12500,secret:'PRIVATE_ONLY'}
 const fg={key,name,title:'受限前台',html,data:row,dynamic:true}
 await assert.rejects(reg.start({...fg,html:badHtml}),/声明无效/)
 await assert.rejects(reg.start({...fg,html:html+html}),/声明无效/)
 await assert.rejects(reg.start({...fg,files:[]}),/原始文件/)
 await assert.rejects(reg.start({...fg,data:{...row,target:null}}),/公开字段/)
 const limited=await reg.start(fg)
 const ref={id:limited.id,key,name}
 assert.equal((await fetch(limited.url+'/files')).status,404)
 const first=await get(limited.url)
 assert.deepEqual(first.data,{month:1,net:12300,target:12500})
 assert(!(await (await fetch(limited.url)).text()).includes('PRIVATE_ONLY'))
 reg.update({...ref,data:{...row,secret:'PRIVATE_CHANGED'}})
 assert.equal((await get(limited.url)).revision,first.revision)
 reg.update({...ref,data:{...row,net:13000}})
 assert.deepEqual((await get(limited.url)).data,{month:1,net:13000,target:12500})
 assert.throws(()=>reg.update({...ref,data:{...row,net:[]}}),/公开字段/)
 assert.throws(()=>reg.update({...ref,files:[],data:row}),/原始文件/)
 assert.equal((await get(limited.url)).data.net,13000)
 reg.revoke({key,name})
 assert(!reg.records.has(limited.id))
 const filesOnly=await reg.start({...fg,html:'<input type="file">',data:undefined,files:[]})
 assert.throws(()=>reg.update({...ref,id:filesOnly.id,data:row}),/未授权实时数据/)
 reg.stop(filesOnly.id)

 // Plain trusted JSON livepage (without share.fields) also supports background sync with its original HTML.
 const plainName='通用看板.v1.livepage.html',plainHtml='<!doctype html><html><head><title>通用</title><script id="livepage" type="application/json">{"v":1,"source":"json"}</script></head><body><button id="tab">切换</button><div id="val"></div><script>window.LivePage?.subscribe(d=>{document.getElementById("val").textContent=d.label})</script></body></html>'
 fs.writeFileSync(path.join(dir,plainName),plainHtml)
 fs.writeFileSync(path.join(dir,'通用看板.data.json'),JSON.stringify({label:'初始值'}))
 const plainOffer=await reg.prepare({key:'file:通用看板',name:plainName,digest:createHash('sha256').update(plainHtml).digest('hex')})
 assert(plainOffer?.ticket&&plainOffer.kind==='json')
 const plainShare=await reg.start({key:'file:通用看板',name:plainName,title:'通用',backgroundTicket:plainOffer.ticket})
 assert.deepEqual((await get(plainShare.url)).data,{label:'初始值'})
 const plainShell=await (await fetch(plainShare.url)).text()
 const plainFramePath=plainShell.match(/src="(\/[a-f0-9]{64}\/frame\/[a-f0-9]{48})"/)?.[1]
 assert(plainFramePath,'shell embeds one-time frame handle')
 const plainFrameRes=await fetch(new URL(plainFramePath,plainShare.url))
 assert.equal(plainFrameRes.status,200)
 assert(plainFrameRes.headers.get('content-security-policy').includes("connect-src 'none'"))
 const plainFrameHtml=await plainFrameRes.text()
 assert(plainFrameHtml.includes('id="tab"')&&plainFrameHtml.includes('window.LivePage?.subscribe'))
 assert.equal((await fetch(new URL(plainFramePath,plainShare.url))).status,404,'frame handle is single-use')
 reg.stop(plainShare.id)

 const t1=await reg.prepare(req),t2=await reg.prepare(req)
 assert(t1?.ticket&&t2?.ticket&&t1.ticket!==t2.ticket)
 assert.equal(reg.records.size,0,'opening/cancelling a preview does not start any resource')
 const both=await Promise.allSettled([start(t1.ticket),start(t2.ticket)])
 assert.equal(both.filter(x=>x.status==='fulfilled').length,1)
 const share=both.find(x=>x.status==='fulfilled').value, record=reg.records.get(share.id),initial=await get(share.url)
 assert.equal(share.mode,'background');assert.deepEqual(initial.data,{month:1,net:12300,target:12500})
 // Metrics livepage also renders its own original HTML inside the sandboxed frame.
 const metricsShell=await (await fetch(share.url)).text()
 const metricsFramePath=metricsShell.match(/src="(\/[a-f0-9]{64}\/frame\/[a-f0-9]{48})"/)?.[1]
 assert(metricsFramePath)
 const metricsFrameHtml=await (await fetch(new URL(metricsFramePath,share.url))).text()
 assert(metricsFrameHtml.includes('id="delta"')&&metricsFrameHtml.includes('销售进度'))
 assert(!metricsFrameHtml.includes('unused-test-data'))

 const unchanged=await fetch(share.url+'/state',{headers:{'if-none-match':'"'+initial.revision+'"'}})
 assert.equal(unchanged.status,304);assert.equal(await unchanged.text(),'')
 assert.throws(()=>reg.update({id:share.id,key,name,data:{}}))
 replace({month:1,net:12300,target:12500,private:'another-private-value'});await reg.refreshBackground(record)
 assert.equal((await get(share.url)).revision,initial.revision)
 replace({month:1,net:'unknown',target:12500});await reg.refreshBackground(record)
 assert.equal((await get(share.url)).data,null)
 replace({month:2,net:19000,target:18000});await reg.refreshBackground(record)
 assert.equal((await get(share.url)).data.net,19000)
 fs.writeFileSync(path.join(dir,name),html+'\n<!--new version-->');await reg.refreshBackground(record)
 assert.equal((await get(share.url)).status,'revoked');assert.equal((await get(share.url)).data,null);assert(record.permanent)
 reg.revoke({key,name});assert.equal(reg.records.size,0)
 fs.writeFileSync(path.join(dir,name),html)
 const pending=await reg.prepare(req);reg.revoke({key,name})
 await assert.rejects(start(pending.ticket));assert.equal(reg.records.size,0)
 const expired=await reg.prepare(req);reg.tickets.get(expired.ticket).until=0;await assert.rejects(start(expired.ticket))
 // A declared source must remain a single ordinary bounded file inside the selected store.
 fs.writeFileSync(path.join(dir,'placeholder'),JSON.stringify({month:3,net:99,target:100}))
 fs.unlinkSync(json);fs.symlinkSync(path.join(dir,'placeholder'),json);assert.equal(await reg.prepare(req),null)
 fs.unlinkSync(json);fs.writeFileSync(json,' '.repeat(262145));assert.equal(await reg.prepare(req),null)
 const day=(()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')})()
 const values=n=>({values:{livepageLines:{days:{[day]:{added:n,sessions:1,files:1,name:'not a metric'}}}}})
 const ws={workspaceId:'w1',path:'/test/one',title:'fixture',sessionIds:['s1','s2']}
 let workspaces=[ws],archived=['s2']
 const unbind=sources.bind({workspaceController:{async *follow(){yield {type:'baseline',value:{items:workspaces,archivedSessionIds:archived}}}},
   sessionController:{async list(){return {items:[{sessionId:'s1',cwd:ws.path,projections:values(4)},{sessionId:'s2',cwd:ws.path,projections:values(8)},{sessionId:'outside',cwd:'/other',projections:values(20)}]}}}})
 const wk={key:'example:DSH文档变更',name:'工作统计.v1.livepage.html',workspaceId:'w1'}
 assert.equal(await reg.prepare({...wk,workspaceId:'unknown'}),null)
 const offer=await reg.prepare(wk),st=await reg.start({key:wk.key,name:wk.name,title:'工作统计',backgroundTicket:offer.ticket})
 const sr=reg.records.get(st.id);let data=(await get(st.url)).data
 assert.equal(data.days[day].added,4);assert.equal(data.count,1);assert.equal(Object.keys(data.days).length,30)
 assert(!JSON.stringify(data).includes('not a metric'));assert(!JSON.stringify(await get(st.url)).includes('/test/one'))
 archived=[];await reg.refreshBackground(sr);assert.equal((await get(st.url)).data.days[day].added,12)
 workspaces=[];await reg.refreshBackground(sr);assert.equal((await get(st.url)).status,'revoked')
 unbind();reg.stop(st.id)
 // Invalidation also covers an outstanding prepare, so revocation cannot be undone by a late callback.
 let release
 const slow=new ShareRegistry({interfaces:ip,sources:{async prepare(){await new Promise(r=>{release=r});return {kind:'metrics',config:{kind:'metrics',fields:[]},html:'<!doctype html><h1>ok</h1>',read:async()=>({})}}}})
 const pendingRead=slow.prepare(req);await sleep(0);slow.revoke({key,name});release();assert.equal(await pendingRead,null);slow.dispose()
 const slowStart=new ShareRegistry({interfaces:ip,sources:{async prepare(){let reads=0;return {kind:'metrics',config:{kind:'metrics',fields:[]},html:'<!doctype html><h1>ok</h1>',read:async()=>++reads===1?{}:new Promise(()=>{})}}}})
 const g=await slowStart.prepare(req),opening=slowStart.start({key,name,title:'取消时仅有后台读取',backgroundTicket:g.ticket})
 await sleep(0);slowStart.revoke({key,name})
 await assert.rejects(opening);assert.equal(slowStart.records.size,0);slowStart.dispose()
 assert.equal(reg.list().length,0)
 console.log('OK: scoped metrics/json/archives, original HTML in sandboxed frame, single-use handle, independent consent, revocation and cleanup')
}finally{reg.dispose();fs.rmSync(dir,{recursive:true,force:true})}
