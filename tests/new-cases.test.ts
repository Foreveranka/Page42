import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { compareRows, verifyPayments } from '../src/core.ts'
import { parseRecords } from '../src/import.ts'
import type { Payment, Reference } from '../src/types.ts'

const reference: Reference = JSON.parse(
  readFileSync(new URL('../public/reference.json', import.meta.url), 'utf8'),
)
const rows: Payment[] = JSON.parse(readFileSync(new URL('../public/actual.json', import.meta.url), 'utf8'))

// Model the exported evidence of a fault. The comparator has no cursor, queue
// or database, so we check row identities and multiplicity, never a cause.
describe('ingestion symptoms on the pinned interval', () => {
  const before = rows.slice(0, 100)
  const page = rows.slice(100, 200)
  const after = rows.slice(200)
  const ledger = rows.filter((r) => r.ledger === rows[0].ledger)
  const cases: [string, Payment[], Payment[], Payment[]][] = [
    ['16 boundary overlap', [...before, before[99], ...page, ...after], [], [before[99]]],
    ['17 skipped page', [...before, ...after], page, []],
    ['18 repeated page', [...before, ...page, ...page, ...after], [], page],
    ['19 restart from the beginning', [...before, ...rows], [], before],
    ['20 cursor advanced too far', [...before, ...page.slice(3), ...after], page.slice(0, 3), []],
    ['21 ingestion interrupted', [...before, ...page], after, []],
    ['22 reordered pages', [...after, ...page, ...before], [], []],
    ['23 redelivered record', [...rows, page[42]], [], [page[42]]],
    ['24 replayed ledger', [...rows, ...ledger], [], ledger],
    ['25 partial page persisted', [...before, ...page.slice(0, 61), ...after], page.slice(61), []],
  ]
  it.each(cases)('%s', (_, actual, missing, repeated) => {
    const report = verifyPayments(reference, actual)
    const keys = (items: Payment[]) => items.map((r) => r.key).sort()
    const findings = (code: string) =>
      report.issues
        .filter((i) => i.code === code)
        .map((i) => i.key)
        .sort()
    expect(report.status).toBe(missing.length + repeated.length ? 'FAIL' : 'PASS')
    expect(report.matched).toBe(rows.length - missing.length - repeated.length)
    expect(findings('MISSING_PAYMENT')).toEqual(keys(missing))
    expect(findings('DUPLICATE_PAYMENT')).toEqual(keys(repeated))
    expect(findings('INCORRECT_OPERATION_INDEX')).toEqual([])
  })
})

it('checks seeded mutations against an independent sorted multiset and a linear-scan match oracle', () => {
  const expected = rows.slice(0, 12)
  const subset = { ...reference, rows: expected }
  const encode = (row: Payment) =>
    JSON.stringify([row.ledger, row.key, row.amount, row.asset, row.to, row.from])
  const sorted = (input: Payment[]) => input.map(encode).sort()
  let seed = 42
  function next(n: number) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return Math.floor((seed / 2 ** 32) * n)
  }
  let tp = 0,
    tn = 0,
    fp = 0,
    fn = 0
  for (let i = 0; i < 100; i++) {
    const candidate = expected.slice()
    for (let j = candidate.length - 1; j > 0; j--) {
      const k = next(j + 1)
      ;[candidate[j], candidate[k]] = [candidate[k], candidate[j]]
    }
    const index = next(candidate.length)
    const chosen = candidate[index]
    switch (i % 5) {
      case 1:
        candidate.splice(index, 1)
        break
      case 2:
        candidate.push(chosen)
        break
      case 3:
        candidate[index] = { ...chosen, amount: String(BigInt(chosen.amount) + 1n) }
        break
      case 4:
        candidate[(index + 1) % candidate.length] = { ...chosen, amount: '0' }
        break
    }
    const changed = JSON.stringify(sorted(candidate)) !== JSON.stringify(sorted(expected))
    const exact = expected.filter((want) => {
      const found = candidate.filter((row) => row.key === want.key)
      return found.length === 1 && encode(found[0]) === encode(want)
    }).length
    const result = compareRows(subset, candidate)
    expect(result.matched).toBe(exact)
    expect(result).toEqual(compareRows(subset, candidate))
    expect(['PASS', 'FAIL']).toContain(result.status)
    if (result.status === 'FAIL') {
      if (changed) tp++
      else fp++
    } else if (changed) fn++
    else tn++
  }
  expect({ tp, tn, fp, fn }).toEqual({ tp: 80, tn: 20, fp: 0, fn: 0 })
})

it('48 rejects malformed Horizon containers without falling back to an empty export', () => {
  for (const records of [null, {}, '[]', 0]) {
    expect(() => parseRecords(JSON.stringify({ _embedded: { records } }))).toThrow()
  }
})
