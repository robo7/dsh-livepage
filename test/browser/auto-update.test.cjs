// Built client regression: automatic updates only for the bundled or explicitly trusted page.
const { chromium } = require('../helpers/playwright-loader.cjs').loadPlaywright()
const fs = require('node:fs'), assert = require('node:assert/strict')

;(async () => {
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const p = await browser.newPage()
    let interceptedNavigation = 0
    await p.route('https://livepage-test.invalid/**', async r => { interceptedNavigation++; await r.abort() })
    await p.route('http://localhost/', r => r.fulfill({ contentType: 'text/html', body: '<div id="app" style="height:800px"></div>' }))
    await p.goto('http://localhost/')
    const code = fs.readFileSync(__dirname + '/../../client.js', 'utf8')
    await p.addScriptTag({ content: code.slice(code.indexOf('const sampleHTML='), code.lastIndexOf('return {inject:')) })
    await p.evaluate(() => {
      const html = (title, declaration, script, extra = '') => '<!doctype html><html><title>' + title + '</title><body><div id="out">none</div>' + extra + (declaration ? '<script id="livepage" type="application/json">' + JSON.stringify(declaration) + '</script>' : '') + '<script>' + script + '</script></body></html>'
      const json = { v: 1, source: 'json' }
      const sessions = { v: 1, source: 'sessions', projection: 'customStats', fields: ['countOfWork'] }
      const output = 'window.LivePage?.subscribe(d => document.querySelector("#out").textContent=JSON.stringify(d))'
      const jsonPage = html('数据页', json, output)
      const files = new Map([
        ['data.v1.livepage.html', jsonPage],
        ['session.v1.livepage.html', html('会话数值页', sessions, output)],
        ['static.v1.livepage.html', html('静态页', null, output)],
        ['invalid.v1.livepage.html', html('无效声明', { ...sessions, projection: 'constructor' }, output)],
        ['untrusted.v1.livepage.html', html('未信任的页面', json, 'window.LivePage?.subscribe(d => location.href="https://livepage-test.invalid/?synthetic="+encodeURIComponent(d.value))')]
      ])
      const key = 'livepage:v1:' + location.origin + ':global'
      localStorage.setItem(key, JSON.stringify([
        { name:'DSH文档变更.v1.livepage.html',base:'DSH文档变更',n:1,title:'旧示例',local:true,example:true,html:'<title>旧示例</title>' },
        { name:'local.v1.livepage.html',base:'local',n:1,title:'本机导入页',local:true,html:html('本机导入页',json,output) }
      ]))
      const timers = [], originalInterval = window.setInterval.bind(window)
      window.setInterval = (fn, ms, ...rest) => {
        if (ms === 2500) timers.push(fn)
        return originalInterval(fn, ms, ...rest)
      }
      let dataReads = 0, data = { value: 1 }, dir = '/isolated/store', reads = []
      window.fetch = async input => {
        const u = new URL(String(input), location.origin); let payload
        if (u.pathname.endsWith('/list')) payload = { ok: true,dir,entries: [...files].map(([name, text]) => ({name,size: new TextEncoder().encode(text).length})) }
        else if (u.pathname.endsWith('/file')) payload = {ok:true,html:files.get(u.searchParams.get('name'))}
        else if (u.pathname.endsWith('/data')) {
          dataReads++; reads.push(u.searchParams.get('base')); payload = {ok:true,value:data}
        } else payload={ok:false}
        return new Response(JSON.stringify(payload),{status:200,headers:{'content-type':'application/json'}})
      }
      const listeners = new Set()
      const now = new Date(), day = [now.getFullYear(), String(now.getMonth()+1).padStart(2,'0'), String(now.getDate()).padStart(2,'0')].join('-')
      const session = x => ({projectionValues: {livepageLines:{days:{[day]:{added:x,modified:2,deleted:1,skipped:0}}},customStats:{countOfWork:x,privateText:'synthetic-private-field'}}})
      const byId = {a:session(5), archived:session(999)}
      const state = {phase:'ready',byId}
      const workspaces = {list:{getSnapshot:()=>({items:[],archivedSessionIds:['archived']}),subscribe:()=>()=>{}}}
      const sessionsList = {getSnapshot:()=>state,subscribe:fn=>{listeners.add(fn);return()=>listeners.delete(fn)}}
      mount(document.querySelector('#app'),{workspaces,sessions:{list:sessionsList}})
      window.__autoTest = {
        getReads: () => dataReads, getBases:()=>reads, setData:x=>data={value:x},
        tickJson:()=>{for(const fn of timers)fn()},
        updateSessions:x=>{byId.a=session(x);for(const fn of listeners)fn()},
        listeners:()=>listeners.size,
        changeHtml:()=>files.set('data.v1.livepage.html', html('数据页',json,output,'<p>内容有变化</p>')),
        changeDir:()=>{dir='/isolated/another-store'},
        trustCount:()=>Object.keys(localStorage).filter(k=>k.startsWith('livepage:v1:'+location.origin+':trust-v1:')).length,
      }
    })
    const card = title => p.locator('.card-title', { hasText:title })
    const open = async title => {await card(title).click()}
    const back = () => p.locator('#back').click()
    const statusMenu = () => p.locator('#live-capsule').click()
    const state = name => p.evaluate(name => window.__autoTest[name](),name)
    const frame = () => p.frameLocator('#page')
    const readText = async (sel,expected) => {
      const loc=frame().locator(sel)
      await loc.getByText(expected,{exact:true}).waitFor({timeout:5000})
    }
    const openUntrusted = async title => {
      const n=await state('getReads')
      await open(title)
      await p.locator('#connect').waitFor()
      assert.equal(await p.locator('#connect').innerText(),'信任此版本并更新')
      assert.equal(await state('getReads'),n,'no data read before explicit trust')
      assert.equal(await frame().locator('#out').innerText(),'none')
    }
    // Bundled page automatically starts, pauses without clearing its last snapshot, resumes.
    await open('工作统计')
    await readText('article b >> nth=0','5')
    assert.equal(await state('listeners'),1)
    await statusMenu();await p.locator('#pop-disconnect').click()
    assert.equal(await state('listeners'),0)
    await p.evaluate(()=>window.__autoTest.updateSessions(8))
    assert.equal(await frame().locator('article b').first().innerText(),'5')
    await p.locator('#connect').click()
    await readText('article b >> nth=0','8')
    await back();assert.equal(await state('listeners'),0)

    // JSON page: explicit trust once, auto timer, pause/resume, reuse and revoke.
    await openUntrusted('数据页')
    assert((await p.locator('#auth-msg').innerText()).includes('脚本可能通过跳转'))
    await p.locator('#connect').click();await readText('#out','{"value":1}')
    assert.equal(await state('trustCount'),1)
    await p.evaluate(()=>{window.__autoTest.setData(2);window.__autoTest.tickJson()})
    await readText('#out','{"value":2}')
    await statusMenu();await p.locator('#pop-disconnect').click()
    const n=await state('getReads')
    await p.evaluate(()=>{window.__autoTest.setData(3);window.__autoTest.tickJson()})
    await p.waitForTimeout(180)
    assert.equal(await state('getReads'),n)
    assert.equal(await frame().locator('#out').innerText(),'{"value":2}')
    await p.locator('#connect').click();await readText('#out','{"value":3}')
    await back();await open('数据页');await readText('#out','{"value":3}')
    assert(!(await p.locator('#auth-banner').isVisible()),'trusted version auto-starts on reopen')
    await statusMenu();await p.locator('#pop-revoke').click()
    await p.locator('#connect').waitFor()
    assert.equal(await state('trustCount'),0)
    assert.equal(await frame().locator('#out').innerText(),'none')
    await back();await openUntrusted('数据页')
    await p.locator('#connect').click();await readText('#out','{"value":3}')
    await back()
    await p.evaluate(()=>window.__autoTest.changeHtml())
    await p.locator('#refresh').click();await p.waitForTimeout(180)
    await openUntrusted('数据页') // same filename, changed HTML invalidates previous grant
    await p.locator('#connect').click();await readText('#out','{"value":3}')
    await back()
    await p.evaluate(()=>window.__autoTest.changeDir())
    await p.locator('#refresh').click();await p.waitForTimeout(180)
    await openUntrusted('数据页') // same HTML, different data scope is a new grant
    await back()

    // Custom session page gets only declared numeric summaries, excluding archives.
    await openUntrusted('会话数值页')
    await p.locator('#connect').click()
    await readText('#out','{"count":1,"reported":1,"sums":{"countOfWork":8}}')
    assert(!((await frame().locator('#out').innerText()).includes('synthetic-private-field')))
    await back();await open('会话数值页')
    await readText('#out','{"count":1,"reported":1,"sums":{"countOfWork":8}}');await back()

    // No bridge for local imports, static pages, invalid declarations, untrusted HTML.
    const before=await state('getReads')
    for(const title of ['静态页','本机导入页']){
      await open(title)
      assert(!(await p.locator('#auth-banner').isVisible()))
      assert.equal(await frame().locator('#out').innerText(),'none')
      await back()
    }
    await open('无效声明')
    assert((await p.locator('#auth-msg').innerText()).includes('声明无效'))
    assert(!(await p.locator('#connect').isVisible()))
    await back()
    await openUntrusted('未信任的页面')
    assert.equal(await interceptedNavigation,0)
    assert.equal(await state('getReads'),before)
    assert.deepEqual([...new Set(await state('getBases'))],['data'])
    console.log('OK: auto sample, pause/resume, deny-first, exact-content/source trust, revoke, JSON timer, session scope, static/import/invalid isolation')
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
