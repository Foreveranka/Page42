import { readFileSync } from 'node:fs'
import { MuxedAccount } from '@stellar/stellar-sdk'
import { describe, expect, it } from 'vitest'
import { verifyPayments } from '../src/core.ts'
import { parseRecords } from '../src/import.ts'
import type { Payment, Reference, Report } from '../src/types.ts'

const fixture = (file: string) => readFileSync(new URL(`../public/${file}`, import.meta.url), 'utf8')
const ref: Reference = JSON.parse(fixture('reference.json'))
const text = fixture('actual.json')
const rows: Payment[] = JSON.parse(text)
const hash = (row: Payment) => row.key.split('/')[0]
function required<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('Expected fixture witness or diagnostic is missing')
  return value
}
const groups = new Map<string, Payment[]>()
for (const row of rows) {
  const tx = hash(row)
  if (!groups.has(tx)) groups.set(tx, [])
  required(groups.get(tx)).push(row)
}
const multi = required([...groups.values()].find((g) => g.length >= 3))
const [first] = rows
const middle = rows[Math.floor(rows.length / 2)]
const issued = required(rows.find((r) => r.asset !== 'native'))
const [code, issuer] = issued.asset.split(':')
const mux = required(rows.find((r) => r.to.startsWith('M')))
const account = () => MuxedAccount.fromAddress(mux.to, '0')
const without = (...removed: Payment[]) => rows.filter((r) => !removed.includes(r))
const change = (target: Payment, patch: Partial<Payment>) =>
  rows.map((r) => (r === target ? { ...r, ...patch } : r))

function clean(input: Payment[]) {
  expect(verifyPayments(ref, input)).toMatchObject({
    status: 'PASS',
    issues: [],
    expected: 1535,
    actual: 1535,
    matched: 1535,
  })
}
function failure(input: Payment[]) {
  const report = verifyPayments(ref, input)
  expect(report.status).toBe('FAIL')
  expect(report.actual).toBe(input.length)
  expect(report.expected).toBe(rows.length)
  return report
}
function issue(report: Report, target: Payment, code: string) {
  expect(report.issues).toContainEqual(expect.objectContaining({ key: target.key, code }))
}

describe('complete fixture', () => {
  it('matches the independent export across multiple assets', () => {
    expect(groups.size).toBe(1050)
    expect(new Set(rows.map((r) => r.asset)).size).toBeGreaterThan(2)
    clean(parseRecords(text))
  })
  it('reports a broken export and then accepts the restored record', () => {
    const bad = change(first, { amount: '9' })
    issue(failure(bad), first, 'INCORRECT_AMOUNT')
    bad[0].amount = first.amount
    clean(bad)
  })
  it('44 accepts reversed order', () => clean([...rows].reverse()))
  it('29 keeps every operation when transactions are regrouped', () => {
    expect(multi.length).toBeGreaterThanOrEqual(3)
    clean([...groups.values()].flatMap((g) => [...g].reverse()))
  })
  it('30 preserves the outer fee-bump identity and original operation position', () => {
    expect(rows[1].key).toBe('fb398ee5e05614b60573bc154db014138a1509681060dac129afc8d1a68d53c3/7')
    clean(rows)
  })
  it('31 reports substitution of the fee-bump inner hash', () => {
    const inner = '3744fc0a46d8766384eec5322c3bde016c35d558cd76ad38529fc0c99e128551/7'
    issue(failure(change(rows[1], { key: inner })), rows[1], 'MISSING_PAYMENT')
  })
})

