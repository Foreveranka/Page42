import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const base = process.argv[2] || 'http://127.0.0.1:4242/'
const origin = new URL(base).origin
const browser = await chromium.launch({ channel: process.env.PAGE42_BROWSER || 'chrome' })
const errors = []
try {
  const p = await browser.newPage()
  p.on('pageerror', (e) => errors.push(e.message))
  const outside = new Set()
  p.on('request', (r) => {
    if (new URL(r.url()).origin !== origin) outside.add(new URL(r.url()).origin)
  })
  p.setDefaultTimeout(15000)
  const click = (label) => p.getByText(label, { exact: true }).first().click()
  const check = async (n, expected) => {
    const label = p.locator('.rp-label')
    await label
      .getByText(expected, { exact: true })
      .or(p.locator('.rp-label', { hasText: expected }))
      .first()
      .waitFor()
    assert.equal((await p.locator('.rp-count').innerText()).replace(/\s/g, ''), n)
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0)
  }
  for (const width of [1440, 390, 320, 845, 990]) {
    await p.setViewportSize({ width, height: 900 })
    await p.goto(base)
    await click('Try the demo')
    await check('5/20', 'FAIL')
    if (process.env.PAGE42_SHOTS)
      await p.screenshot({ path: '.research/replay-' + width + '.png', fullPage: true })
    await click('Read all pages')
    await check('20/20', 'PASS')
    await click('Replay error')
    await check('5/20', 'FAIL')
    await click('Same total')
    await check('35/37', 'FAIL')
    await click('Inspect evidence and operation IDs')
    await p.getByText('DUPLICATE_PAYMENT', { exact: true }).waitFor()
    await check('35/37', 'FAIL')
    await click('Restore original export')
    await check('37/37', 'PASS')
    await click('Horizonless')
    await check('0/1', 'FAIL')
    await p.getByText('MUXED_ID_LOSS', { exact: true }).waitFor()
    await click('Preserve the full address')
    await check('1/1', 'PASS')
    console.log(width, 'Wallet + equal-total + Horizonless OK')
  }
  assert.deepEqual([...outside], [])
  if (process.argv.includes('--testnet')) {
    await click('Check live Testnet')
    await click('Verify on Testnet')
    await p
      .locator('.lvhead strong,.lvreport h3:has-text("INCONCLUSIVE")')
      .first()
      .waitFor({ timeout: 85000 })
    console.log((await p.locator('.lvreport').innerText()).slice(0, 420))
    assert.equal(await p.locator('.lvhead strong').innerText(), 'PASS')
    await click('Simulate missing transaction')
    await p.locator('.lvhead strong', { hasText: 'FAIL' }).waitFor()
    await click('Restore Horizon rows')
    await p.locator('.lvhead strong', { hasText: 'PASS' }).waitFor()
    console.log('Live PASS, controlled FAIL, restored PASS', [...outside])
  }
  assert.deepEqual(errors, [])
} finally {
  console.log('Browser errors', errors)
  await browser.close()
}
