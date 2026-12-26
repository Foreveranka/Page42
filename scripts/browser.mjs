import { chromium } from 'playwright'
import { preview } from 'vite'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const server = await preview({ preview: { port: 4247, host: '127.0.0.1', strictPort: true } })
const b = await chromium.launch({ channel: process.env.PAGE42_BROWSER || 'chrome' })
const base = 'http://127.0.0.1:4247'
const p = await b.newPage()
const failures = [],
  requests = [],
  results = []
p.on('pageerror', (e) => failures.push(e.message))
p.on('console', (e) => {
  if (e.type() === 'error') failures.push(e.text())
})
p.on('request', (r) => requests.push([r.method(), r.url()]))
p.setDefaultTimeout(4500)
const txt = (s) => p.getByText(s, { exact: true }).first()
const click = (s) => txt(s).click()
const shot = (name) => p.screenshot({ path: 'docs/screens/' + name + '.png' })
const run = async (status) => {
  await click('Run verification')
  await txt(status).waitFor()
}
const select = async (id) => p.getByLabel('Scenario', { exact: true }).selectOption(id)
fs.mkdirSync('docs/screens', { recursive: true })
try {
  await p.goto(base, { waitUntil: 'networkidle' })
  await p.evaluate(() => document.fonts.ready)
  for (const [width, height] of [
    [1440, 900],
    [375, 812],
    [390, 844],
    [430, 932],
    [768, 1024],
    [1280, 720],
    [1920, 1080],
  ]) {
    await p.setViewportSize({ width, height })
    for (const page of ['Home', 'Playground', 'Inspector', 'Docs', 'Fixtures', 'Methodology']) {
      await p.goto(base + '/#' + page)
      await p.waitForTimeout(95)
      if (page === 'Playground') await run('FAIL')
      if (page === 'Home' && width === 1440) {
        await p.screenshot({ path: 'public/share.png', clip: { x: 120, y: 55, width: 1200, height: 630 } })
      }
      const overflow = await p.evaluate(() => document.body.scrollWidth - innerWidth)
      if (overflow > 0) failures.push([width, page, overflow])
      if ([1440, 390].includes(width)) await shot(page + width)
      if (width === 1440 && page === 'Playground') {
        await p.locator('summary').first().click()
        await shot('issue')
        await click('Inspect operation')
        await shot('operation')
        await p.keyboard.press('Escape')
      }
    }
  }
  await p.setViewportSize({ width: 1440, height: 900 })
  await p.goto(base + '/#Playground')
  await p.waitForTimeout(200)
  await p.context().setOffline(true)
  const before = requests.length
  for (const id of await p
    .getByLabel('Scenario', { exact: true })
    .locator('option')
    .evaluateAll((nodes) => nodes.map((x) => x.value))) {
    await select(id)
    const t = performance.now()
    await run(id === 'broken' ? 'INCONCLUSIVE' : id === 'clean' ? 'PASS' : 'FAIL')
    results.push([id, Math.round(performance.now() - t), await p.locator('summary b').allTextContents()])
  }
  await click('Fix scenario')
  await run('PASS')
  await p.locator('button.tr').first().click()
  await click('Duplicate')
  await p.locator('button.tr').nth(3).click()
  await click('Delete payment')
  await run('FAIL')
  assert((await p.locator('summary').count()) >= 2)
  await click('Restore clean')
  await p.locator('button.tr').first().click()
  await p.getByLabel('amount', { exact: true }).fill('20000001')
  await click('Apply edit')
  await run('FAIL')
  await txt('INCORRECT AMOUNT').waitFor()
  await click('Import')
  await p.locator('input[type=file]').setInputFiles('public/actual.json')
  await p.locator('input[type=checkbox]').check()
  await click('Load candidate')
  await run('PASS')
  await click('Import')
  await p.locator('textarea').fill('S' + 'A'.repeat(55))
  await p.locator('input[type=checkbox]').check()
  await click('Load candidate')
  await p.getByRole('alert').waitFor()
  await p.keyboard.press('Escape')
  await p.getByLabel('Toggle theme').click()
  await shot('dark')
  await p.goto(base + '/#Home')
  await click('Run verification')
  await txt('FAIL').waitFor()
  assert.equal(requests.length, before)
  assert(!requests.some(([method, url]) => method !== 'GET' || !url.startsWith(base + '/')))
  assert.deepEqual(failures, [])
  console.log(
    '42 viewports/page combinations, 20 scenarios, edits, offline import and privacy checks passed',
  )
} finally {
  console.log(failures)
  fs.mkdirSync('.research/full-orbit', {recursive:true})
  fs.writeFileSync('.research/full-orbit/browser.json', JSON.stringify({ failures, requests, results }, null, 2))
  await b.close()
  server.httpServer.close()
}
