import { replay, retrieved } from './orbit-fixture.ts'
import { reconcile } from '../src/live.ts'
import assert from 'node:assert/strict'
const data = await replay()
const clean = reconcile(data),
  broken = reconcile(data, {}, 'drop')
console.log('ARCHIVED TESTNET • recorded', retrieved, '• 6456930–6456939')
console.log('RPC vs Horizon', clean.report.status, clean.report.matched, 'matched')
console.log(
  'Local omission',
  broken.report.status,
  broken.removed,
  broken.report.issues.map((i) => i.code),
)
assert.equal(clean.report.status, 'PASS')
assert.equal(clean.report.matched, 18)
assert.equal(broken.report.status, 'FAIL')
assert.equal(broken.report.issues[0].code, 'MISSING_TRANSACTION')
assert.equal(broken.report.matched, 17)
assert.deepEqual(broken.report.issues.map(i => i.code), ['MISSING_TRANSACTION', 'MISSING_PAYMENT'])
assert.equal(reconcile(data).report.matched, 18)
console.log('Restored PASS 18 matched')
