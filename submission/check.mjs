import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const read = (path) => readFileSync(path, 'utf8')
const json = (path) => JSON.parse(read(path))
const sha = (file) => createHash('sha256').update(readFileSync(file)).digest('hex')
for (const limit of [50, 100, 160, 300, 500, 1000, 2000]) {
  const body = read(`copy/${limit}.txt`)
  assert.match(body, /^[ -~]+$/)
  assert.equal(body.trim(), body)
  assert.equal(Array.from(body).length, limit)
  assert.equal(body.length, limit)
  assert.equal(Buffer.byteLength(body), limit)
  console.log('copy', limit, 'OK')
}
const files = {
  'BUILD-YOUR-BRIDGE.original.md': 'docs/HACKATHON.md',
  ...Object.fromEntries(
    ['Playground1440', 'issue', 'operation'].map((name) => [
      `screenshots/${name}.png`,
      `docs/screens/${name}.png`,
    ]),
  ),
}
const source = '../.research/full-orbit/'
if (process.argv.includes('--sources')) {
  const pins = json(`${source}BASELINE-MANIFEST.json`)
  for (const [file, path] of Object.entries(files)) assert.equal(sha(file), pins[path], path)
  const [clean, drop] = ['first', 'drop'].map((f) => json(`${source + f}.json`))
  assert.equal(clean.mode, 'horizon')
  assert.equal(drop.mode, 'drop')
  assert.equal(clean.report.status, 'PASS')
  assert.equal(drop.report.status, 'FAIL')
  assert.deepEqual(clean.rows, drop.rows)
  assert.deepEqual(clean.evidence.ledgers, drop.evidence.ledgers)
  assert.deepEqual(
    clean.actual.filter((p) => !p.key.startsWith(`${drop.removed}/`)),
    drop.actual,
  )
  assert.deepEqual(drop.report.issues.map((i) => i.code).sort(), ['MISSING_PAYMENT', 'MISSING_TRANSACTION'])
  for (const i of drop.report.issues) {
    assert.equal(i.key, `${drop.removed}/0`)
    assert.equal(i.ledger, 6456931)
  }
  const runs = [clean, drop].map((r) => ({
    mode: r.mode,
    fetchedAt: r.evidence.fetchedAt,
    start: r.start,
    endExclusive: r.end,
    endHash: r.evidence.ledgers.at(-1),
    transactionsScanned: r.evidence.transactions,
    expected: r.report.expected,
    actual: r.report.actual,
    matched: r.report.matched,
    status: r.report.status,
  }))
  const summary = {
    network: clean.evidence.network,
    source: clean.evidence.source,
    candidate: clean.evidence.candidate,
    runs,
    localOmission: drop.removed,
    ledger: drop.report.issues[0].ledger,
    operationIndex: drop.report.issues[0].operationIndex,
  }
  if (process.argv.includes('--refresh'))
    writeFileSync('observation.json', `${JSON.stringify(summary, null, 2)}\n`)
  assert.deepEqual(json('observation.json'), summary)
  console.log('Original draft, screenshots and live report pair OK')
}
const obs = json('observation.json')
assert.equal(obs.network, 'testnet')
assert.ok(obs.runs.every((r) => r.transactionsScanned === 445))
assert.ok(read('../docs/HACKATHON.md').includes(obs.localOmission))
assert.deepEqual(
  obs.runs.map((r) => [r.start, r.endExclusive, r.expected, r.actual, r.matched, r.status]),
  [
    [6456930, 6456940, 18, 18, 18, 'PASS'],
    [6456930, 6456940, 18, 17, 17, 'FAIL'],
  ],
)
for (const [name, w, h] of [
  ['architecture', 1600, 900],
  ['open-graph', 1200, 630],
  ['demo-thumbnail', 1920, 1080],
  ['readme-cover', 1600, 560],
  ['social-banner', 1500, 500],
  ['logo', 1024, 1024],
]) {
  const png = readFileSync(`assets/${name}.png`)
  assert.equal(png.subarray(1, 4).toString(), 'PNG')
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [w, h])
  assert.ok(read(`assets/${name}.svg`).includes(`viewBox="0 0 ${w} ${h}"`))
}
console.log('Observation and six SVG/PNG pairs OK')
for (const file of [
  'screenshots/live-pass.png',
  'screenshots/live-omission.png',
  'screenshots/live-file.png',
]) {
  const bytes = readFileSync(file)
  assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [1440, 1110])
}
for (const file of ['README.md', '../docs/HACKATHON.md']) {
  for (const [, target] of read(file).matchAll(/\]\(([^)]+)\)/g)) {
    if (target.startsWith('https:') || target.startsWith('#')) continue
    const path = file.slice(0, file.lastIndexOf('/') + 1) + target.split('#')[0]
    assert.ok(readFileSync(path).length, path)
  }
}
console.log('Live screenshots and local document links OK')
