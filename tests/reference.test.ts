import { readFileSync } from 'node:fs'
import { gunzipSync, gzipSync } from 'node:zlib'
import { Networks, TransactionBuilder, xdr } from '@stellar/stellar-sdk'
import { describe, expect, it } from 'vitest'
import { inspectTransaction, rebuildReference } from '../src/reference.ts'
import { trusted } from '../src/trust.ts'
import type { Reference } from '../src/types.ts'

const published: Reference = JSON.parse(
  readFileSync(new URL('../public/reference.json', import.meta.url), 'utf8'),
)
const first = readFileSync(new URL('../fixtures/ledgers/l6217200.gz', import.meta.url))
type Raw = {
  sequence: number
  hash: string
  metadataXdr: string
  headerXdr: string
  ledgerCloseTime: string
}

// All mutations are in memory. A different failure on a later batch must not pass these tests.
function corrupt(change: (batch: Raw[]) => void) {
  const batch: Raw[] = JSON.parse(gunzipSync(first).toString())
  change(batch)
  const modified = gzipSync(JSON.stringify(batch))
  return () =>
    rebuildReference((sequence) => {
      if (sequence !== 6217200) throw new Error('Unexpected read beyond corrupted batch')
      return modified
    })
}
function corruptMeta(change: (ledger: xdr.LedgerCloseMetaV2) => void) {
  return corrupt(([raw]) => {
    const meta = xdr.LedgerCloseMeta.fromXDR(raw.metadataXdr, 'base64')
    if (meta.type !== 'v2') throw new Error('Expected v2')
    change(meta.v2)
    raw.metadataXdr = meta.toXDR('base64')
  })
}

describe('pinned Testnet capture', () => {
  it('reconstructs every ordered payment from XDR independently of published rows', () => {
    const ref = rebuildReference()
    expect(ref).toStrictEqual(published)
    expect(trusted(ref)).toBe(true)
    expect(ref.end - ref.start).toBe(770)
    expect(ref.rows).toHaveLength(1535)
    expect(ref.rows.filter((p) => p.to.startsWith('M'))).toHaveLength(108)
    expect(new Set(ref.rows.map((p) => p.key)).size).toBe(1535)
    expect(trusted({ ...ref, rows: ref.rows.toReversed() })).toBe(false)
    expect(trusted(Object.assign({}, ref, { network: 'public' as const }))).toBe(false)
  }, 90_000)

  it.each([0, 5, 9])('rejects a batch missing ledger at offset %i', (offset) => {
    expect(corrupt((batch) => batch.splice(offset, 1))).toThrow('INCOMPLETE_REFERENCE')
  })
  it('rejects a duplicate even with the correct record count', () => {
    expect(
      corrupt((batch) => {
        batch[1] = batch[0]
      }),
    ).toThrow('LEDGER_GAP')
  })
  it('rejects altered ledger hashes, times and header copies', () => {
    expect(
      corrupt(([r]) => {
        r.hash = '0'.repeat(64)
      }),
    ).toThrow('Ledger hash mismatch')
    expect(
      corrupt(([r]) => {
        r.headerXdr = ''
      }),
    ).toThrow('Header XDR mismatch')
    expect(
      corrupt(([r]) => {
        r.ledgerCloseTime = '0'
      }),
    ).toThrow('Close time mismatch')
  })
  it('rejects broken gzip, missing files and malformed metadata', () => {
    expect(() => rebuildReference(() => first.subarray(0, 50))).toThrow('INVALID_REFERENCE')
    expect(() =>
      rebuildReference(() => {
        throw new Error('missing file')
      }),
    ).toThrow('INVALID_REFERENCE')
    expect(
      corrupt(([r]) => {
        r.metadataXdr = 'AAAA'
      }),
    ).toThrow('INVALID_REFERENCE at ledger 6217200')
  })
  it('does not silently apply protocol 30 rules to a different version', () => {
    expect(
      corruptMeta((l) => {
        Object.assign(l.ledgerHeader.header, { ledgerVersion: 31 })
      }),
    ).toThrow('UNSUPPORTED_PROTOCOL')
  })
  it('rejects removed envelopes before processing payments', () => {
    expect(
      corruptMeta((l) => {
        const phase = l.txSet.v1TxSet.phases[0]
        if (phase.type !== 'v0Components') throw new Error('Expected classic phase')
        phase.v0Components[0].txsMaybeDiscountedFee.txs.pop()
      }),
    ).toThrow('Transaction set hash mismatch')
  })
  it('rejects missing and reordered transaction results', () => {
    expect(corruptMeta((l) => l.txProcessing.pop())).toThrow('Transaction result set hash mismatch')
    expect(corruptMeta((l) => l.txProcessing.reverse())).toThrow('Transaction result set hash mismatch')
  })
})

describe('raw transaction inspection', () => {
  it('keeps the fee bump outer key and original operation index', () => {
    const hash = 'fb398ee5e05614b60573bc154db014138a1509681060dac129afc8d1a68d53c3'
    const info = inspectTransaction(hash.toUpperCase())
    expect(info).toMatchObject({
      hash,
      successful: true,
      feeBump: true,
      ledger: 6217200,
      applicationOrder: 4,
      payments: [published.rows[1]],
    })
    if (!info) throw new Error('Missing inspection')
    const testnet = TransactionBuilder.fromXDR(info.envelopeXdr, Networks.TESTNET)
    const mainnet = TransactionBuilder.fromXDR(info.envelopeXdr, Networks.PUBLIC)
    expect(Buffer.from(testnet.hash()).toString('hex')).toBe(hash)
    expect(Buffer.from(mainnet.hash()).toString('hex')).not.toBe(hash)
    if (!('innerTransaction' in testnet)) throw new Error('Expected a fee bump')
    expect(Buffer.from(testnet.innerTransaction.hash()).toString('hex')).toBe(info.innerHash)
    expect(info.innerHash).not.toBe(hash)
    expect(info.operations[7].type).toBe('payment')
    expect(info.operations[7].events).toHaveLength(1)
    expect(xdr.TransactionEnvelope.fromXDR(info.envelopeXdr, 'base64').type).toBe('envelopeTypeTxFeeBump')
    expect(xdr.TransactionResult.fromXDR(info.resultXdr, 'base64').result.type).toBe(
      'txFeeBumpInnerSuccess',
    )
    expect(xdr.TransactionMeta.fromXDR(info.resultMetaXdr, 'base64').type).toBe('v4')
  }, 20_000)
  it('exposes failed operations without crediting them', () => {
    const failed = inspectTransaction('947a6988e509d9339a76048ca3fc5ef5b56f83a9a3b755ccd69d2d4c45e9f463')
    expect(failed).toMatchObject({ successful: false, status: 'txFailed', payments: [] })
    expect(failed?.operations.map((op) => op.type)).toEqual(['payment', 'payment'])
  }, 20_000)
  it('does not invent a transaction for an unknown hash', () => {
    expect(() => inspectTransaction('bad')).toThrow('outer transaction hash')
    expect(inspectTransaction('ab'.repeat(32))).toBeUndefined()
  }, 20_000)
})
