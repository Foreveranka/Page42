// Run with local npm dependencies: node scripts/differential.mjs [--example]
// The example needs only the saved transaction and its expected payment.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { MuxedAccount, Networks, TransactionBuilder, xdr } from '@stellar/stellar-sdk'
import { toPayments } from 'horizonless'

const path = (name) => new URL('../' + name, import.meta.url)
const read = (file) => JSON.parse(readFileSync(file, 'utf8'))
const save = (file, data) => writeFileSync(path(file), JSON.stringify(data, null, 2) + '\n')
const example = 'fixtures/differential/muxed.json'
const version = read(new URL('../package.json', import.meta.resolve('horizonless'))).version
assert.equal(version, '0.1.0', 'This reproduction targets horizonless@0.1.0')
const hex = (bytes) => Buffer.from(bytes).toString('hex')
const base = (address) =>
  address.startsWith('M') ? MuxedAccount.fromAddress(address, '0').baseAccount().accountId() : address

function payment(row) {
  const id = BigInt(row.id)
  const index = Number(id & 4095n) - 1
  assert.ok(index >= 0 && index < 100)
  assert.match(row.amount, /^\d+\.\d{7}$/)
  return {
    key: row.transaction_hash + '/' + index,
    ledger: Number(id >> 32n),
    from: row.from_muxed ?? row.from,
    to: row.to_muxed ?? row.to,
    asset: row.asset_code ? row.asset_code + ':' + row.asset_issuer : 'native',
    amount: BigInt(row.amount.replace('.', '')).toString(),
  }
}

function convert(input) {
  return toPayments(input)
    .filter((row) => row.type === 'payment')
    .map(payment)
}

function replay({ input, expected }) {
  const tx = TransactionBuilder.fromXDR(input.envelopeXdr, Networks.TESTNET)
  assert.equal(hex(tx.hash()), input.txHash)
  assert.equal(expected.key, input.txHash + '/0')
  assert.equal(tx.operations.length, 1)
  assert.equal(tx.operations[0].type, 'payment')
  assert.equal(tx.operations[0].destination, expected.to)
  assert.equal(xdr.TransactionResult.fromXDR(input.resultXdr, 'base64').result.type, 'txSuccess')
  assert.ok(expected.to.startsWith('M'))
  const actual = convert(input)
  assert.deepEqual(actual, [{ ...expected, to: base(expected.to) }])
  return { version, expected, actual: actual[0], muxedId: MuxedAccount.fromAddress(expected.to, '0').id() }
}

// Match each reference tuple once. The control discards only recipient muxed IDs.
function score(expected, actual, baseOnly) {
  const tuple = (r) => JSON.stringify([r.key, r.asset, r.amount, r.from, baseOnly ? base(r.to) : r.to])
  const remaining = new Set(expected.map(tuple))
  assert.equal(remaining.size, expected.length)
  let tp = 0
  for (const row of actual) if (remaining.delete(tuple(row))) tp++
  const round = (n) => Number(n.toFixed(4))
  return {
    tp,
    fp: actual.length - tp,
    fn: remaining.size,
    precision: round(tp / actual.length),
    recall: round(tp / expected.length),
    f1: round((2 * tp) / (expected.length + actual.length)),
  }
}

