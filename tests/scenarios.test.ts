import { it, expect } from 'vitest'
import { scenario, scenarios } from '../src/scenarios.ts'
import { verifyPayments } from '../src/core.ts'
import { loadFixture } from '../src/sdk.ts'
import { readFileSync } from 'node:fs'
import { parseRecords } from '../src/import.ts'
const input = parseRecords(readFileSync('public/actual.json', 'utf8'))
const base = loadFixture()
for (const s of scenarios)
  it(s.id, () => {
    const { rows, ref } = scenario(s.id, base, input)
    const r = verifyPayments(ref, rows)
    expect(r.status).toBe(s.id === 'clean' ? 'PASS' : s.id === 'broken' ? 'INCONCLUSIVE' : 'FAIL')
    if (s.id === 'mint' || s.id === 'burn' || s.id === 'hash')
      expect(r.issues.filter((i) => i.code === 'MISSING_PAYMENT')).toHaveLength(
        s.id === 'mint' ? 704 : s.id === 'burn' ? 29 : 485,
      )
    if (s.id === 'siblings')
      expect(r.issues.map((i) => i.code).sort()).toEqual(['DUPLICATE_PAYMENT', 'MISSING_PAYMENT'])
    expect(verifyPayments(base, input).status).toBe('PASS')
  })
