// Browser regression: sample identity, global scope storage and legacy localStorage migration.
const { loadPlaywright } = require('../helpers/playwright-loader.cjs')
const fs = require('node:fs'), assert = require('node:assert/strict')
const { chromium } = loadPlaywright()

;(async () => {
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const code = fs.readFileSync(__dirname + '/../../client.js', 'utf8')
    for (const mode of ['fresh', 'global-existing', 'legacy-migration', 'hidden', 'legacy-hidden', 'old-default', 'existing-example', 'docs-in-use', 'manual-docs', 'deleted-after-upgrade']) {
      const p = await browser.newPage({ viewport: { width: 1280, height: 860 } })
      try {
        await p.route('http://localhost/', r => r.fulfill({ contentType: 'text/html', body: '<div id="app" style="height:800px"></div>' }))
        await p.goto('http://localhost/')
        await p.evaluate(mode => {
          const key = 'livepage:v1:' + location.origin + ':'
          const base = 'DSH文档变更'
          if (mode === 'global-existing') {
            localStorage.setItem(key + 'global', JSON.stringify([{ name: base + '.v1.livepage.html', base, title: '工作统计', n: 1, local: true, example: true, html: '<title>DSH 文档变更</title>' }]))
            localStorage.setItem(key + 'prefs', JSON.stringify({ ['global/local/' + base]: { star: true, time: 1 } }))
            localStorage.setItem(key + 'categories:global', JSON.stringify({ groups: [{ id: 'custom', name: '我的分类', color: '#4878e8', words: '' }], links: { ['i:' + base]: { id: 'custom', manual: true, version: 1 } } }))
          } else if (mode === 'legacy-migration') {
            // Simulates state saved by v0.7.0-alpha.3 when workspace 'w' was selected.
            localStorage.setItem(key + 'workspace', JSON.stringify('w'))
            localStorage.setItem(key + 'w', JSON.stringify([{ name: base + '.v1.livepage.html', base, title: 'DSH 文档变更', n: 1, local: true, example: true, html: '<title>DSH 文档变更</title>' }]))
            localStorage.setItem(key + 'prefs', JSON.stringify({ ['w/local/' + base]: { star: true, time: 1 } }))
            localStorage.setItem(key + 'categories:w', JSON.stringify({ groups: [{ id: 'custom', name: '我的分类', color: '#4878e8', words: '' }], links: { ['i:' + base]: { id: 'custom', manual: true, version: 1 } } }))
          } else if (mode === 'hidden') {
            localStorage.setItem(key + 'global', '[]')
          } else if (mode === 'legacy-hidden') {
            localStorage.setItem(key + 'workspace', JSON.stringify('w'))
            localStorage.setItem(key + 'w', '[]')
          } else if (['old-default','existing-example','docs-in-use','manual-docs'].includes(mode)) {
            const groups=[{id:'docs',name:'文档统计',words:'文档变更、文档统计、行数',color:'#4878e8'}]
            const links={['i:'+base]:{id:'docs',manual:mode==='manual-docs',version:1}}
            if(mode==='existing-example')groups.push({id:'existing-examples',name:'示例活页',words:'',color:'#16a085'})
            if(mode==='docs-in-use')links['w:other']={id:'docs',manual:true,version:1}
            localStorage.setItem(key+'categories:global',JSON.stringify({groups,links}))
          } else if(mode==='deleted-after-upgrade'){
            localStorage.setItem(key+'categories:global',JSON.stringify({groups:[],links:{['i:'+base]:{id:'none',manual:false,version:1}},sampleCategoryId:'examples',sampleCategorySchema:1}))
          }
        }, mode)
        await p.addScriptTag({ content: code.slice(code.indexOf('const sampleHTML='), code.lastIndexOf('return {inject:')) })
        await p.evaluate(mode => {
          window.fetch = async (url) => {
            const u = new URL(String(url), location.origin)
            const other='<html><title>其他工作文档</title></html>'
            const payload = u.pathname === '/livepage-api/list'
              ? { ok: true, dir: '/Users/test/.dsh/livepages', entries: mode==='docs-in-use'?[{name:'other.v1.livepage.html',size:new TextEncoder().encode(other).length}]:[] }
              : u.pathname==='/livepage-api/file'&&mode==='docs-in-use'?{ok:true,html:other}:{ ok: false, message: 'not found' }
            return new Response(JSON.stringify(payload), { status: payload.ok ? 200 : 404, headers: { 'content-type': 'application/json' } })
          }
          const list = data => ({ list: { getSnapshot: () => data, subscribe: () => () => {} } })
          const now = new Date()
          const day = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-')
          const mk = (a, m, d, extra = {}) => ({ projectionValues: { livepageLines: { days: { [day]: { added: a, modified: m, deleted: d, skipped: 0, ...extra } } } } })
          mount(document.querySelector('#app'), {
            workspaces: list({ items: [{ workspaceId: 'w1', sessionIds: ['s1'] }, { workspaceId: 'w2', sessionIds: ['s2'] }], archivedSessionIds: ['s3'] }),
            sessions: { ...list({ phase: 'ready', byId: { s1: mk(12, 3, 2, { docAdded: 5, docModified: 2, files: 3, sessions: 1 }), s2: mk(5, 1, 1), s3: mk(999, 999, 999, { docAdded: 500, docModified: 500, files: 50, sessions: 1 }) } }), refreshProjections: async () => {} },
          })
        },mode)
        const cards = p.locator('.card')
        const sampleCard=cards.filter({has:p.locator('.card-title',{hasText:'工作统计'})})
        const guideCard=cards.filter({has:p.locator('.card-title',{hasText:'活页灵感中心'})})
        if (mode === 'hidden' || mode === 'legacy-hidden') {
          await p.locator('#manage').waitFor()
          await p.waitForTimeout(60)
          assert.equal(await cards.count(), 0, 'previously hidden samples remain hidden (' + mode + ')')
          await p.locator('#manage').click()
          await p.getByText('恢复示例', { exact: true }).click()
          await p.getByRole('button', { name: '关闭', exact: true }).click()
        }
        await sampleCard.waitFor()
        await guideCard.waitFor()
        if(mode==='docs-in-use')await p.locator('.card-title',{hasText:'其他工作文档'}).waitFor()
        assert.equal(await cards.count(),mode==='docs-in-use'?3:2)
        assert.equal(await sampleCard.locator('.card-title').innerText(), '工作统计')
        assert.equal(await guideCard.locator('.card-title').innerText(), '活页灵感中心')
        assert.equal(await p.locator('#ws').count(), 0)
        const cover = sampleCard.frameLocator('.cover iframe')
        await cover.locator('svg text', { hasText: '全部未归档会话的文件编辑统计' }).waitFor({ timeout: 4000 })
        const guideCoverFrame = guideCard.frameLocator('.cover iframe')
        await guideCoverFrame.locator('svg text', { hasText: '活页灵感中心' }).waitFor({ timeout: 4000 })
        const manualCustom=mode==='global-existing'||mode==='legacy-migration'
        const expected=manualCustom?'我的分类':mode==='manual-docs'?'文档统计':mode==='deleted-after-upgrade'?'未分类':'示例活页'
        const expectedGuide=mode==='deleted-after-upgrade'?'未分类':'示例活页'
        assert((await sampleCard.locator('.adjust').innerText()).includes(expected), 'expected category '+expected)
        assert((await guideCard.locator('.adjust').innerText()).includes(expectedGuide), 'expected guide category '+expectedGuide)
        if(manualCustom)assert.equal(await p.locator('.card.starred').count(),1,'favorite retained')
        if(expected==='示例活页')assert.equal(await sampleCard.locator('.source-tag').count(),0,'no duplicate category/source label')
        else assert.equal(await sampleCard.locator('.source-tag').innerText(),'示例活页','source label remains with other categories')
        if(expectedGuide==='示例活页')assert.equal(await guideCard.locator('.source-tag').count(),0,'no duplicate category/source label for guide')
        else assert.equal(await guideCard.locator('.source-tag').innerText(),'示例活页','guide source label remains when uncategorized')
        const category=p.locator('#categories button').filter({hasText:'示例活页'})
        assert.equal(await category.count(),mode==='deleted-after-upgrade'?0:1,'no duplicate or resurrected category')
        if(mode!=='deleted-after-upgrade'){
          await category.click()
          assert.equal(await cards.count(),expected==='示例活页'?2:1,'actual category filter includes guide and work stats')
          await p.locator('#categories button[data-cat=""]').click()
        }
        if(mode==='old-default'||mode==='existing-example')assert.equal(await p.locator('#categories button').filter({hasText:'文档统计'}).count(),0,'unused old default retired')
        if(mode==='docs-in-use'){
          await p.locator('#categories button').filter({hasText:'文档统计'}).click()
          assert.equal(await cards.count(),1)
          assert.equal(await p.locator('.card-title').innerText(),'其他工作文档')
          await p.locator('#categories button[data-cat=""]').click()
        }
        if(mode==='existing-example'){
          const migrated=await p.evaluate(()=>JSON.parse(localStorage.getItem('livepage:v1:'+location.origin+':categories:global')))
          assert.equal(migrated.sampleCategoryId,'existing-examples','existing category reused')
        }

        if (mode === 'legacy-migration') {
          // Un-starring writes global-scoped preference and overrides legacy star=true.
          await sampleCard.locator('.act-star').click()
          const stored = await p.evaluate(() => JSON.parse(localStorage.getItem('livepage:v1:' + location.origin + ':prefs')))
          assert(stored['global/local/DSH文档变更'] && stored['global/local/DSH文档变更'].star === false, 'global pref key written and overrides legacy')
          assert.equal(await p.locator('.card.starred').count(), 0)
        }

        if (mode === 'fresh') {
          await guideCard.locator('.card-title').click()
          assert.equal(await p.locator('#title').innerText(), '活页灵感中心')
          assert((await p.locator('#file-info-pop').textContent()).includes('六个可试玩模板'))
          const gallery=p.frameLocator('#page')
          await gallery.locator('.menu button').first().waitFor({timeout:4000})
          assert.equal(await gallery.locator('.menu button').count(),6)
          await gallery.getByText('经营月报',{exact:true}).click()
          assert.equal(await gallery.locator('.barsX button').count(),25)
          await gallery.getByText('交互式 PPT',{exact:true}).first().click()
          await gallery.getByText('月底推演',{exact:false}).first().click()
          await gallery.getByText('回到达标线',{exact:true}).click()
          assert((await gallery.locator('.deckstage svg').textContent()).includes('4,743'))
          await gallery.getByText('需求原型图',{exact:true}).first().click()
          await gallery.getByText('线框图',{exact:true}).click()
          await gallery.locator('.prow').first().click()
          await gallery.getByText('批准通过',{exact:true}).click()
          assert((await gallery.locator('.pbadge').first().innerText()).includes('已通过'))
          await gallery.getByText('系统架构地图',{exact:true}).first().click()
          await gallery.getByText('下一步',{exact:true}).click()
          await gallery.getByText('方案推演沙盘',{exact:true}).first().click()
          await gallery.getByText('将当前方案设为基线',{exact:true}).click()
          await gallery.getByText('代码仓库讲解',{exact:true}).first().click()
          await gallery.locator('#rfeat').selectOption('1')
          await gallery.getByText('代码走读',{exact:true}).click()
          assert((await gallery.locator('.rcode-card').innerText()).includes('validateReject'))
          await gallery.locator('.actions .main').click()
          assert((await gallery.locator('#cmd').inputValue()).includes('/livepage'))
          await gallery.locator('dialog .plain').click()
          await gallery.locator('#guide').click()
          const guideDetail=gallery.locator('#help')
          await gallery.locator('#help[data-ready="1"]').waitFor({ timeout: 4000 })
          assert.equal(await guideDetail.locator('h1').innerText(),'把做过的工作，变成能反复用的活页')
          assert.equal(await guideDetail.locator('aside button').count(),9)
          await guideDetail.locator('aside [data-nav="6"]').click()
          for(const phrase of ['生成分享链接','至少 4 个字符','停止分享','关闭浏览器','访客的筛选保持不变','详情页保持打开','HTTP','无法收回']) assert((await guideDetail.locator('article').innerText()).includes(phrase), 'guide includes '+phrase)
          await guideDetail.locator('aside [data-nav="7"]').click()
          assert.equal(await guideDetail.locator('summary',{hasText:'同事打不开局域网分享链接怎么排查？'}).count(),1)
          await gallery.locator('#guide').click()
          assert.equal(await gallery.locator('.hero h1').innerText(),'把 AI 的回答变成什么？')
          assert.equal(await gallery.locator('.hero p,.hero small').count(),0)
          await gallery.getByText('查看指令示例',{exact:true}).click()
          assert.equal(await guideDetail.locator('[data-copy]').count(),6)
          await guideDetail.locator('[data-copy]').first().click()
          await guideDetail.locator('[data-copy]', { hasText: /已复制|请手动复制/ }).first().waitFor({ timeout: 4000 })
          await gallery.locator('#guide').click()
          await gallery.locator('.ways button').first().click()
          const action=name=>guideDetail.locator('[data-act="'+name+'"]').click()
          await action('send')
          await guideDetail.locator('#file').selectOption('12')
          await action('run')
          await guideDetail.locator('button[value="cancel"]').click()
          await action('run')
          await guideDetail.locator('button[value="ok"]').click()
          await guideDetail.locator('.result',{hasText:'AI 分析'}).waitFor()
          await action('edit')
          await action('send')
          await guideDetail.locator('.tag',{hasText:'V2'}).waitFor()
          await action('switch')
          await guideDetail.locator('.tag',{hasText:'V1'}).waitFor()
          // Hide single sample and verify it stays hidden until restored in category manager.
          await p.locator('#more-btn').click()
          await p.locator('#menu-remove').click()
          await p.waitForTimeout(80)
          assert.equal(await guideCard.count(), 0, 'hiding guide removes only guide')
          assert.equal(await sampleCard.count(), 1, 'work stats stays visible')
          await p.locator('#manage').click()
          await p.getByText('恢复示例', { exact: true }).click()
          await p.getByRole('button', { name: '关闭', exact: true }).click()
          await guideCard.waitFor()
        }

        await sampleCard.locator('.card-title').click()
        assert.equal(await p.locator('#title').innerText(), '工作统计')
        assert((await p.locator('#detail-cat').innerText()).includes(expected))
        assert((await p.locator('#file-info-pop').textContent()).startsWith('示例活页'))
        const detail = p.frameLocator('#page')
        assert.equal(await detail.locator('h1').innerText(), '工作统计')
        assert.equal(await detail.locator('#scope-text').innerText(), '全部未归档会话')
        await detail.locator('article b').first().getByText('17', { exact: true }).waitFor()
        assert(!(await p.locator('#auth-banner').isVisible()), 'built-in data starts automatically without a trust prompt')
        assert((await p.locator('#pop-source').textContent()).includes('全部未归档会话'))
        assert.deepEqual(await detail.locator('article b').allTextContents(), ['17', '4', '3'], 'aggregates unarchived sessions across all projects and excludes archived s3')
        assert.deepEqual(await detail.locator('.mini-kpi b').allTextContents(), ['5', '2', '3', '2'], 'aggregates docAdded, docModified, files and daily sessions (including v1 fallback)')
        const headers = (await detail.locator('#table-cols th').allInnerTexts()).map(s => s.replace(/[▲▼↕\s]+/g, ''))
        assert.deepEqual(headers, ['日期', '新增', '改写', '删除', '文档新增', '文档改写', '文件数', '会话数'], 'all 8 required dimensions present in exact order')
        assert((await detail.locator('#info').innerText()).includes('2 / 2'))
        if (mode === 'fresh') {
          await detail.locator('#info-btn').click()
          assert(await detail.locator('#info-pop').isVisible(), 'metric definition popover opens on click')
          await detail.locator('#view-seg button', { hasText: '文档产出' }).click()
          await detail.locator('#chart-sum', { hasText: '文档增改 7 行' }).waitFor({ timeout: 3000 })
          await detail.locator('#view-seg button', { hasText: '文件与会话' }).click()
          await detail.locator('#chart-sum', { hasText: '文件 3 · 会话 2' }).waitFor({ timeout: 3000 })
        }
        console.log('OK', mode, 'sample identity, global storage, legacy migration and cross-project session aggregation')
      } finally { await p.close() }
    }
  } finally { await browser.close() }
})().catch(e => { console.error(e); process.exitCode = 1 })
