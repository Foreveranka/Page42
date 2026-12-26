import { StrKey } from '@stellar/stellar-sdk/base'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { verifyPayments } from '../src/core.ts'
import { trusted } from '../src/trust.ts'
import type { Payment, Reference, Report } from '../src/types.ts'

vi.mock('../src/trust.ts', () => ({ trusted: vi.fn() }))
beforeEach(() => {
  vi.mocked(trusted).mockReset().mockReturnValue(true)
})

const hash = 'a'.repeat(64)
const base = 'GDYFVAGSL4USWHEVLHLARYGX4ROEV57DKE74PFYVGQCQZJNB5TENLO6A'
const mux = 'MDYFVAGSL4USWHEVLHLARYGX4ROEV57DKE74PFYVGQCQZJNB5TENKAAAAAACCSJ6CCQIM'
const from = StrKey.encodeEd25519PublicKey(new Uint8Array(32))
const first: Payment = {
  key: `${hash}/0`,
  ledger: 100,
  from,
  to: base,
  asset: 'native',
  amount: '9007199254740993',
}
const sibling = { ...first, key: `${hash}/7` }
const other = { ...first, key: `${'b'.repeat(64)}/0` }

function reference(...rows: Payment[]): Reference {
  return { network: 'testnet', start: 100, end: 102, rows, hash: 'c'.repeat(64) }
}

function codes(report: Report) {
  return report.issues.map((issue) => issue.code)
}

describe('reference and input boundaries', () => {
  it('checks trust on every invocation even with identical object identities', () => {
    const ref = reference(first)
    expect(verifyPayments(ref, ref.rows).status).toBe('PASS')
    vi.mocked(trusted).mockReturnValueOnce(false)
    expect(verifyPayments(ref, ref.rows)).toMatchObject({ status: 'INCONCLUSIVE', matched: 0 })
    expect(trusted).toHaveBeenCalledTimes(2)
    expect(trusted).toHaveBeenCalledWith(ref)
  })

  it('anchors exactly the rows being compared even when an array overrides map', () => {
    const ref = reference({ ...first, amount: '1' })
    Object.defineProperty(ref.rows, 'map', { value: () => [first] })
    vi.mocked(trusted).mockImplementation(
      (candidate) => candidate.rows.map((row) => row.amount)[0] === first.amount,
    )
    expect(verifyPayments(ref, ref.rows).status).toBe('INCONCLUSIVE')
  })

  it('fails closed without leaking details from a thrown trust check', () => {
    vi.mocked(trusted).mockImplementation(() => {
      throw new Error('secret detail')
    })
    const result = verifyPayments(reference(first), [first])
    expect(result.status).toBe('INCONCLUSIVE')
    expect(codes(result)).toEqual(['UNVERIFIABLE'])
    expect(JSON.stringify(result)).not.toContain('secret detail')
  })

  it.each([
    reference(),
    reference(first, first),
    reference({ ...first, ledger: 99 }),
    reference({ ...first, ledger: 102 }),
    { ...reference(first), start: 102 },
  ])('rejects empty, duplicate and invalid ranges even when trusted', (ref) => {
    expect(verifyPayments(ref, ref.rows).status).toBe('INCONCLUSIVE')
  })

  it('does not certify other networks or operation types', () => {
    const ref = reference(first)
    expect(verifyPayments({ ...ref, network: 'public' } as unknown as Reference, [first]).status).toBe(
      'UNSUPPORTED',
    )
    for (const row of [
      { ...first, type: 'path_payment_strict_send' },
      { ...first, network: 'public' },
    ]) {
      expect(verifyPayments(ref, [row]).status).toBe('UNSUPPORTED')
    }
    const failed = { ...first, transaction_successful: false }
    expect(codes(verifyPayments(ref, [failed]))).toContain('FAILED_TRANSACTION_INCLUDED')
  })

  it('rejects non-array and sparse inputs and amounts beyond signed int64', () => {
    const ref = reference(first)
    for (const rows of [null, Array<Payment>(1), [{ ...first, amount: '9223372036854775808' }]]) {
      expect(verifyPayments(ref, rows as Payment[]).status).toBe('ERROR')
    }
  })

  it('reports multiple invalid fields without echoing secret input', () => {
    const secret = `S${'A'.repeat(55)}`
    const rows = [
      { ...first, key: `${hash}/00`, amount: 9007199254740992, from: secret, to: undefined },
      null,
    ]
    const result = verifyPayments(reference(first), rows as unknown as Payment[])
    expect(result.status).toBe('ERROR')
    expect(codes(result)).toEqual(
      expect.arrayContaining(['INVALID_INPUT', 'PRECISION_LOSS', 'MISSING_REQUIRED_FIELD']),
    )
    expect(JSON.stringify(result)).not.toContain(secret)
  })
})

