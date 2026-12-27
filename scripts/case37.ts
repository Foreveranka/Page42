import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { replay37 } from '../src/case37.ts'
const read = (file: string) => readFileSync(new URL('../public/evidence/' + file, import.meta.url))
const r = await replay37(read('stellar-6463816.bin'), read('wallet.json'))
const wallet = process.argv.includes('--wallet')
const run = wallet ? r.sdk : r.global
console.log('Stellar Testnet • archived', r.retrieved, '• ledgers', r.start, 'through', r.end - 1)
if (wallet) {
  console.log('Wallet SDK / JS SDK •', r.account, '• pages', r.sdk.sizes)
  assert.deepEqual(r.sdk.sizes, [5, 5, 5, 5])
} else {
  assert.equal(r.global.clean.status, 'PASS')
  assert.equal(r.global.clean.matched, 37)
  assert.deepEqual(r.global.before, r.global.after)
  assert.equal(run.broken.actual, 37)
  assert.deepEqual(run.broken.issues.map((i) => i.code).sort(), [
    'DUPLICATE_PAYMENT',
    'MISSING_PAYMENT',
    'MISSING_TRANSACTION',
  ])
  console.log('Original PASS 37/37 • same count and totals by asset after local substitution')
}
for (const [kind, report] of Object.entries({ fault: run.broken, restored: run.restored })) {
  console.log(
    kind,
    report.status,
    report.matched + '/' + report.expected,
    'matched •',
    report.actual,
    'rows',
  )
  for (const i of report.issues.slice(0, 3)) console.log(i.code, i.key)
}
assert.equal(run.broken.status, 'FAIL')
assert.equal(run.broken.matched, wallet ? 5 : 35)
assert.equal(run.restored.status, 'PASS')
assert.equal(run.restored.matched, wallet ? 20 : 37)
