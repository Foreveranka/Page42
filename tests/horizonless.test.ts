import { expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { runHorizonless } from '../src/horizonless.ts'
const raw = readFileSync(new URL('../fixtures/differential/muxed.json', import.meta.url), 'utf8')
it('reproduces a muxed ID difference with the installed converter and preserves the envelope destination', () => {
  const r = runHorizonless(raw)
  expect(r.id).toBe('4974985036452391845')
  expect(r.broken.issues.map((i) => i.code)).toEqual(['MUXED_ID_LOSS'])
  expect(r.actual.to).toMatch(/^G/)
  expect(r.patched.to).toMatch(/^M/)
  expect(r.restored).toMatchObject({ status: 'PASS', matched: 1 })
  expect(() => runHorizonless(raw.trim())).toThrow('Unexpected muxed sample')
})