describe('operation identity and multiplicity', () => {
  it('matches identical siblings independently without modifying frozen inputs', () => {
    const ref = reference({ ...first }, { ...sibling })
    const actual = [{ ...sibling }, { ...first }]
    for (const row of [...actual, ...ref.rows]) Object.freeze(row)
    Object.freeze(ref.rows)
    Object.freeze(ref)
    Object.freeze(actual)
    expect(verifyPayments(ref, actual)).toEqual({
      status: 'PASS',
      matched: 2,
      expected: 2,
      actual: 2,
      issues: [],
    })
  })

  it('groups missing transactions once while retaining all missing operations', () => {
    const result = verifyPayments(reference(first, sibling, other), [other])
    expect(result).toMatchObject({ status: 'FAIL', matched: 1, expected: 3, actual: 1 })
    expect(codes(result).filter((code) => code === 'MISSING_TRANSACTION')).toHaveLength(1)
    expect(result.issues.filter((i) => i.code === 'MISSING_PAYMENT').map((i) => i.key)).toEqual([
      first.key,
      sibling.key,
    ])
  })

  it('distinguishes an empty export from an empty reference', () => {
    const result = verifyPayments(reference(first), [])
    expect(result.status).toBe('FAIL')
    expect(codes(result)).toContain('MISSING_PAYMENT')
    expect(verifyPayments(reference(), []).status).toBe('INCONCLUSIVE')
  })

  it('reports both an unexpected identity and its retries', () => {
    const result = verifyPayments(reference(first), [first, other, other])
    expect(result.matched).toBe(1)
    expect(codes(result)).toEqual(['EXTRA_PAYMENT', 'DUPLICATE_PAYMENT'])
  })

  it('reports every retry and conflicting copy even with unchanged record counts', () => {
    const result = verifyPayments(reference(first, sibling, other), [
      first,
      { ...first, amount: '0' },
      first,
    ])
    expect(result.matched).toBe(0)
    expect(codes(result).filter((code) => code === 'DUPLICATE_PAYMENT')).toHaveLength(2)
    expect(codes(result)).toContain('INCORRECT_AMOUNT')
    expect(result.issues).toContainEqual(
      expect.objectContaining({ key: sibling.key, code: 'MISSING_PAYMENT' }),
    )
    expect(result.issues.filter((i) => i.code === 'MISSING_TRANSACTION').map((i) => i.key)).toEqual([
      other.key,
    ])
  })

  it('links unique index changes while preserving the underlying missing and extra keys', () => {
    const result = verifyPayments(reference(first), [sibling])
    expect(codes(result)).toEqual(
      expect.arrayContaining(['MISSING_PAYMENT', 'EXTRA_PAYMENT', 'INCORRECT_OPERATION_INDEX']),
    )
    expect(codes(result)).not.toContain('MISSING_TRANSACTION')
    expect(result.issues).toContainEqual(
      expect.objectContaining({
        code: 'INCORRECT_OPERATION_INDEX',
        expected: first.key,
        actual: sibling.key,
      }),
    )
  })

  it('avoids guessing the index for ambiguous siblings or a different outer hash', () => {
    const shifted = { ...first, key: `${hash}/1` }
    expect(codes(verifyPayments(reference(first, sibling), [shifted]))).not.toContain(
      'INCORRECT_OPERATION_INDEX',
    )
    expect(codes(verifyPayments(reference(first), [other]))).not.toContain('INCORRECT_OPERATION_INDEX')
  })
})

describe('field evidence', () => {
  it('retains every mismatch including a one-stroop difference above safe integer precision', () => {
    const expected = { ...first, asset: `USD:${base}` }
    const actual = {
      ...first,
      from: base,
      to: from,
      ledger: 102,
      asset: `EUR:${from}`,
      amount: '9007199254740992',
    }
    const result = verifyPayments(reference(expected), [actual])
    expect(result.status).toBe('FAIL')
    expect(codes(result).sort()).toEqual([
      'INCORRECT_AMOUNT',
      'INCORRECT_ASSET',
      'INCORRECT_DESTINATION',
      'INCORRECT_ISSUER',
      'INCORRECT_LEDGER',
      'INCORRECT_SOURCE',
    ])
    for (const issue of result.issues) {
      expect(issue.key).toBe(first.key)
      for (const field of ['severity', 'field', 'expected', 'actual', 'message', 'fix'] as const) {
        expect(issue[field]).toBeTruthy()
      }
    }
  })

  it('recognizes actual mux loss only for a matching base and supports muxed sources', () => {
    const row = { ...first, from: mux, to: mux }
    expect(verifyPayments(reference(row), [row]).status).toBe('PASS')
    const result = verifyPayments(reference(row), [{ ...row, from: base, to: from }])
    expect(codes(result)).toEqual(['MUXED_ID_LOSS', 'INCORRECT_DESTINATION'])
  })

  it('preserves mux ID zero and the maximum unsigned 64-bit ID', () => {
    function address(id: bigint) {
      const bytes = new Uint8Array(40)
      bytes.set(StrKey.decodeEd25519PublicKey(base))
      new DataView(bytes.buffer).setBigUint64(32, id)
      return StrKey.encodeMed25519PublicKey(bytes)
    }
    const expected = { ...first, to: address(0n) }
    expect(codes(verifyPayments(reference(expected), [first]))).toEqual(['MUXED_ID_LOSS'])
    const max = 18446744073709551615n
    const result = verifyPayments(reference(expected), [{ ...first, to: address(max) }])
    expect(codes(result)).toEqual(['INCORRECT_MUXED_ID'])
    expect(result.issues[0].message).toContain(max.toString())
  })
})
