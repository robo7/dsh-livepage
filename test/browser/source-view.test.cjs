// Browser regression: viewing and copying HTML source across versions, samples, imports, large files, fallback copy, and viewer interactions.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const { loadPlaywright } = require('../helpers/playwright-loader.cjs')
const { chromium } = loadPlaywright()

;(async () => {
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 800 } })
    p.setDefaultTimeout(8000)
    await p.route('http://localhost/', r => r.fulfill({ contentType: 'text/html', body: '<div id="app" style="height:800px"></div>' }))
    await p.goto('http://localhost/')
    const code = fs.readFileSync(__dirname + '/../../client.js', 'utf8')
    await p.addScriptTag({ content: code.slice(code.indexOf('const sampleHTML='), code.lastIndexOf('return {inject:')) })

    const v1Html = [
      '<!doctype html>',
      '<html>',
      '<head><meta charset="utf-8"><title>源码演示</title></head>',
      '<body>',
      '<h1>版本一 &lt;安全测试&gt;</h1>',
      '<button id="bump">0</button>',
      '<script>bump.onclick=()=>bump.textContent=String(+bump.textContent+1)</script>',
      '</body>',
      '</html>',
    ].join('\n')

    const v2Html = [
      '<!doctype html>',
      '<html>',
      '<head><meta charset="utf-8"><title>源码演示V2</title></head>',
      '<body>',
      '<h1>版本二</h1>',
      '<button id="bump">0</button>',
      '<script>bump.onclick=()=>bump.textContent=String(+bump.textContent+1)</script>',
      '</body>',
      '</html>',
    ].join('\n')

    const bigHead = '<!doctype html><html><head><title>超大源码页</title></head><body><h1>大文件</h1><!--'
    const bigTail = '--></body></html>'
    const bigHtml = bigHead + 'A'.repeat(700 * 1024) + '\nTAIL_MARKER' + bigTail

    const importHtml = '<!doctype html><html><head><title>导入源码页</title></head><body><p>local-import-source</p></body></html>'

    await p.evaluate(({ v1Html, v2Html, bigHtml }) => {
      window.__copied = []
      window.__clipboardMode = 'ok'
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async text => {
            if (window.__clipboardMode === 'fail') throw Error('denied')
            window.__copied.push(text)
          },
        },
      })
      window.__execCopyCount = 0
      window.__execCopyResult = true
      document.execCommand = cmd => {
        if (cmd === 'copy') {
          window.__execCopyCount++
          if (window.__execCopyResult && document.activeElement?.tagName === 'TEXTAREA') {
            window.__copied.push(document.activeElement.value)
          }
          return window.__execCopyResult
        }
        return false
      }

      const store = new Map([
        ['源码演示.v1.livepage.html', v1Html],
        ['源码演示.v2.livepage.html', v2Html],
        ['超大源码页.v1.livepage.html', bigHtml],
      ])
      const enc = new TextEncoder()
      window.fetch = async input => {
        const u = new URL(String(input), location.origin)
        let payload, status = 200
        if (u.pathname === '/livepage-api/list') {
          payload = {
            ok: true,
            dir: '/Users/test/.dsh/livepages',
            entries: [...store.keys()].map(name => ({ name, size: enc.encode(store.get(name)).length })),
          }
        } else if (u.pathname === '/livepage-api/file') {
          const name = u.searchParams.get('name')
          if (store.has(name)) payload = { ok: true, name, html: store.get(name) }
          else { status = 404; payload = { ok: false, message: '文件不存在' } }
        } else if (u.pathname === '/livepage-api/shares') {
          payload = { ok: true, shares: [], networks: [{ name: 'en0', address: '192.168.1.10', mask: '255.255.255.0' }] }
        } else {
          status = 404
          payload = { ok: false }
        }
        return new Response(JSON.stringify(payload), { status, headers: { 'content-type': 'application/json' } })
      }

      const list = v => ({ getSnapshot: () => v, subscribe: () => () => {} })
      const host = document.querySelector('#app')
      mount(host, {
        workspaces: { list: list({ items: [], archivedSessionIds: [] }) },
        sessions: { list: list({ byId: {} }) },
        uiWorkspace: { openSession: () => {} },
      })
    }, { v1Html, v2Html, bigHtml })

    // 1. Open multi-version global page, interact with iframe, toggle source view and verify iframe state survives.
    await p.locator('.card-title', { hasText: '源码演示V2' }).click()
    const bump = p.frameLocator('#page').locator('#bump')
    await bump.waitFor()
    for (let i = 0; i < 25 && !await bump.evaluate(e => typeof e.onclick === 'function'); i++) await p.waitForTimeout(25)
    await bump.evaluate(e => e.click())
    assert.equal(await bump.innerText(), '1')

    assert.equal(await p.locator('#source-view').isVisible(), false)
    assert.equal(await p.locator('#source-toggle').getAttribute('aria-pressed'), 'false')

    await p.locator('#source-toggle').click()
    assert.equal(await p.locator('#source-view').isVisible(), true)
    assert.equal(await p.locator('#canvas').isVisible(), false)
    assert.equal(await p.locator('#source-toggle').getAttribute('aria-pressed'), 'true')
    assert.equal(await p.locator('#wide').isDisabled(), true)
    assert.equal(await p.locator('#narrow').isDisabled(), true)
    assert.equal(await p.locator('#run').isDisabled(), true)

    assert.equal(await p.locator('#source-filename').innerText(), '源码演示.v2.livepage.html')
    assert.match(await p.locator('#source-stats').innerText(), /^9 行 · \d+ B$/)
    const shownV2 = await p.locator('#source-code').textContent()
    assert.equal(shownV2, v2Html)
    assert(!shownV2.includes('shareViewCapture') && !shownV2.includes('Content-Security-Policy'))
    assert.equal(await p.locator('#source-gutter').textContent(), '1\n2\n3\n4\n5\n6\n7\n8\n9')
    assert.equal(await p.locator('#source-trunc-bar').isVisible(), false)

    // Toggle word wrap on and off.
    await p.locator('#source-wrap').click()
    assert.equal(await p.locator('#source-wrap').getAttribute('aria-pressed'), 'true')
    assert.equal(await p.locator('#source-gutter').isVisible(), false)
    await p.locator('#source-wrap').click()
    assert.equal(await p.locator('#source-wrap').getAttribute('aria-pressed'), 'false')
    assert.equal(await p.locator('#source-gutter').isVisible(), true)

    // Copy source from source view bar.
    await p.locator('#source-copy').click()
    assert.equal(await p.locator('#source-copy span').innerText(), '已复制')
    assert.equal(await p.evaluate(() => window.__copied.at(-1)), v2Html)
    assert.match(await p.locator('#toast-text').innerText(), /^已复制 HTML 源码（/)

    // Switch to historical V1 while staying in source view.
    await p.locator('#versions').selectOption('1')
    await p.locator('#source-filename', { hasText: '源码演示.v1.livepage.html' }).waitFor()
    assert.equal(await p.locator('#source-code').textContent(), v1Html)
    assert.equal(await p.locator('#history-banner').isVisible(), true)
    assert.equal(await p.locator('#source-copy span').innerText(), '复制源码')
    await p.locator('#source-copy').click()
    assert.equal(await p.evaluate(() => window.__copied.at(-1)), v1Html)

    // Switch back to V2, verify Esc closes source view first (stays in viewer), and iframe state is preserved.
    await p.locator('#versions').selectOption('2')
    await p.locator('#source-filename', { hasText: '源码演示.v2.livepage.html' }).waitFor()
    await p.keyboard.press('Escape')
    assert.equal(await p.locator('#source-view').isVisible(), false)
    assert.equal(await p.locator('#viewer').isVisible(), true)
    assert.equal(await p.locator('#canvas').isVisible(), true)
    assert.equal(await p.locator('#run').isDisabled(), false)

    // Verify iframe state persists across preview -> source -> preview toggle.
    for (let i = 0; i < 25 && !await bump.evaluate(e => typeof e.onclick === 'function'); i++) await p.waitForTimeout(25)
    await bump.evaluate(e => e.click())
    assert.equal(await bump.innerText(), '1')
    await p.locator('#source-toggle').click()
    assert.equal(await p.locator('#source-view').isVisible(), true)
    await p.locator('#source-close').click()
    assert.equal(await p.locator('#source-view').isVisible(), false)
    assert.equal(await bump.innerText(), '1')

    // Copy HTML source directly from More menu without opening source view.
    await p.locator('#more-btn').click()
    await p.locator('#menu-copy-html').click()
    assert.equal(await p.evaluate(() => window.__copied.at(-1)), v2Html)

    // Fallback copy via execCommand when navigator.clipboard rejects.
    await p.evaluate(() => { window.__clipboardMode = 'fail'; window.__execCopyResult = true })
    await p.locator('#more-btn').click()
    await p.locator('#menu-copy-html').click()
    assert.equal(await p.evaluate(() => window.__execCopyCount), 1)
    assert.equal(await p.evaluate(() => window.__copied.at(-1)), v2Html)

    // Both clipboard and fallback fail -> clear error toast.
    await p.evaluate(() => { window.__execCopyResult = false })
    await p.locator('#more-btn').click()
    await p.locator('#menu-copy-html').click()
    assert.match(await p.locator('#toast-text').innerText(), /复制失败/)
    await p.evaluate(() => { window.__clipboardMode = 'ok'; window.__execCopyResult = true })

    // Clicking Share while in source view switches back to preview so capture works.
    await p.locator('#source-toggle').click()
    assert.equal(await p.locator('#source-view').isVisible(), true)
    await p.locator('#share').click()
    await p.locator('#share-start').waitFor()
    assert.equal(await p.locator('#source-view').isVisible(), false)
    assert.equal(await p.locator('#canvas').isVisible(), true)
    await p.getByRole('button', { name: '关闭', exact: true }).click()

    // Second Esc returns to library.
    await p.keyboard.press('Escape')
    assert.equal(await p.locator('#lib').isVisible(), true)

    // 2. Large file truncation preview + full copy + expand all.
    await p.locator('.card-title', { hasText: '超大源码页' }).click()
    await p.locator('#source-toggle').click()
    assert.equal(await p.locator('#source-trunc-bar').isVisible(), true)
    const truncatedText = await p.locator('#source-code').textContent()
    assert.equal(truncatedText.length, 512 * 1024)
    assert(!truncatedText.includes('TAIL_MARKER'))
    // Copying while truncated still copies the full original HTML.
    await p.locator('#source-copy').click()
    assert.equal(await p.evaluate(() => window.__copied.at(-1)), bigHtml)
    // Expand all shows full HTML and hides truncation bar.
    await p.locator('#source-show-all').click()
    assert.equal(await p.locator('#source-trunc-bar').isVisible(), false)
    assert.equal((await p.locator('#source-code').textContent()).includes('TAIL_MARKER'), true)
    await p.locator('#back').click()

    // 3. Built-in sample supports viewing and copying source, while copy-path stays hidden.
    await p.locator('.card-title', { hasText: '工作统计' }).click()
    await p.locator('#more-btn').click()
    assert.equal(await p.locator('#menu-copy-html').isVisible(), true)
    assert.equal(await p.locator('#menu-copy').isVisible(), false)
    await p.locator('#menu-copy-html').click()
    assert.equal((await p.evaluate(() => window.__copied.at(-1))).includes('<!doctype html>'), true)
    await p.locator('#source-toggle').click()
    assert.equal(await p.locator('#source-filename').innerText(), '工作统计.v1.livepage.html')
    assert((await p.locator('#source-code').textContent()).includes('工作统计'))
    await p.locator('#back').click()

    // 4. Browser-imported HTML supports viewing and copying source, plus narrow & dark viewport check.
    await p.locator('#upload').setInputFiles({ name: 'imported.html', mimeType: 'text/html', buffer: Buffer.from(importHtml) })
    await p.locator('.card-title', { hasText: '导入源码页' }).click()
    await p.setViewportSize({ width: 390, height: 700 })
    await p.evaluate(() => document.documentElement.classList.add('dark'))
    await p.locator('#source-toggle').click()
    assert.equal(await p.locator('#source-view').isVisible(), true)
    assert.equal(await p.locator('#source-code').textContent(), importHtml)
    await p.locator('#source-copy').click()
    assert.equal(await p.evaluate(() => window.__copied.at(-1)), importHtml)

    console.log('OK: source view toggle, line numbers, wrap, version switch, Esc & share handoff, menu/fallback copy, large-file truncation + full copy, sample & import coverage')
  } finally {
    await browser.close()
  }
})().catch(e => {
  console.error(e)
  process.exitCode = 1
})
