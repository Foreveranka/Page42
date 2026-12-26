import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { compareRows, verifyPayments } from '../src/core.ts'
import { parseRecords } from '../src/import.ts'
import type { Payment, Reference } from '../src/types.ts'

const ref: Reference = JSON.parse(
  readFileSync(new URL('../public/reference.json', import.meta.url), 'utf8'),
)
const rows: Payment[] = JSON.parse(readFileSync(new URL('../public/actual.json', import.meta.url), 'utf8'))
const first = rows[0]
const one = { ...ref, rows: [first] }
const invalidChecksum = first.to.slice(0, -1) + (first.to.endsWith('A') ? 'B' : 'A')

describe('reference trust boundary', () => {
  it('keeps the real pin even for mutually consistent copies and caller-supplied options', () => {
    const alternate = { ...ref, rows: ref.rows.slice(1) }
    const options = { maxIssues: 2, trusted: true, pinned: false }
    expect(verifyPayments(alternate, alternate.rows, options)).toMatchObject({
      status: 'INCONCLUSIVE',
      matched: 0,
      issues: [{ code: 'INVALID_REFERENCE' }],
    })
    expect(compareRows(alternate, alternate.rows).status).toBe('PASS')
    const fault = [...rows.slice(1), rows[1]]
    expect(compareRows(ref, fault)).toEqual(verifyPayments(ref, fault))
  })

  it('does not call getters or custom serialization on reference data', () => {
    const spy = vi.fn(() => ref.hash)
    const forged = { ...ref, hash: { toJSON: spy } } as unknown as Reference
    const getter = Object.defineProperty({ ...ref }, 'hash', { get: spy })
    for (const value of [forged, getter]) {
      expect(verifyPayments(value, rows).status).toBe('INCONCLUSIVE')
    }
    expect(spy).not.toHaveBeenCalled()
  })

  it('still rejects empty, duplicate, invalid and out-of-range caller references', () => {
    for (const expected of [
      [],
      [first, first],
      [{ ...first, ledger: ref.end }],
      [{ ...first, amount: '0' }],
      [{ ...first, from: invalidChecksum }],
      [{ ...first, asset: 'USD:broken' }],
    ]) {
      expect(compareRows({ ...ref, rows: expected }, expected).status).toBe('INCONCLUSIVE')
    }
    expect(compareRows({ ...one, network: 'public' } as unknown as Reference, [first]).status).toBe(
      'UNSUPPORTED',
    )
  })
})

describe('untrusted processor output', () => {
  it('does not accept array-like objects, sparse or inherited slots, or revoked proxies', () => {
    const revoked = Proxy.revocable([first], {})
    revoked.revoke()
    const sparse = Object.setPrototypeOf(Array(1), [first])
    for (const value of [
      null,
      undefined,
      '[]',
      { 0: first, length: 1 },
      new Set([first]),
      sparse,
      revoked.proxy,
      Array(0xffffffff),
    ]) {
      expect(compareRows(one, value)).toMatchObject({ status: 'ERROR', matched: 0 })
    }
  })

  it('does not validate or compare a different sequence from the own indexed rows', () => {
    const fake = vi.fn(() => rows.values())
    const candidate = rows.slice(1)
    Object.defineProperty(candidate, 'entries', { value: () => rows.entries() })
    Object.defineProperty(candidate, Symbol.iterator, { value: fake })
    expect(verifyPayments(ref, candidate)).toMatchObject({ status: 'FAIL', matched: rows.length - 1 })
    candidate[0] = { ...candidate[0], to: invalidChecksum }
    expect(verifyPayments(ref, candidate)).toMatchObject({ status: 'ERROR', matched: 0 })
    expect(fake).not.toHaveBeenCalled()
  })

  it('does not invoke candidate accessors or expose exception text or arbitrary payloads', () => {
    const marker = '<private-test-value>'
    const read = vi.fn(() => {
      throw Error(marker)
    })
    const trap = new Proxy(first, { getOwnPropertyDescriptor: read })
    const accessor = vi.fn(() => first.amount)
    for (const candidate of [
      [Object.defineProperty({ ...first }, 'amount', { get: accessor })],
      [Object.defineProperty({ ...first }, 'successful', { get: accessor })],
      Object.defineProperty([first], 0, { get: accessor }),
      [trap],
      [{ ...first, from: marker, to: marker, asset: `USD:${marker}` }],
    ]) {
      const report = compareRows(one, candidate)
      expect(report.status).toBe('ERROR')
      expect(JSON.stringify(report)).not.toContain(marker)
    }
    expect(accessor).not.toHaveBeenCalled()
  })

  it('validates direct calls including account checksums, issuer kind and scope', () => {
    const mux = rows.find((r) => r.to.startsWith('M'))?.to
    expect(mux).toBeDefined()
    for (const patch of [
      { from: invalidChecksum },
      { to: first.to.toLowerCase() },
      { asset: `USD:${invalidChecksum}` },
      { asset: `USD:${mux}` },
      { asset: `TOOLONGFORCODE:${first.to}` },
      { asset: `USD:${first.to}:extra` },
      { ledger: null },
      { amount: undefined },
      { successful: 'true' },
      { transaction_successful: false },
    ]) {
      expect(compareRows(one, [{ ...first, ...patch }]).status).toBe('ERROR')
    }
    expect(compareRows(one, [{ ...first, type: 'payment', type_i: 24 }]).status).toBe('UNSUPPORTED')
    expect(compareRows(one, [{ ...first, localId: 'ok' }]).status).toBe('PASS')
  })
})

