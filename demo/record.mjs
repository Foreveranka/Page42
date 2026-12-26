import { createServer } from 'vite'
import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import assert from 'node:assert/strict'

const dir = 'demo/.work'
mkdirSync(dir, { recursive: true })
const url = 'http://127.0.0.1:17426'
const vite = await createServer({
  cacheDir: dir + '/vite',
  server: {
    host: '127.0.0.1',
    port: 17426,
    strictPort: true,
    watch: null,
    hmr: false,
  },
})
await vite.listen()
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  page.setDefaultTimeout(2500)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  // Restrict the browser and its worker to the local app and read-only Testnet queries.
  const calls = []
  await page.context().route('**/*', (route) => {
    const r = route.request(),
      u = new URL(r.url())
    if (u.origin === url && r.method() === 'GET') return route.continue()
    const horizon =
      u.origin === 'https://horizon-testnet.stellar.org' &&
      r.method() === 'GET' &&
      ['/', '/payments', '/ledgers/6456929', '/ledgers/6456939'].includes(u.pathname)
    const method = r.method() === 'POST' ? r.postDataJSON()?.method : null
    const rpc =
      u.href === 'https://soroban-testnet.stellar.org/' &&
      ['getHealth', 'getNetwork', 'getLedgers'].includes(method)
    if (!horizon && !rpc) {
      errors.push('Unexpected request')
      return route.abort()
    }
    calls.push(method || u.pathname)
    return route.continue()
  })
  await page.goto(url, { waitUntil: 'networkidle' })
  await page.evaluate(() => document.fonts.ready)
  await page.addStyleTag({
    content: `
    body {zoom:1.38}
    dialog {max-height:65vh!important;width:790px!important}
    #pointer {position:fixed;pointer-events:none;z-index:2147483647;left:0;top:0;
      width:48px;height:48px;margin:-24px;border-radius:50%;background:#7242ed24;
      border:2px solid #7445eea0;display:grid;place-items:center;opacity:0}
    #pointer:after {content:"";width:10px;height:10px;border-radius:50%;
      background:#6937f5;box-shadow:0 0 0 2px white}
    #readout {position:fixed;inset:0;display:grid;place-items:center;background:#14121f;
      color:#f9f8ff;z-index:100;opacity:0;transition:opacity .4s;pointer-events:none}
    #readout section{width:79%;min-height:73%;border-radius:15px;background:#201f30;
      box-shadow:0 25px 70px #09071599;border:1px solid #423b5b;overflow:hidden}
    #readout h3 {padding:20px 38px;border-bottom:1px solid #47415f;font:550 20px Geist;color:#cfbfff}
    #readout pre{margin:32px 38px;font:480 23px/1.5 Mono;white-space:pre-wrap}
    #readout strong{color:#c1a6ff;font-weight:600}
  `,
  })
  await page.evaluate(() => {
    const dot = document.createElement('div')
    dot.id = 'pointer'
    document.body.append(dot)
    window.addEventListener('mousemove', (e) => {
      const d = document.querySelector('dialog')
      if (dot.parentElement !== (d || document.body)) (d || document.body).append(dot)
      dot.style.opacity = '1'
      dot.style.transform = 'translate(' + e.clientX / 1.38 + 'px,' + e.clientY / 1.38 + 'px)'
    })
    window.addEventListener('mousedown', () =>
      dot.animate([{ scale: '0.65', background: '#7242eda0' }, { scale: '1.25' }, { scale: '1' }], {
        duration: 420,
      }),
    )
    const aside = document.createElement('aside')
    aside.id = 'readout'
    aside.innerHTML =
      '<section><h3>Page42 &nbsp; / &nbsp; Local processor tests &nbsp; · &nbsp; Recorded Stellar Testnet sample</h3></section>'
    document.body.append(aside)
  })
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const scenario = page.getByLabel('Scenario', { exact: true })
  const result = (state) => page.getByText(state, { exact: true }).first().waitFor()
  const cdp = await page.context().newCDPSession(page)
  const frames = []
  let start
  cdp.on('Page.screencastFrame', ({ data, sessionId, metadata }) => {
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {})
    const t = metadata.timestamp
    if (frames.length && t - frames.at(-1).t < 0.029) return
    const file = 'capture-' + frames.length + '.jpg'
    writeFileSync(dir + '/' + file, Buffer.from(data, 'base64'))
    frames.push({ file, t })
  })
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 96, maxWidth: 1920, maxHeight: 1080 })
  await page.waitForTimeout(450)
  assert(frames.length)
  start = Date.now()
  const at = async (sec) => {
    await page.waitForTimeout(Math.max(1, start + sec * 1000 - Date.now()))
    console.log(sec, ((Date.now() - start) / 1000).toFixed(2))
  }
  const point = async (loc, dx = 0.5, dy = 0.5) => {
    const box = await loc.boundingBox()
    const x = box.x + box.width * dx,
      y = box.y + box.height * dy
    assert(y > 0 && y < 1080, 'offscreen ' + loc + ' ' + y)
    await page.mouse.move(x, y, { steps: 21 })
  }
  const tap = async (loc) => {
    await point(loc)
    await page.waitForTimeout(160)
    await loc.click()
  }
  const scroll = async (top) => {
    await page.evaluate((top) => window.scrollTo({ top, behavior: 'smooth' }), top)
    await page.waitForTimeout(830)
  }
  const run = async (state) => {
    await tap(btn('Run verification'))
    await result(state)
  }
  const issues = page.locator('summary')
  const cli = async (id, sec) => {
    const command = 'node --import tsx src/cli.ts test --processor ' + id
    await page.evaluate((command) => {
      const pre = document.createElement('pre')
      const strong = document.createElement('strong')
      strong.textContent = '$ ' + command
      pre.append(strong)
      document.querySelector('#readout section').append(pre)
    }, command)
    await at(sec)
    const r = spawnSync(process.execPath, command.split(' ').slice(1), { encoding: 'utf8' })
    assert.equal(r.status, id === 'broken' ? 1 : 0)
    assert.match(r.stdout, id === 'broken' ? /MISSING_PAYMENT\s+485/ : /Matched 1535/)
    await page.evaluate(
      ({ out, pass }) => {
        const span = document.createElement('span')
        span.style.color = pass ? '#80f1bf' : '#ffad9e'
        span.textContent = '\n' + out.trimEnd()
        document.querySelector('#readout pre:last-child').append(span)
      },
      { out: r.stdout, pass: r.status === 0 },
    )
  }
  await at(4)
  await scroll(508)
  await point(page.locator('.preview .stats>div').nth(1), 0.42, 0.75)
  await at(8)
  await point(page.locator('.preview .stats>div').nth(2), 0.5, 0.75)
  await at(12)
  await point(page.getByLabel('Preview scenario'))
  await at(15)
  await run('FAIL')
  await at(18)
  await tap(btn('Open in playground'))
  await at(20)
  await point(page.locator('.stats>div').nth(2), 0.48, 0.72)
  await at(23.7)
  await run('FAIL')
  await scroll(379)
  assert.equal(await issues.count(), 3)
  await at(26)
  await point(page.locator('.stats>div').nth(2), 0.51, 0.7)
  await at(28)
  await tap(issues.first())
  await scroll(648)
  await at(31)
  await point(page.locator('details[open] .pair>div').last(), 0.22, 0.7)
  await at(33)
  await tap(issues.first())
  await scroll(377)
  await at(35)
  await point(scenario)
  await scenario.selectOption('transaction')
  await at(37)
  await run('FAIL')
  assert.equal(await issues.count(), 4)
  await at(39)
  await tap(issues.first())
  await scroll(742)
  await at(42)
  await tap(btn('Inspect operation'))
  const dialog = page.locator('dialog')
  assert.match(await dialog.innerText(), /txSuccess.*31 operations/)
  await at(44)
  await point(dialog.locator('.code').first(), 0.68, 0.68)
  await at(46.7)
  await page.evaluate(() => document.body.append(document.querySelector('#pointer')))
  await page.keyboard.press('Escape')
  await scroll(318)
  await at(47.9)
  await tap(btn('Fix scenario'))
  await at(49.8)
  await run('PASS')
  assert.equal(await page.locator('.stats strong').nth(2).innerText(), '1,535')
  await at(52.1)
  await page.evaluate(() => {
    document.querySelector('#readout').style.opacity = 1
  })
  await at(52.45)
  await cli('broken', 52.65)
  await scroll(0)
  await at(55.1)
  await cli('fixed', 55.35)
  await at(57.9)
  await page.evaluate(() => {
    document.querySelector('#readout').style.opacity = 0
  })
  await at(58.35)
  assert.equal(calls.length, 0)
  await tap(page.locator('nav a[href="#Live"]'))
  const fields = page.locator('.lvfields input')
  await at(59.45)
  await tap(fields.nth(0))
  await fields.nth(0).pressSequentially('6456930', { delay: 63 })
  await at(60.85)
  await tap(fields.nth(1))
  await fields.nth(1).pressSequentially('6456940', { delay: 63 })
  await at(62.35)
  await tap(btn('Verify on Testnet'))
  const waitFrom = Date.now() / 1000
  await page.locator('.lvhead, .lvreport h3:text-is("INCONCLUSIVE")').first().waitFor({ timeout: 55000 })
  const waitTo = Date.now() / 1000
  const report = page.locator('.lvreport')
  const verifyLive = async (status, matched) => {
    await page.locator('.lvhead strong').filter({ hasText: status }).waitFor()
    assert.deepEqual(await page.locator('.lvnums b').allInnerTexts(), ['18', matched, matched])
    assert.match(await report.innerText(), /6456930–6456939 · 445 transactions scanned · 10 linked headers/)
    console.log(await report.innerText())
  }
  console.log('Read-only calls', calls, waitTo - waitFrom, await report.innerText())
  assert.equal(calls.filter((x) => x === 'getLedgers').length, 2)
  assert(calls.includes('/payments'))
  await verifyLive('PASS', '18')
  const count = calls.length
  await page.context().setOffline(true)
  // Edit only excess provider wait time. Preserve all recorded UI states.
  const cut = Math.max(0, waitTo - waitFrom - 4.8)
  const after = (sec) => at(sec + cut)
  await after(68.4)
  await scroll(372)
  await point(page.locator('.lvnums div').last(), 0.49, 0.68)
  await after(71.6)
  await point(report.locator('p').first(), 0.55, 0.93)
  await after(73.8)
  await tap(btn('Simulate missing transaction'))
  await verifyLive('FAIL', '17')
  const missing = page.locator('.lvissues summary').first()
  assert.match(await missing.innerText(), /MISSING_TRANSACTION/)
  await after(77.2)
  await tap(missing)
  await after(80.6)
  await tap(missing)
  await after(82.25)
  await tap(btn('Restore Horizon rows'))
  await verifyLive('PASS', '18')
  assert.equal(calls.length, count)
  await after(85.4)
  await scroll(0)
  await page.evaluate(() => (document.querySelector('#pointer').style.opacity = 0))
  await after(90.2)
  await cdp.send('Page.stopScreencast')
  assert.deepEqual(errors, [])
  for (const f of frames) {
    if (f.t > waitFrom) f.t -= cut * Math.min(1, (f.t - waitFrom) / (waitTo - waitFrom))
  }
  const list = frames.flatMap(({ file, t }, i) => {
    const end = Math.min((frames[i + 1]?.t ?? Infinity) - start / 1000, 90)
    const duration = end - Math.max(0, t - start / 1000)
    return duration > 0 ? ['file ' + file, 'duration ' + duration.toFixed(6)] : []
  })
  list.push(list.at(-2))
  writeFileSync(dir + '/capture.ffconcat', list.join('\n') + '\n')
  console.log(frames.length, 'frames captured')
} finally {
  await browser.close()
  await vite.close()
}
