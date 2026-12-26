import { chromium } from 'playwright'
import { createServer } from 'vite'
import { mkdtempSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const cacheDir = mkdtempSync(resolve('submission', '.vite-'))
const server = await createServer({ cacheDir, server: { host: '127.0.0.1', port: 4878, hmr: false } })
let browser
try {
  await server.listen()
  browser = await chromium.launch({ channel: process.env.PAGE42_BROWSER || 'chrome' })
  const p = await browser.newPage({ viewport: { width: 1440, height: 1110 } })
  p.on('pageerror', (e) => console.error(e.message))
  p.setDefaultTimeout(45000)
  await p.goto(`${server.resolvedUrls.local[0]}#Live`, { waitUntil: 'networkidle' })
  await p.getByLabel('Start · inclusive').fill('6456930')
  await p.getByLabel('End · exclusive').fill('6456940')
  await p.getByRole('button', { name: 'Verify on Testnet' }).click()
  await p.locator('.lvhead strong, .lvreport h3:has-text("INCONCLUSIVE")').first().waitFor()
  const check = async (state, n, name) => {
    const report = await p.locator('.lvreport').innerText()
    console.log(report.slice(0, 350))
    assert.equal(await p.locator('.lvhead strong').textContent({ timeout: 1000 }), state)
    assert.deepEqual(await p.locator('.lvnums b').allTextContents(), ['18', n, n])
    await p.mouse.move(5, 5)
    await p.evaluate(() => document.fonts.ready)
    if (name && process.argv.includes('--save'))
      await p.screenshot({ path: `submission/screenshots/${name}.png` })
  }
  await check('PASS', '18', 'live-pass')
  await p.getByText('Simulate missing transaction', { exact: true }).click()
  await p.getByText('FAIL', { exact: true }).waitFor()
  await check('FAIL', '17', 'live-omission')
  await p.getByText('Restore Horizon rows', { exact: true }).click()
  await p.getByText('PASS', { exact: true }).waitFor()
  await check('PASS', '18')
  const download = p.waitForEvent('download')
  await p.getByRole('button', { name: 'Export rows' }).click()
  const chunks = []
  for await (const chunk of await (await download).createReadStream()) chunks.push(chunk)
  const buffer = Buffer.concat(chunks)
  assert.equal(JSON.parse(buffer.toString()).length, 18)
  await p.locator('.live input[type=file]').setInputFiles({
    name: 'candidate.json',
    mimeType: 'application/json',
    buffer,
  })
  await p.getByText('Local export', { exact: true }).waitFor()
  await check('PASS', '18', 'live-file')
} finally {
  await browser?.close()
  await server.close()
  rmSync(cacheDir, { recursive: true, force: true })
}