describe('loss and replay', () => {
  const losses: [string, Payment[]][] = [
    ['01 single issued payment', [issued]],
    ['02 first', [first]],
    ['03 last', [rows[rows.length - 1]]],
    ['04 middle', [middle]],
    ['05 entire multi-payment transaction', multi],
    ['06 one operation in a batch', [multi[1]]],
    ['07 scattered losses', [first, middle, rows[rows.length - 1]]],
    [
      '08 Horizon page boundary',
      [
        required(
          rows.find((r) => r.key === '66e96e60243d043d5c71ce7b1329bf92117ead84feb5ce9d1128ca151404357b/24'),
        ),
      ],
    ],
    ['32 issuance omitted', [required(rows.find((r) => r.asset.endsWith(`:${r.from}`)))]],
    ['33 redemption omitted', [required(rows.find((r) => r.asset.endsWith(`:${r.to}`)))]],
  ]
  it.each(losses)('%s', (_, removed) => {
    const report = failure(without(...removed))
    expect(report.matched).toBe(rows.length - removed.length)
    for (const row of removed) issue(report, row, 'MISSING_PAYMENT')
    if (removed === multi) {
      const missing = report.issues.filter((i) => i.code === 'MISSING_TRANSACTION')
      expect(missing).toHaveLength(1)
      expect(missing[0].expected).toBe(hash(multi[0]))
      for (const row of multi) {
        const detail = required(
          report.issues.find((i) => i.key === row.key && i.code === 'MISSING_PAYMENT'),
        )
        expect(detail.expected).toContain(String(row.ledger))
        expect(detail.expected).toContain(row.to)
        expect(detail.expected).toContain(row.amount)
      }
    }
  })
  it('09 exact duplicate', () => issue(failure([...rows, first]), first, 'DUPLICATE_PAYMENT'))
  it('10 triplicate', () => {
    const report = failure([...rows, first, first])
    issue(report, first, 'DUPLICATE_PAYMENT')
    expect(report.issues.filter((i) => i.code === 'DUPLICATE_PAYMENT')).toHaveLength(2)
  })
  it('11 extra operation in an existing transaction', () => {
    const extra = { ...first, key: `${hash(first)}/1` }
    issue(failure([...rows, extra]), extra, 'EXTRA_PAYMENT')
  })
  it('12 retries an entire page', () => {
    const page = rows.slice(20, 30)
    const report = failure([...page, ...rows])
    for (const row of page) issue(report, row, 'DUPLICATE_PAYMENT')
  })
  it('13 different local IDs cannot create a new canonical identity', () => {
    const local = [...rows, first].map((r, id) => ({ ...r, id }))
    issue(failure(local), first, 'DUPLICATE_PAYMENT')
  })
  it('14 detects both errors despite identical counts and per-asset sums', () => {
    const tx = '9a1f0aaa19a93da97597d8031edae05519ba9fbf566161057cfa40a1a4d38e6f'
    const a = required(rows.find((r) => r.key === `${tx}/3`))
    const b = required(rows.find((r) => r.key === `${tx}/4`))
    expect(a.to).not.toBe(b.to)
    expect(a.asset).toBe(b.asset)
    expect(a.amount).toBe(b.amount)
    const swapped = [...without(a), b]
    const total = (input: Payment[]) =>
      input.filter((r) => r.asset === a.asset).reduce((sum, r) => sum + BigInt(r.amount), 0n)
    expect(swapped.length).toBe(rows.length)
    expect(new Set(swapped.map(hash)).size).toBe(groups.size)
    expect(total(swapped)).toBe(total(rows))
    const report = failure(swapped)
    issue(report, a, 'MISSING_PAYMENT')
    issue(report, b, 'DUPLICATE_PAYMENT')
  })
})

describe('field mutations', () => {
  const cases: [string, Payment, Partial<Payment>, string][] = [
    ['exclusive end ledger', first, { ledger: ref.end }, 'INCORRECT_LEDGER'],
    ['15 wrong scale', first, { amount: `${first.amount}0` }, 'INCORRECT_AMOUNT'],
    ['16 one stroop', middle, { amount: String(BigInt(middle.amount) + 1n) }, 'INCORRECT_AMOUNT'],
    ['17 wrong code', issued, { asset: `ALT:${issuer}` }, 'INCORRECT_ASSET'],
    ['18 same code, different issuer', issued, { asset: `${code}:${first.from}` }, 'INCORRECT_ISSUER'],
    ['19 destination', first, { to: issued.to }, 'INCORRECT_DESTINATION'],
    ['20 source', first, { from: issued.from }, 'INCORRECT_SOURCE'],
    [
      '23 muxed recipient collapsed to base',
      mux,
      { to: account().baseAccount().accountId() },
      'MUXED_ID_LOSS',
    ],
    [
      '24 different muxed ID',
      mux,
      { to: account().setId('9007199254740993').accountId() },
      'INCORRECT_MUXED_ID',
    ],
    ['muxed ID zero', mux, { to: account().setId('0').accountId() }, 'INCORRECT_MUXED_ID'],
    ['issued replaced by native', issued, { asset: 'native' }, 'INCORRECT_ASSET'],
    ['issued XLM is distinct from native', first, { asset: `XLM:${issuer}` }, 'INCORRECT_ASSET'],
    ['maximum int64', first, { amount: '9223372036854775807' }, 'INCORRECT_AMOUNT'],
  ]
  it.each(cases)('%s', (_, target, patch, expected) => {
    const report = failure(change(target, patch))
    const field = Object.keys(patch)[0] as keyof Payment
    expect(report.issues).toEqual([
      expect.objectContaining({
        key: target.key,
        code: expected,
        field,
        expected: String(target[field]),
        actual: String(patch[field]),
      }),
    ])
    if (target === mux) {
      expect(report.issues[0].message).toContain(account().id())
      if (patch.to?.startsWith('M')) {
        expect(report.issues[0].message).toContain(MuxedAccount.fromAddress(patch.to, '0').id())
      }
    }
    expect(report.matched).toBe(rows.length - 1)
  })
  it('reports every changed field on the same payment', () => {
    const report = failure(change(first, { amount: '1', to: issued.to, from: issued.from }))
    issue(report, first, 'INCORRECT_AMOUNT')
    issue(report, first, 'INCORRECT_DESTINATION')
    issue(report, first, 'INCORRECT_SOURCE')
    expect(report.matched).toBe(rows.length - 1)
  })
  it('25 one-based index', () => {
    const shifted = { ...first, key: `${hash(first)}/1` }
    const report = failure(change(first, shifted))
    issue(report, first, 'MISSING_PAYMENT')
    issue(report, shifted, 'EXTRA_PAYMENT')
    issue(report, shifted, 'INCORRECT_OPERATION_INDEX')
  })
  it('27 wrong hash', () => {
    const replaced = { ...first, key: `${'f'.repeat(64)}/0` }
    const report = failure(change(first, replaced))
    issue(report, first, 'MISSING_PAYMENT')
    issue(report, replaced, 'EXTRA_PAYMENT')
  })
  it('detects concurrent errors across records', () => {
    const report = failure([...change(first, { amount: '1' }).filter((r) => r !== middle), mux])
    issue(report, first, 'INCORRECT_AMOUNT')
    issue(report, middle, 'MISSING_PAYMENT')
    issue(report, mux, 'DUPLICATE_PAYMENT')
  })
})