function run() {
  const started = performance.now()
  const reference = readFileSync(path('public/reference.json'))
  const referenceSha256 = createHash('sha256').update(reference).digest('hex')
  assert.equal(referenceSha256, '6e980adb4d1c8c3490c3709d7b9c1476302a372c6dd91946fe3c058e54dd54cd')
  const { network, start, end, rows } = JSON.parse(reference)
  const capture = createHash('sha256')
  const expected = new Map(rows.map((r) => [r.key, r]))
  const actual = [],
    differences = []
  const seen = new Set()
  let transactions = 0,
    successful = 0,
    operations = 0,
    feeBumps = 0,
    sequence = start
  let conversionMs = 0,
    minimal
  for (let first = start; first < end; first += 10) {
    const compressed = readFileSync(path('fixtures/ledgers/l' + first + '.gz'))
    capture.update(compressed)
    for (const raw of JSON.parse(gunzipSync(compressed))) {
      const ledger = xdr.LedgerCloseMeta.fromXDR(raw.metadataXdr, 'base64').v2
      assert.equal(raw.sequence, sequence++)
      assert.equal(ledger.ledgerHeader.header.ledgerSeq, raw.sequence)
      const envelopes = ledger.txSet.v1TxSet.phases.flatMap((phase) =>
        phase.v0Components
          ? phase.v0Components.flatMap((c) => c.txsMaybeDiscountedFee.txs)
          : phase.parallelTxsComponent.executionStages.flat(2),
      )
      // Application order can differ from envelope order. Join on the outer hash.
      const byHash = new Map()
      for (const envelope of envelopes) {
        const envelopeXdr = envelope.toXDR('base64')
        const tx = TransactionBuilder.fromXDR(envelopeXdr, Networks.TESTNET)
        const inner = tx.innerTransaction ?? tx
        operations += inner.operations.length
        if (tx.innerTransaction) feeBumps++
        byHash.set(hex(tx.hash()), {
          envelopeXdr,
          feeBump: !!tx.innerTransaction,
          count: inner.operations.length,
        })
      }
      assert.equal(byHash.size, envelopes.length)
      for (const [j, p] of ledger.txProcessing.entries()) {
        transactions++
        const txHash = hex(p.result.transactionHash.value)
        const { envelopeXdr, feeBump, count } = byHash.get(txHash)
        byHash.delete(txHash)
        const status = p.result.result.result.type
        if (status !== 'txSuccess' && status !== 'txFeeBumpInnerSuccess') continue
        successful++
        const input = {
          status: 'SUCCESS',
          txHash,
          applicationOrder: j + 1,
          ledger: raw.sequence,
          createdAt: Number(raw.ledgerCloseTime),
          feeBump,
          envelopeXdr,
          resultXdr: p.result.result.toXDR('base64'),
          resultMetaXdr: p.txApplyProcessing.toXDR('base64'),
        }
        const before = performance.now()
        const converted = convert(input)
        conversionMs += performance.now() - before
        for (const row of converted) {
          actual.push(row)
          const ref = expected.get(row.key)
          assert.ok(ref && !seen.has(row.key), 'Unknown or duplicate operation ' + row.key)
          seen.add(row.key)
          assert.deepEqual(row, { ...ref, to: base(ref.to) }, row.key)
          if (row.to === ref.to) continue
          differences.push({
            key: row.key,
            ledger: row.ledger,
            expected: ref.to,
            actual: row.to,
            muxedId: MuxedAccount.fromAddress(ref.to, '0').id(),
          })
          if (
            !feeBump &&
            count === 1 &&
            (!minimal || input.resultMetaXdr.length < minimal.input.resultMetaXdr.length)
          ) {
            minimal = { input, expected: ref }
          }
        }
      }
      assert.equal(byHash.size, 0)
    }
  }
  assert.equal(sequence, end)
  const captureSha256 = capture.digest('hex')
  assert.equal(captureSha256, 'ee8a0a778d7c6a8ae5ca64ec1509f4a437a5a99e5b6221ab0496b0a9cb39f63f')
  assert.equal(seen.size, rows.length)
  const exact = score(rows, actual, false),
    baseOnly = score(rows, actual, true)
  assert.equal(differences.length, 108)
  assert.equal(exact.fn, differences.length)
  assert.equal(baseOnly.tp, rows.length)
  const summary = {
    library: 'horizonless',
    version,
    node: process.version,
    network,
    start,
    endExclusive: end,
    ledgers: sequence - start,
    transactions,
    successful,
    operations,
    feeBumps,
    expectedPayments: rows.length,
    actualPayments: actual.length,
    conversionErrors: 0,
    muxedDestinations: rows.filter((r) => r.to.startsWith('M')).length,
    muxedIdLosses: differences.length,
    exact,
    baseOnly,
    conversionAndNormalizationMs: Math.round(conversionMs),
    totalReplayAndComparisonMs: Math.round(performance.now() - started),
    peakRssMiB: Math.round(process.resourceUsage().maxRSS / 1024),
    referenceSha256,
    captureSha256,
    example,
    exampleCommand: 'node scripts/differential.mjs --example',
  }
  replay(minimal)
  mkdirSync(path('fixtures/differential'), { recursive: true })
  save(example, minimal)
  mkdirSync(path('.research/full-orbit'), { recursive: true })
  save('.research/full-orbit/Differential.json', { ...summary, differences })
  console.log(JSON.stringify(summary, null, 2))
}

if (process.argv.length === 2) run()
else if (process.argv.length === 3 && process.argv[2] === '--example')
  console.log(JSON.stringify(replay(read(path(example))), null, 2))
else throw Error('Usage: node scripts/differential.mjs [--example]')
