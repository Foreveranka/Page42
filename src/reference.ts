import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { check, decodeLedger, forEachTransaction, type Identified } from './ledger.ts'
import { encodeMuxedAccountToAddress, type xdr } from '@stellar/stellar-sdk'
import type { Payment, Reference } from './types.ts'

// Frozen RPC capture. The end hash also matches the archived Horizon response.
// These pins detect changes to our evidence, not consensus or signature validity.
const start = 6217200
const end = 6217970
const batchSize = 10
const predecessor = 'ad75aee115ed22edcb5416845a254e03b392b09d6694be85b6b269e802f5e082'
const firstHash = 'e95b377ad6d035bef0ff63f41ea2e263d808a31327138fcb16bedfd1589a028a'
const lastHash = '0a892436cd355750982f426600b0c60aafeb05892df9b036426a8555857c4693'
// SHA-256 over the 77 gzip files concatenated in ascending sequence order.
// Includes metadata and RPC fields outside the header commitments.
const captureDigest = 'ee8a0a778d7c6a8ae5ca64ec1509f4a437a5a99e5b6221ab0496b0a9cb39f63f'
function inspect(
  item: Identified,
  ledger: number,
  order: number,
  p: xdr.TransactionResultMetaV1,
  payments: Payment[],
) {
  const status = p.result.result.result.type
  const meta = p.txApplyProcessing
  return {
    network: 'testnet',
    ledger,
    applicationOrder: order,
    hash: item.hash,
    innerHash: item.innerHash,
    status,
    successful: status === 'txSuccess' || status === 'txFeeBumpInnerSuccess',
    feeBump: item.feeBump,
    source: encodeMuxedAccountToAddress(item.tx.sourceAccount),
    operations: item.tx.operations.map((op, index) => ({
      index,
      type: op.body.type,
      source: encodeMuxedAccountToAddress(op.sourceAccount ?? item.tx.sourceAccount),
      body: op.body.toJson(),
      events: meta.type === 'v4' ? (meta.v4.operations[index]?.events.map((e) => e.toJson()) ?? []) : [],
    })),
    payments,
    envelopeXdr: item.envelope.toXDR('base64'),
    resultXdr: p.result.result.toXDR('base64'),
    resultMetaXdr: meta.toXDR('base64'),
  }
}

type ReadBatch = (first: number) => Uint8Array
const readBatch: ReadBatch = (first) =>
  readFileSync(new URL(`../fixtures/ledgers/l${first}.gz`, import.meta.url))

function scan(read: ReadBatch, target?: string) {
  const search = target ? Buffer.from(target, 'hex') : undefined
  let previous = predecessor
  const capture = createHash('sha256')
  const rows: Payment[] = []
  const seen = new Set<string>()
  let inspection: ReturnType<typeof inspect> | undefined
  let ledger = start
  try {
    for (let first = start; first < end; first += batchSize) {
      const bytes = read(first)
      capture.update(bytes)
      const batch: unknown = JSON.parse(
        gunzipSync(bytes, { maxOutputLength: 64 * 1024 * 1024 }).toString('utf8'),
      )
      check(Array.isArray(batch) && batch.length === batchSize, 'INCOMPLETE_REFERENCE')
      for (const raw of batch) {
        const { hash, phases, txProcessing } = decodeLedger(raw, ledger, previous, search)
        previous = hash
        if (!phases || !txProcessing) {
          check(search, 'Missing transaction data')
          ledger++
          continue
        }
        check(ledger !== start || hash === firstHash, 'First ledger anchor mismatch')
        forEachTransaction({ phases, txProcessing, hash }, ledger, seen, (item, order, p, payments) => {
          rows.push(...payments)
          if (item.hash === target) inspection = inspect(item, ledger, order, p, payments)
        })
        ledger++
      }
    }
    check(ledger === end && previous === lastHash, 'End anchor mismatch')
    check(capture.digest('hex') === captureDigest, 'Fixture digest mismatch')
  } catch (cause) {
    throw new Error(
      `INVALID_REFERENCE at ledger ${ledger}: ${cause instanceof Error ? cause.message : String(cause)}`,
      { cause },
    )
  }
  return { hash: previous, rows, inspection }
}

export function rebuildReference(read: ReadBatch = readBatch): Reference {
  const { hash, rows } = scan(read)
  return { network: 'testnet', start, end, hash, rows }
}

export function inspectTransaction(hash: string) {
  check(/^[0-9a-f]{64}$/i.test(hash), 'Expected a 64-character outer transaction hash')
  return scan(readBatch, hash.toLowerCase()).inspection
}
