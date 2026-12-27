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
 const t1=await reg.prepare(req),t2=await reg.prepare(req)
 assert(t1?.ticket&&t2?.ticket&&t1.ticket!==t2.ticket)
 assert.equal(reg.records.size,0,'opening/cancelling a preview does not start any resource')
 const both=await Promise.allSettled([start(t1.ticket),start(t2.ticket)])
 assert.equal(both.filter(x=>x.status==='fulfilled').length,1)
 const share=both.find(x=>x.status==='fulfilled').value, record=reg.records.get(share.id),initial=await get(share.url)
 assert.equal(share.mode,'background');assert.deepEqual(initial.data,{month:1,net:12300,target:12500})
 const unchanged=await fetch(share.url+'/state',{headers:{'if-none-match':'"'+initial.revision+'"'}})
 assert.equal(unchanged.status,304);assert.equal(await unchanged.text(),'')
 assert.throws(()=>reg.update({id:share.id,key,name,view:{}}))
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
 const slow=new ShareRegistry({interfaces:ip,sources:{async prepare(){await new Promise(r=>{release=r});return {kind:'metrics',config:{kind:'metrics',fields:[]},read:async()=>({})}}}})
 const pendingRead=slow.prepare(req);await sleep(0);slow.revoke({key,name});release();assert.equal(await pendingRead,null);slow.dispose()
 const slowStart=new ShareRegistry({interfaces:ip,sources:{async prepare(){let reads=0;return {kind:'metrics',config:{kind:'metrics',fields:[]},read:async()=>++reads===1?{}:new Promise(()=>{})}}}})
 const g=await slowStart.prepare(req),opening=slowStart.start({key,name,title:'取消时仅有后台读取',backgroundTicket:g.ticket})
 await sleep(0);slowStart.revoke({key,name})
 await assert.rejects(opening);assert.equal(slowStart.records.size,0);slowStart.dispose()
 assert.equal(reg.list().length,0)
 console.log('OK: scoped metrics/archives, independent consent, stale/expired/concurrent grants, bounded sources, pause/recovery, pinned versions and cleanup')
}finally{reg.dispose();fs.rmSync(dir,{recursive:true,force:true})}
