// Exercise the actual packaged renderer and Host routes with independent test-only Chrome processes.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {setTimeout:sleep}=require('node:timers/promises')
const {chromium}=require('../../helpers/playwright-loader.cjs').loadPlaywright()
async function until(f,label,ms=16000){const end=Date.now()+ms;while(Date.now()<end){if(await f().catch(()=>false))return;await sleep(150)}throw Error('Timeout: '+label)}
const absent=pid=>{try{process.kill(pid,0);return false}catch(e){return e.code==='ESRCH'}}
async function bounded(p,label,ms=12000){let timer;try{return await Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Timeout: '+label)),ms)})])}finally{clearTimeout(timer)}}
const says=(p,sel,txt)=>until(async()=>await p.locator(sel).textContent({timeout:450})===txt,sel+' = '+txt)
module.exports=async({root,pages,work,url,version,server})=>{
 const result={version,plugin:require('../../../package.json').version,checks:{},errors:[]}
 const done=(key,v)=>{result.checks[key]=v;console.log('PASS',key,JSON.stringify(v))}
 const src=path.join(pages,'经营看板.data.json')
 const write=(month,net,target=4400000,priv='DO_NOT_PUBLISH')=>{fs.writeFileSync(src+'.new',JSON.stringify({month,net,target,private:priv}));fs.renameSync(src+'.new',src)}
 let author,visitors
 const browser=()=>chromium.launchServer({channel:'chrome',headless:true,timeout:20000})
 const connect=b=>chromium.connect(b.wsEndpoint(),{timeout:15000})
 const protect='local-only-test'
 async function visit(ctx,addr,pw){
   const p=await bounded(ctx.newPage(),'fresh fixture page');p.setDefaultTimeout(9000)
   p.on('pageerror',e=>result.errors.push(e.message.replace(/https?:\/\/\S+/g,'[host]').slice(0,120)))
   const r=await p.goto(addr,{waitUntil:'domcontentloaded',timeout:12000})
   if(pw&&r.status()===401){await p.locator('#password').fill(pw);await p.getByRole('button',{name:'查看活页'}).click()}
   return p
 }
 try{
  author=await browser();const a=await connect(author)
  const owner=await a.newPage({locale:'zh-CN',viewport:{width:1440,height:900}});owner.setDefaultTimeout(11000)
  owner.on('dialog',d=>d.accept())
  await owner.goto(url)
  const welcome=owner.getByText('继续',{exact:true}).last()
  await welcome.waitFor({timeout:3800}).catch(()=>{});if(await welcome.isVisible())await welcome.click()
  await owner.getByText('活页',{exact:true}).first().click()
  const start=async(title,isJSON)=>{
    await owner.locator('.card-title').filter({hasText:title}).first().click()
    if(isJSON){
      await owner.locator('#share').click();await owner.locator('#share-start').waitFor();assert.equal(await owner.locator('#share-scope').count(),0)
      await owner.getByRole('button',{name:'关闭',exact:true}).click()
      await owner.locator('#connect').click();await says(owner.frameLocator('#page'),'#net','406.59')
    }else await says(owner.frameLocator('#page'),'#val-added','0')
    await owner.locator('#share').click()
    await owner.locator('#share-start').waitFor()
    const scope=await owner.locator('#share-scope').textContent({timeout:4000}).catch(()=>null)
    if(!scope)throw Error('No background offer for '+title)
    assert(scope.includes('直到停止分享或退出 DSH'))
    assert.match(await owner.locator('#share-disclosure').textContent(),/隐藏内容和内嵌数据/)
    if(title==='全量月报')assert.match(scope,/全量月报.data.json.*全部数据.*未展示.*新增字段/)
    else assert(isJSON?scope.includes('净销售额（net）')&&!scope.includes('DO_NOT_PUBLISH'):scope.includes('未归档会话'))
    if(!isJSON)await owner.locator('#share-password').fill(protect)
    await owner.locator('#share-start').click()
    await owner.locator('#share-url').waitFor()
    const link=await owner.locator('#share-url').inputValue();assert.equal(new URL(link).hostname,'127.0.0.1')
    assert((await owner.locator('#share-current').textContent()).includes('后台自动同步'))
    await owner.getByRole('button',{name:'关闭',exact:true}).click();await owner.locator('#back').click()
    return link
  }
  await owner.locator('.card-title').filter({hasText:'静态便签'}).first().click()
  await owner.locator('#share').click();await owner.locator('#share-start').waitFor();assert.equal(await owner.locator('#share-scope').count(),0)
  await owner.getByRole('button',{name:'关闭',exact:true}).click()
  assert.equal(await owner.locator('#share span').textContent(),'分享')
  await owner.locator('#share').click();await owner.locator('#share-start').click();await owner.locator('#share-url').waitFor()
  const fixed=await owner.locator('#share-url').inputValue(),snap=await(await fetch(fixed)).text()
  const fixedFrame=snap.match(/src="(\/[a-f0-9]{64}\/frame\/[a-f0-9]{48})"/)?.[1]
  assert(fixedFrame)
  const fixedHtml=await(await fetch(new URL(fixedFrame,fixed))).text()
  assert(fixedHtml.includes('公开便签')&&fixedHtml.includes('UNPUBLISHED_TEST_NOTE'))
  assert.equal((await fetch(fixed+'/state')).status,404)
  await owner.locator('#share-stop').click();await owner.locator('#share-start').waitFor()
  await owner.getByRole('button',{name:'关闭',exact:true}).click();await owner.locator('#back').click()
  done('staticAndCancel',{cancelCreatesNoShare:true,sandboxedFrame:true,noStateEndpoint:true})
  const statsUrl=await start('工作统计',false),boardUrl=await start('经营看板',true)
  const plainUrl=await start('全量月报',true)
  done('ownerConsent',{jsonFields:3,untrustedHasNoBackground:true,statsPassword:true})
  visitors=await browser();const v=await connect(visitors);result.chrome=v.version()
  const c1=await v.newContext({locale:'zh-CN'}),c2=await v.newContext({locale:'zh-CN'})
  const board=await visit(c1,boardUrl),stats=await visit(c1,statsUrl,protect),stats2=await visit(c2,statsUrl,protect)
  const boardFrame=board.frameLocator('#lp-frame'),statsFrame=stats.frameLocator('#lp-frame'),stats2Frame=stats2.frameLocator('#lp-frame')
  assert.equal((await fetch(statsUrl+'/state')).status,401)
  await says(boardFrame,'#net','406.59');await says(statsFrame,'#val-added','0')
  await statsFrame.locator('[data-range="3"]').click();await stats2Frame.locator('[data-range="1"]').click()
  let navs=0;for(const p of [board,stats,stats2])p.on('framenavigated',f=>{if(f===p.mainFrame())navs++})
  const authorPid=author.process().pid;await author.close();assert(absent(authorPid));assert(!absent(server.pid))
  write(12,4500300);fs.writeFileSync(path.join(work,'run-probe'),'test',{flag:'wx'})
  await says(boardFrame,'#net','450.03');await says(boardFrame,'#rate','102.3%')
  await says(statsFrame,'#val-added','4');await says(stats2Frame,'#val-files','1')
  assert.equal(fs.readFileSync(path.join(work,'proof.md'),'utf8'),'one\ntwo\nthree\nfour')
  assert.equal(await statsFrame.locator('#range-seg .on').getAttribute('data-range'),'3')
  assert.equal(await stats2Frame.locator('#range-seg .on').getAttribute('data-range'),'1')
  assert.equal(navs,0)
  done('afterOwnerExit',{sales:'406.59 → 450.03',rate:'102.3%',realWriteAdded:4,guestRanges:[3,1],guestNavigations:navs})
  const raw=await (await fetch(boardUrl+'/state')).json()
  assert.deepEqual(Object.keys(raw.data).sort(),['month','net','target'])
  const paths=await stats.evaluate(()=>performance.getEntriesByType('resource').map(r=>new URL(r.name).origin))
  assert(!paths.includes(new URL(url).origin));assert(!(await board.content()).includes('DO_NOT_PUBLISH'))
  const oldRev=raw.revision
  write(12,4500300,4400000,'UNPUBLISHED_CHANGED_ONLY');await sleep(3100)
  assert.equal((await (await fetch(boardUrl+'/state')).json()).revision,oldRev)
  done('scope',{noPrivateFields:true,hiddenOnlyChangeKeepsRevision:true,guestHasNoOwnerRequests:true})
  fs.writeFileSync(path.join(work,'run-other'),'test',{flag:'wx'})
  const otherFile=path.join(work,'second-test-workspace','proof.md')
  await until(async()=>fs.existsSync(otherFile),'other workspace tool write')
  assert.equal(fs.readFileSync(otherFile,'utf8'),'one\ntwo\nthree\nfour')
  await sleep(3600);await says(statsFrame,'#val-added','4')
  fs.writeFileSync(path.join(work,'run-archive'),'test',{flag:'wx'})
  await says(statsFrame,'#val-added','0')
  assert.equal(await statsFrame.locator('#range-seg .on').getAttribute('data-range'),'3')
  done('workspaceIsolation',{secondWorkspaceRealWriteLines:4,selectedViewStayedAt:4,afterArchivingSelectedSession:0})
  const visitorPid=visitors.process().pid;await visitors.close();assert(absent(visitorPid)&&absent(authorPid))
  const changedAt=Date.now()
  fs.writeFileSync(path.join(pages,'全量月报.data.json'),JSON.stringify({month:1,net:4800000,target:5000000,extra:'PUBLIC_EXTRA',added:42}))
  write(1,4800000,5000000);await sleep(3900)
  const beforeRequest=Date.now(),state=await(await fetch(boardUrl+'/state',{signal:AbortSignal.timeout(4000)})).json()
  assert(state.updatedAt>=changedAt&&state.updatedAt<beforeRequest&&state.data.net===4800000&&state.revision>oldRev)
  const plain=await(await fetch(plainUrl+'/state')).json()
  assert(plain.updatedAt>=changedAt&&plain.updatedAt<beforeRequest&&plain.data.added===42&&plain.data.extra==='PUBLIC_EXTRA')
  done('fullJSON',{includesDisclosedNewFields:true,hostUpdatedBeforeNextRequest:true})
  console.log('Verified Host revision before launching fresh visitor')
  let c3
  for(let attempt=0;attempt<2&&!c3;attempt++){
    visitors=await browser()
    try{const fresh=await connect(visitors);c3=await bounded(fresh.newContext(),'fresh test browser context')}
    catch(e){await bounded(visitors.kill(),'disposable browser cleanup',5000).catch(()=>{});if(attempt===1)throw e}
  }
  const b2=await visit(c3,boardUrl);const b2Frame=b2.frameLocator('#lp-frame');await says(b2Frame,'#net','480.00')
  done('withoutBrowsers',{hostUpdatedBeforeNextRequest:true,freshVisitorNet:'480.00',sameLink:true})
  fs.writeFileSync(src,'{');await until(async()=>(await(await fetch(boardUrl+'/state')).json()).status==='paused','invalid input hides data')
  assert.equal((await(await fetch(boardUrl+'/state')).json()).data,null)
  write(2,5000000);await says(b2Frame,'#net','500.00')
  done('recoverSource',{malformedDataHidden:true,sameScopeRecovered:true})
  await b2.close()
  const admin=await visit(c3,url)
  const ok=admin.getByText('继续',{exact:true}).last();await ok.waitFor({timeout:3500}).catch(()=>{});if(await ok.isVisible())await ok.click()
  await admin.getByText('活页',{exact:true}).first().click();await admin.locator('#share-manage').click()
  const indexed=admin.locator('.share-entry').filter({hasText:'经营看板'});await indexed.getByRole('button',{name:'停止分享'}).click()
  await until(async()=>{try{await fetch(boardUrl+'/state',{signal:AbortSignal.timeout(500)});return false}catch{return true}},'stop revokes link')
  server.kill('SIGINT')
  await until(async()=>absent(server.pid),'DSH exited')
  await until(async()=>{try{await fetch(statsUrl,{signal:AbortSignal.timeout(500)});return false}catch{return true}},'other link stopped with host')
  assert.deepEqual(result.errors,[]);done('cleanup',{ownerStopRevoked:true,hostExitRevokedOther:true})
  fs.writeFileSync(path.join(root,'production-result.json'),JSON.stringify(result,null,2)+'\n')
 }finally{await visitors?.close().catch(()=>{});await author?.close().catch(()=>{})}
}
