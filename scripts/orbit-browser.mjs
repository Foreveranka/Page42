import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const b = await chromium.launch({ channel: 'chrome' })
const p = await b.newPage({ viewport: { width: 1440, height: 960 } })
p.on('pageerror', (e) => console.log('PAGE', e.message))
p.on('console', (m) => {
  if (m.type() === 'error') console.log(m.text().slice(0, 230))
})
const remote = []
p.on('request', (r) => {
  if (!r.url().startsWith('http://127.0.0.1:4242/')) remote.push(r.url())
})
const check = async (status) => {
  await p.getByText(status, { exact: true }).first().waitFor({ timeout: 55000 })
  console.log(status, await p.locator('.lvnums').innerText())
}
const shot = async (name) => p.screenshot({ path: 'docs/screens/' + name + '.png', fullPage: true })
try {
  await p.goto('http://127.0.0.1:4242/#Live', { waitUntil: 'networkidle' })
  assert.equal(remote.length, 0)
  await p
    .locator('input[type=number]')
    .nth(0)
    .fill(process.env.START || '6456930')
  await p
    .locator('input[type=number]')
    .nth(1)
    .fill(process.env.END || '6456940')
  await p.getByText('Verify on Testnet', { exact: true }).click()
  await p.locator('.lvhead, .lvreport h3:text-is("INCONCLUSIVE")').first().waitFor({ timeout: 55000 })
  console.log(await p.locator('.lvreport').innerText())
  assert.ok(await p.locator('.lvhead').count())
  await check('PASS')
  await shot('Live1440')
  console.log('requests', remote)
  const count = remote.length
  await p.context().setOffline(true)
  await p.getByText('Simulate missing transaction').click()
  await check('FAIL')
  await p.locator('.lvissues summary').first().click()
  await shot('LiveFault')
  for (const width of [1440, 1024, 975, 850, 821, 768, 430, 390, 320]) {
    await p.setViewportSize({ width, height: 844 })
    assert.ok(
      await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      'overflow ' + width,
    )
    if (width === 390) await shot('Live390')
  }
  await p.getByText('Restore Horizon rows').click()
  await check('PASS')
  const [fileDownload] = await Promise.all([p.waitForEvent('download'), p.getByText('Export rows').click()])
  const candidate = JSON.parse(fs.readFileSync(await fileDownload.path(), 'utf8'))
  assert.ok(candidate.length > 1)
  const file = async (arr) =>
    p
      .locator('input[type=file]')
      .setInputFiles({
        name: 'input.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(arr)),
      })
  await file(candidate.slice(1))
  await check('FAIL')
  await file(candidate)
  await check('PASS')
  assert.equal(remote.length, count)
  await p.getByText('Refresh from Testnet').click()
  await p.getByText('INCONCLUSIVE', { exact: true }).waitFor()
  assert.equal(await p.locator('.lvhead').count(), 0)
  console.log('offline refresh INCONCLUSIVE, no stale result')
} finally {
  await b.close()
}