it('does not infer an index when a conflicting retry creates a second payload match', () => {
  const shifted = { ...first, key: `${first.key.slice(0, 65)}1` }
  const retry = { ...first, key: `${first.key.slice(0, 65)}2` }
  const actual = [shifted, { ...retry, amount: '1' }, retry]
  for (const candidate of [actual, actual.toReversed()]) {
    const result = compareRows(one, candidate)
    expect(result.status).toBe('FAIL')
    expect(result.issues.map((i) => i.code).sort()).toEqual([
      'DUPLICATE_PAYMENT',
      'EXTRA_PAYMENT',
      'EXTRA_PAYMENT',
      'MISSING_PAYMENT',
    ])
  }
})

describe('bounded diagnostics', () => {
  it('counts all discrepancies including late mismatches and preserves the full default', () => {
    const candidate = [...rows, first, first]
    candidate[1] = { ...candidate[1], amount: '0', ledger: ref.end }
    const full = verifyPayments(ref, candidate)
    expect(full.issues).toHaveLength(4)
    expect(full.matched).toBe(rows.length - 2)
    for (const limit of [0, 1, 3]) {
      expect(verifyPayments(ref, candidate, { maxIssues: limit })).toEqual({
        ...full,
        issues: full.issues.slice(0, limit),
        totalIssues: 4,
        truncated: true,
      })
    }
    expect(verifyPayments(ref, candidate, { maxIssues: 4 })).toEqual(full)
    expect(verifyPayments(ref, rows, { maxIssues: 0 }).status).toBe('PASS')
    expect(verifyPayments(one, [first], { maxIssues: 0 })).toMatchObject({
      status: 'INCONCLUSIVE',
      totalIssues: 1,
      truncated: true,
      issues: [],
    })
  })

  it('classifies hidden input errors and invalid limits without leaking partial comparisons', () => {
    const bad = [
      first,
      first,
      { ...first, network: 'public' },
      { ...first, amount: 1 },
    ] as unknown as Payment[]
    expect(verifyPayments(ref, bad, { maxIssues: 1 })).toMatchObject({
      status: 'ERROR',
      matched: 0,
      totalIssues: 2,
      truncated: true,
      issues: [{ code: 'NETWORK_MISMATCH' }],
    })
    for (const maxIssues of [-1, Infinity, 1.1, NaN]) {
      expect(verifyPayments(ref, rows, { maxIssues }).status).toBe('ERROR')
    }
  })

  it('retains a bounded prefix with 100k rows and counts a repeated unrelated key', () => {
    const actual = Array.from(
      { length: 100_000 },
      (_, i) => rows[i] ?? { ...first, key: `${i.toString(16).padStart(64, '0')}/0` },
    )
    actual[actual.length - 1] = actual[rows.length]
    const report = verifyPayments(ref, actual, { maxIssues: 10 })
    expect(report).toMatchObject({
      status: 'FAIL',
      matched: rows.length,
      totalIssues: actual.length - rows.length,
      truncated: true,
    })
    expect(report.issues).toHaveLength(10)
    expect(report.issues.every((i) => i.code === 'EXTRA_PAYMENT')).toBe(true)
  })
})

it('checks exact Horizon decimal normalization at one stroop, 2^53 and the signed maximum', () => {
  const op = {
    type: 'payment',
    transaction_successful: true,
    transaction_hash: first.key.slice(0, 64),
    id: String((BigInt(first.ledger) << 32n) + 4097n),
    from: first.from,
    to: first.to,
    asset_type: 'native',
  }
  const parse = (amount: string) =>
    parseRecords(JSON.stringify({ _embedded: { records: [{ ...op, amount }] } }))
  for (const [decimal, amount] of [
    ['0.0000001', '1'],
    ['900719925.4740992', '9007199254740992'],
    ['900719925.4740993', '9007199254740993'],
    ['922337203685.4775807', '9223372036854775807'],
  ]) {
    const reference = { ...one, rows: [{ ...first, amount }] }
    expect(compareRows(reference, parse(decimal)).status).toBe('PASS')
    expect(compareRows(reference, [{ ...first, amount: String(BigInt(amount) - 1n) }])).toMatchObject({
      status: 'FAIL',
      issues: [{ code: 'INCORRECT_AMOUNT' }],
    })
  }
  expect(() => parse('0.00000015')).toThrow()
  expect(() => parse('922337203685.4775808')).toThrow()
})