describe('reference integrity', () => {
  it('26 refuses a non-Testnet reference', () => {
    const report = verifyPayments({ ...ref, network: 'public' } as unknown as Reference, rows)
    expect(report.status).toBe('UNSUPPORTED')
    expect(report.issues[0].code).toBe('NETWORK_MISMATCH')
  })
  const changes: [string, Partial<Reference>][] = [
    ['46 short range even when the final ledger contains no payments', { end: ref.end - 1 }],
    ['shifted start', { start: ref.start + 1 }],
    ['inverted range', { start: ref.end + 1 }],
    ['empty interval', { end: ref.start }],
    ['altered final hash', { hash: '0'.repeat(64) }],
    ['duplicate reference key', { rows: [...ref.rows, ref.rows[0]] }],
    ['removed interior ledger payments', { rows: ref.rows.filter((r) => r.ledger !== middle.ledger) }],
    ['truncated reference', { rows: ref.rows.slice(0, -1) }],
  ]
  it.each(changes)('%s', (_, patch) => {
    const report = verifyPayments({ ...ref, ...patch }, rows)
    expect(report.status).toBe('INCONCLUSIVE')
    expect(report.issues[0].code).toBe('INVALID_REFERENCE')
  })
  it('empty reference and empty export cannot establish a match', () => {
    const report = verifyPayments({ ...ref, rows: [] }, [])
    expect(report.status).toBe('INCONCLUSIVE')
    expect(report.issues[0].code).toBe('INCOMPLETE_REFERENCE')
  })
  it('rechecks trust after the same in-place change to both inputs', () => {
    const copy = structuredClone(ref)
    const actual = structuredClone(rows)
    expect(verifyPayments(copy, actual).status).toBe('PASS')
    required(copy.rows.find((r) => r.key === first.key)).amount = '1'
    actual[0].amount = '1'
    const report = verifyPayments(copy, actual)
    expect(report.status).toBe('INCONCLUSIVE')
    expect(report.issues[0].code).toBe('INVALID_REFERENCE')
  })
})

const csvHeader = 'key,ledger,from,to,asset,amount'
const csv = (input: Payment[]) =>
  [csvHeader, ...input.map((r) => [r.key, r.ledger, r.from, r.to, r.asset, r.amount].join(','))].join(
    '\r\n',
  )

