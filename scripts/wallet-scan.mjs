// Read-only, public Testnet account. No wallet creation or signing.
import { Horizon } from '@stellar/stellar-sdk'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { replayWindow, fingerprint } from '../src/tape.ts'
import { reconcile } from '../src/live.ts'
import { fixed } from '../examples/fixed.ts'
import { account, start, end, history, recording } from '../src/case37.ts'
const base = new URL('../public/evidence/', import.meta.url)
const limit = 5
const legacy = process.argv.includes('--legacy')
const require = createRequire(new URL('../integrations/stellar-wallet/package.json', import.meta.url))
const client = legacy
  ? require('@stellar/typescript-wallet-sdk').Wallet.TestNet().stellar().account()
  : new Horizon.Server('https://horizon-testnet.stellar.org', { timeout: 18000 })
const pages = []
let cursor = String(BigInt(start) << 32n),
  complete = false
for (let i = 0; i < 24; i++) {
  const { records } = legacy
    ? await client.getHistory({
        accountAddress: account,
        order: 'asc',
        cursor,
        limit,
        includeFailed: false,
      })
    : await client
        .operations()
        .forAccount(account)
        .order('asc')
        .cursor(cursor)
        .limit(limit)
        .includeFailed(false)
        .call()
  assert.ok(Array.isArray(records) && records.length <= limit)
  const rows = []
  for (const op of records) {
    assert.match(op.id, /^\d+$/)
    assert.ok(BigInt(op.id) > BigInt(cursor))
    assert.equal(op.paging_token, op.id)
    if (Number(BigInt(op.id) >> 32n) >= end) {
      complete = true
      break
    }
    cursor = op.id
    if (op.type !== 'payment' || op.transaction_successful !== true) continue
    const {
      id,
      transaction_hash,
      type,
      transaction_successful,
      from,
      from_muxed,
      to,
      to_muxed,
      asset_type,
      asset_code,
      asset_issuer,
      amount,
    } = op
    rows.push({
      id,
      transaction_hash,
      type,
      transaction_successful,
      from,
      from_muxed,
      to,
      to_muxed,
      asset_type,
      asset_code,
      asset_issuer,
      amount,
    })
  }
  if (rows.length) pages.push(rows)
  if (complete || records.length < limit) {
    complete = true
    break
  }
}
assert.ok(complete, 'Account history exceeded page budget')
const { data } = await replayWindow(readFileSync(new URL('stellar-6463816.bin', base)), recording)
const report = reconcile(data, { account }, 'file', JSON.stringify(fixed(pages.flat()))).report
assert.equal(report.status, 'PASS', JSON.stringify(report.issues.slice(0, 1)))
const serialized = JSON.stringify({ account, start, end, limit, pages }, null, 2) + '\n'
assert.equal(
  fingerprint(Buffer.from(serialized)),
  history,
  'Live pages differ from the pinned wallet projection',
)
console.error(
  legacy ? 'Stellar TypeScript Wallet SDK 6.0.0' : 'Stellar JS SDK 17.5.0',
  report.status,
  report.matched,
  'payments across',
  pages.length,
  'payment-bearing pages',
)
process.stdout.write(serialized)
