// Acceptance driver for the isolated DSH instance created by run.cjs.
// The two headless Chrome processes and the DSH child belong to this test only.
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const { setTimeout: delay } = require('node:timers/promises')
const { chromium } = require('../../helpers/playwright-loader.cjs').loadPlaywright()

async function until(check, label, limit = 20000) {
  const end = Date.now() + limit
  let error
  while (Date.now() < end) {
    try { const v = await check(); if (v) return v } catch (e) { error = e }
    await delay(120)
  }
  throw Error('Timeout: ' + label + (error ? ' (' + String(error.message).split('\n')[0] + ')' : ''))
}
const gone = pid => { try { process.kill(pid, 0); return false } catch(e) { if(e.code !== 'ESRCH')throw e; return true } }
const frame = page => page.frameLocator('iframe').first()
const textIs = async (f, sel, value, label) => until(async () => (await f.locator(sel).textContent({timeout:700})) === value, label)
const redacted = s => String(s).replaceAll(/https?:\/\/[^\s"<>]+/g, '[local URL]').slice(0,280)

module.exports = async function run({root, pages, work, url, version, server, control=false}) {
  assert.equal(new URL(url).hostname, '127.0.0.1')
  const evidence = {mode:control?'stock-loopback':'background-probe',host:version, plugin:require('../../../package.json').version, phases:{}, guestErrors:[]}
  const phase = (key,value) => {evidence.phases[key] = value; console.log('PASS',key,JSON.stringify(value))}
  const at = Date.now()
  const ownerProcess = await chromium.launchServer({channel:'chrome',headless:true})
  let guestProcess, owner
  try {
    owner = await chromium.connect(ownerProcess.wsEndpoint())
    const ownerPage = await owner.newPage({viewport:{width:1440,height:900},locale:'zh-CN'})
    ownerPage.setDefaultTimeout(12000)
    ownerPage.on('dialog', d => d.accept())
    await ownerPage.goto(url)
    const welcome = ownerPage.getByText('继续',{exact:true}).last()
    await welcome.waitFor({timeout:4000}).catch(()=>{})
    if(await welcome.isVisible()) await welcome.click()
    await ownerPage.getByText('活页',{exact:true}).first().click()
    const share = async (title, auth, stay=false) => {
      await ownerPage.locator('.card-title').filter({hasText:title}).first().click()
      if(auth) {
        await ownerPage.locator('#connect').click()
        await textIs(ownerPage.frameLocator('#page'),'#net','406.59','author JSON')
      } else await textIs(ownerPage.frameLocator('#page'),'#val-added','0','author baseline statistics')
      await ownerPage.locator('#share').click()
      await ownerPage.locator('#share-start').click()
      try { await ownerPage.locator('#share-url').waitFor({timeout:14000}) }
      catch(e) { const err = await ownerPage.locator('#share-password-error').textContent({timeout:300}).catch(()=>null); throw Error('sharing '+title+' failed: '+(err || e.message)) }
      const shareUrl = await ownerPage.locator('#share-url').inputValue()
      assert.equal(new URL(shareUrl).hostname,'127.0.0.1')
      assert.notEqual(new URL(shareUrl).port,new URL(url).port)
      await ownerPage.getByRole('button',{name:'关闭',exact:true}).click()
      if(!stay) await ownerPage.locator('#back').click()
      return shareUrl
    }
    const statsUrl = await share('工作统计',false)
    const boardUrl = await share('经营看板',true,true)
    guestProcess = await chromium.launchServer({channel:'chrome',headless:true})
    const guest = await chromium.connect(guestProcess.wsEndpoint())
    evidence.browser = guest.version()
    const ctx = await guest.newContext({viewport:{width:1280,height:850},locale:'zh-CN'})
    const newGuestPage = async c => {
      const p=await c.newPage()
      p.setDefaultTimeout(7500)
      p.on('pageerror',e=>evidence.guestErrors.push(redacted(e.message)))
      return p
    }
    const board=await newGuestPage(ctx), stats=await newGuestPage(ctx)
    const hostRequests=[]
    for(const p of [board,stats])p.on('request',r=>{if(new URL(r.url()).origin===new URL(url).origin)hostRequests.push(r.method())})
    await Promise.all([board.goto(boardUrl),stats.goto(statsUrl)])
    if(control){
      // Positive control: verify the same shipping client and guest link really update with the author OPEN.
      const dataPath=path.join(pages,'经营看板.data.json')
      const change=(net,month)=>{fs.writeFileSync(dataPath+'.tmp',JSON.stringify({month,net,target:4400000,private:'DO_NOT_PUBLISH'}));fs.renameSync(dataPath+'.tmp',dataPath)}
      await board.getByText('406.59',{exact:true}).first().waitFor()
      change(4170000,11)
      await board.getByText('417.00',{exact:true}).first().waitFor({timeout:17000})
      phase('stockOwnerOpen',{sameLink:true,ownerRemainsOnDashboard:true,netBefore:'406.59',netAfter:'417.00'})
      const read = async u=>{const r=await fetch(u,{signal:AbortSignal.timeout(2000)});assert.equal(r.status,200);return [r.headers.get('x-view-revision'),await r.text()]}
      const snapshots=await Promise.all([read(boardUrl),read(statsUrl)])
      const ownerPid=ownerProcess.process().pid
      await ownerProcess.close();await until(()=>gone(ownerPid),'control owner exits')
      assert(!gone(server.pid))
      change(4500300,12)
      fs.writeFileSync(path.join(work,'run-probe'),'local fixture',{flag:'wx'})
      await until(()=>fs.existsSync(path.join(work,'proof.md')),'stock fixture write')
      assert.equal(fs.readFileSync(path.join(work,'proof.md'),'utf8'),'one\ntwo\nthree\nfour')
      // Exceeds three normal 3-second visitor revision checks and >3 owner JSON polling intervals.
      await delay(9600)
      for(const [i,u] of [boardUrl,statsUrl].entries()) {const now=await read(u);assert.deepEqual(now,snapshots[i],'unchanged stock view and revision')}
      assert(await board.getByText('417.00',{exact:true}).first().isVisible())
      assert.equal(await board.getByText('450.03',{exact:true}).count(),0)
      phase('stockOwnerClosed',{ownerProcessExited:gone(ownerPid),hostAlive:true,observationMs:9600,newSourceNet:'450.03',displayedNet:'417.00',realToolWroteLines:4,bothDocumentsAndRevisionsUnchanged:true,boardRevision:snapshots[0][0],statsRevision:snapshots[1][0]})
      server.kill('SIGINT');await until(()=>gone(server.pid),'control DSH exits',10000)
      evidence.durationMs=Date.now()-at
      fs.writeFileSync(path.join(root,'evidence.json'),JSON.stringify(evidence,null,2)+'\n')
      console.log('RESULT',JSON.stringify(evidence))
      return
    }
    const b=frame(board), s=frame(stats)
    await textIs(b,'#net','406.59','November baseline')
    await textIs(s,'#val-added','0','baseline lines')
    const baseline={title:await b.locator('#title').textContent(),net:await b.locator('#net').textContent(),rate:await b.locator('#rate').textContent(),
      barWidth:await b.locator('#bar').evaluate(el=>el.style.width),added:await s.locator('#val-added').textContent()}
    await s.locator('[data-range="3"]').click()
    assert.equal(await s.locator('#range-seg button.on').getAttribute('data-range'),'3')
    await board.screenshot({path:path.join(root,'board-before.png')})
    phase('beforeClose',baseline)
    const ownerPid=ownerProcess.process().pid
    assert.notEqual(ownerPid,guestProcess.process().pid)
    await ownerProcess.close()
    await until(()=>gone(ownerPid),'owner browser exited')
    const closeAt=Date.now()
    assert.equal(server.exitCode,null)
    phase('ownerClosed',{ownerProcessExited:gone(ownerPid),separateVisitor:true,hostAlive:!gone(server.pid)})
    // The only two inputs after this point are a fixture JSON file replacement
    // and a marker consumed by the isolated DSH write-tool driver, never by a guest.
    const dataPath=path.join(pages,'经营看板.data.json')
    const next={month:12,net:4500300,target:4400000,private:'DO_NOT_PUBLISH_LATE'}
    fs.writeFileSync(dataPath+'.tmp',JSON.stringify(next));fs.renameSync(dataPath+'.tmp',dataPath)
    const boardTime=Date.now()
    const statsTime=Date.now()
    fs.writeFileSync(path.join(work,'run-probe'),'local test only',{flag:'wx'})
    await textIs(b,'#net','450.03','guest JSON after complete owner shutdown')
    const boardDelay=Date.now()-boardTime
    assert.equal(await b.locator('#title').textContent(),'12 月经营看板')
    assert.equal(await b.locator('#rate').textContent(),(100*next.net/next.target).toFixed(1)+'%')
    const width=await b.locator('#bar').evaluate(el=>el.style.width)
    assert.notEqual(width,baseline.barWidth)
    assert.equal(board.url(),boardUrl)
    await board.screenshot({path:path.join(root,'board-after.png')})
    phase('jsonAutomatic',{net:'450.03',rate:await b.locator('#rate').textContent(),barWidth:width,linkUnchanged:true,observedMs:boardDelay})
    await until(()=>fs.existsSync(path.join(work,'proof.md')),'DSH write tool created proof file')
    assert.equal(fs.readFileSync(path.join(work,'proof.md'),'utf8'),'one\ntwo\nthree\nfour')
    await textIs(s,'#val-added','4','guest projected lines after real tool')
    const statsDelay=Date.now()-statsTime
    assert.equal(await s.locator('#val-files').textContent(),'1')
    assert.equal(await s.locator('#val-docAdded').textContent(),'4')
    assert.equal(await s.locator('#val-sessions').textContent(),'1')
    assert.equal(stats.url(),statsUrl)
    const rangeAfterUpdate=await s.locator('#range-seg button.on').getAttribute('data-range')
    await stats.screenshot({path:path.join(root,'stats-after.png')})
    phase('sessionAutomatic',{added:4,docAdded:4,files:1,sessions:1,writeVerified:true,linkUnchanged:true,observedMs:statsDelay,rangeBeforeUpdate:'3',rangeAfterUpdate})
    const trace=()=>fs.readFileSync(path.join(root,'trace'),'utf8').trim().split('\n').filter(Boolean).map(JSON.parse)
    // Some DSH CLI versions run the Host in a child; test the emitting PID separately.
    const actual=trace().filter(x=>x.at>=closeAt && x.event?.value)
    const boardHit=actual.find(x=>x.event.key==='file:经营看板'&&x.event.value.net===4500300)
    const statsHit=actual.find(x=>x.event.key==='example:DSH文档变更'&&Object.values(x.event.value.days).some(d=>d.added===4))
    assert(boardHit && statsHit)
    assert.equal(boardHit.pid,statsHit.pid)
    assert(!gone(boardHit.pid))
    assert.notEqual(boardHit.pid,guestProcess.process().pid)
    phase('hostRead',{sameHostProcess:true,readsAfterExit:true,boardRevision:boardHit.event.rev,statisticsRevision:statsHit.event.rev})
    // Two independent guests can operate their own statistic view.
    const otherCtx=await guest.newContext({locale:'zh-CN'}),other=await newGuestPage(otherCtx)
    await other.goto(statsUrl)
    const second=frame(other)
    await textIs(second,'#val-added','4','fresh visitor after owner exit')
    await s.locator('[data-range="1"]').click()
    await second.locator('[data-range="7"]').click()
    assert.equal(await s.locator('#range-seg button.on').getAttribute('data-range'),'1')
    assert.equal(await second.locator('#range-seg button.on').getAttribute('data-range'),'7')
    phase('independentGuests',{firstRangeDays:1,secondRangeDays:7,freshVisitorGetsCurrentData:true})
    assert.equal(await ctx.cookies(url).then(x=>x.length),0)
    for(const [p,f] of [[board,b],[stats,s]]) {
      const body=await p.content()
      for(const marker of ['DO_NOT_PUBLISH','LP_TEST_PRIVATE_NOTE','proof.md','one\\ntwo\\nthree'])assert(!body.includes(marker))
      const api=await f.locator('html').evaluate(()=>Object.keys(window.LivePage).sort())
      assert.deepEqual(api,['subscribe'])
    }
    assert.equal(hostRequests.length,0)
    phase('publishedScope',{privateFixtureMarkersAbsent:true,guestSDK:['subscribe'],guestRequestsToDSH:0})
    // Demonstrate background production even with NO author or visitor browser left in the test.
    const guestPid=guestProcess.process().pid
    await guestProcess.close();await until(()=>gone(guestPid),'all initial visitor browsers exited')
    const noBrowserAt=Date.now()
    const cold={month:1,net:4800000,target:5000000,private:'DO_NOT_PUBLISH_COLD'}
    fs.writeFileSync(dataPath+'.tmp',JSON.stringify(cold));fs.renameSync(dataPath+'.tmp',dataPath)
    const recorded=await until(()=>trace().find(x=>x.at>=noBrowserAt&&x.pid===boardHit.pid&&x.event?.value?.net===cold.net),'host read with zero browsers')
    assert(gone(ownerPid)&&gone(guestPid))
    guestProcess=await chromium.launchServer({channel:'chrome',headless:true})
    const newBrowser=await chromium.connect(guestProcess.wsEndpoint())
    const fresh=await newGuestPage(await newBrowser.newContext({locale:'zh-CN'}))
    await fresh.goto(boardUrl);await textIs(frame(fresh),'#net','480.00','cold visitor sees last produced revision')
    assert.equal(await frame(fresh).locator('#rate').textContent(),'96.0%')
    assert(!(await fresh.content()).includes('DO_NOT_PUBLISH_COLD'))
    phase('noBrowsers',{bothOriginalBrowsersExited:true,hostProducedRevisionBeforeFreshVisitor:recorded.event.rev,coldVisitorNet:'480.00',sameLink:fresh.url()===boardUrl})
    assert.deepEqual(evidence.guestErrors,[])
    server.kill('SIGINT')
    const unavailable = async u => {
      try{ const r=await fetch(u,{method:'HEAD',signal:AbortSignal.timeout(800)}); return r.status===404 || r.status===410 }
      catch{return true}
    }
    await until(async()=>await unavailable(boardUrl)&&await unavailable(statsUrl),'both share services stop',10000)
    await until(()=>gone(server.pid),'test DSH exits',10000)
    const closed=trace().filter(x=>x.event?.closed).map(x=>x.event.closed)
    assert(closed.includes('file:经营看板') && closed.includes('example:DSH文档变更'))
    phase('shutdown',{bothLinksUnavailable:true,isolatedDSHExited:true,bothDisposersObserved:true})
    evidence.durationMs=Date.now()-at
    fs.writeFileSync(path.join(root,'evidence.json'),JSON.stringify(evidence,null,2)+'\n')
    console.log('RESULT',JSON.stringify(evidence))
  }catch(e){
    const ts=fs.existsSync(path.join(root,'trace'))?fs.readFileSync(path.join(root,'trace'),'utf8').trim().split('\n').slice(-6).map(x=>redacted(x)):[]
    console.log('Recent test trace:',JSON.stringify(ts))
    throw e
  }finally{if(guestProcess)await guestProcess.close().catch(()=>{});await ownerProcess.close().catch(()=>{})}
}