describe('canonical import and validation', () => {
  it('accepts the full CSV with a BOM and CRLF', () => clean(parseRecords(`\uFEFF${csv(rows)}\r\n`)))
  it('flags a complete but short CSV export', () => {
    const last = rows[rows.length - 1]
    issue(failure(parseRecords(csv(without(last)))), last, 'MISSING_PAYMENT')
  })
  it('rejects a CSV cut mid-row', () => {
    expect(() => parseRecords(`${csv([first])}\n${issued.key},`)).toThrow(/six CSV fields/)
  })
  it('41 rejects broken JSON', () => expect(() => parseRecords(text.slice(0, -1))).toThrow(/JSON/))
  it('rejects repeated JSON fields', () => {
    const twin = text.replace('"ledger":', '"ledger":1,"ledger":')
    expect(() => parseRecords(twin)).toThrow(/Duplicate JSON/)
  })
  it('45 reports every payment missing from an empty export', () => {
    const report = failure(parseRecords('[]'))
    expect(report.issues.filter((i) => i.code === 'MISSING_PAYMENT')).toHaveLength(rows.length)
    expect(report.issues.filter((i) => i.code === 'MISSING_TRANSACTION')).toHaveLength(groups.size)
  })
  it('49 direct callers cannot pass rounded numeric amounts', () => {
    const bad = { ...first, amount: Number('9007199254740993') } as unknown as Payment
    const report = verifyPayments(ref, [bad, ...rows.slice(1)])
    expect(report.status).toBe('ERROR')
    issue(report, first, 'PRECISION_LOSS')
  })
  it('retains adjacent integer strings above the safe numeric range', () => {
    const amounts = ['9007199254740992', '9007199254740993', '9223372036854775807']
    const input = amounts.map((amount, i) => ({ ...rows[i], amount }))
    expect(parseRecords(JSON.stringify(input)).map((r) => r.amount)).toEqual(amounts)
  })
  it('preserves identical payloads at different indexes through import', () => {
    const siblings = [first, { ...first, key: `${hash(first)}/1` }]
    expect(parseRecords(JSON.stringify(siblings))).toEqual(siblings)
  })
  const invalid: [string, Record<string, unknown>, RegExp][] = [
    ['43 unexpected schema field', { version: 2 }, /exactly/],
    ['missing index', { key: hash(first) }, /index/],
    ['negative index', { key: `${hash(first)}/-1` }, /index/],
    ['out-of-range index', { key: `${hash(first)}/100` }, /index/],
    ['uppercase hash', { key: first.key.toUpperCase() }, /lowercase/],
    ['missing amount', { amount: undefined }, /exactly/],
    ['decimal stroops', { amount: '1.5' }, /stroops/],
    ['scientific notation', { amount: '1e7' }, /stroops/],
    ['zero payment', { amount: '0' }, /positive/],
    ['int64 overflow', { amount: '9223372036854775808' }, /maximum/],
    ['number instead of string', { amount: 1 }, /stroops/],
    ['invalid checksum', { to: `${first.to.slice(0, -1)}A` }, /checksummed/],
    ['missing issuer', { asset: 'USD' }, /issuer/],
    ['invalid ledger', { ledger: -1 }, /integer/],
  ]
  it.each(invalid)('rejects %s', (_, patch, reason) => {
    expect(() => parseRecords(JSON.stringify([first, { ...first, ...patch }]))).toThrow(reason)
  })
})

describe('Horizon import boundary', () => {
  // Synthetic operation envelope using the first real payment's payload.
  const op = {
    id: String((BigInt(first.ledger) << 32n) + 4097n),
    type: 'payment',
    transaction_successful: true,
    transaction_hash: hash(first),
    amount: '2.0000000',
    asset_type: 'native',
    from: first.from,
    to: first.to,
  }
  const page = (...records: unknown[]) => JSON.stringify({ _embedded: { records } })
  it('normalizes a one-based operation position and decimal XLM', () => {
    expect(parseRecords(page(op))).toEqual([first])
  })
  it('39 detects an incomplete page against the full reference', () => {
    const report = failure(parseRecords(page(op)))
    expect(report.matched).toBe(1)
    issue(report, middle, 'MISSING_PAYMENT')
  })
  it('converts the maximum decimal amount to exact int64 stroops', () => {
    const [record] = parseRecords(page({ ...op, amount: '922337203685.4775807' }))
    expect(record.amount).toBe('9223372036854775807')
  })
  it('rejects sub-stroop precision', () => {
    expect(() => parseRecords(page({ ...op, amount: '0.00000001' }))).toThrow(/fractional/)
  })
  it('rejects mixed networks', () => {
    expect(() => parseRecords(page(op, { ...op, network: 'public' }))).toThrow(/Testnet/)
  })
  it('28 rejects a failed operation at the input boundary', () => {
    expect(() => parseRecords(page({ ...op, transaction_successful: false }))).toThrow(/successful/)
  })
  it('retains an issued asset and full muxed recipient', () => {
    const credit = {
      ...op,
      asset_type: 'credit_alphanum4',
      asset_code: 'USDC',
      asset_issuer: mux.asset.split(':')[1],
      to: account().baseAccount().accountId(),
      to_muxed: mux.to,
      to_muxed_id: account().id(),
    }
    expect(parseRecords(page(credit))[0]).toMatchObject({ asset: mux.asset, to: mux.to })
    expect(() => parseRecords(page({ ...credit, to_muxed_id: '0' }))).toThrow(/muxed ID/)
  })
})
