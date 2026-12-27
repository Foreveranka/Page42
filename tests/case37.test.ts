import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { readArchive } from '../src/archive.ts'
import { replay37 } from '../src/case37.ts'

const read = (file: string) => readFileSync(new URL('../public/evidence/' + file, import.meta.url))
const tape = read('stellar-6463816.bin'),
  pages = read('wallet.json')

describe('Wallet SDK and equal-total regressions', () => {
  it('checks the same two independent scopes without duplicating the reference', async () => {
    const { sdk, global } = await replay37(tape, pages)
    expect(sdk.broken).toMatchObject({ status: 'FAIL', expected: 20, actual: 5, matched: 5 })
    expect(sdk.broken.issues.filter((i) => i.code === 'MISSING_PAYMENT')).toHaveLength(15)
    expect(sdk.restored).toMatchObject({ status: 'PASS', matched: 20, issues: [] })
    expect(global.broken).toMatchObject({ status: 'FAIL', expected: 37, actual: 37, matched: 35 })
    expect(global.lost.to).not.toBe(global.repeated.to)
    expect(global.lost).toMatchObject({ asset: 'native', amount: '1' })
    expect(global.broken.issues.find((i) => i.code === 'MISSING_PAYMENT')?.key).toBe(global.lost.key)
    expect(global.broken.issues.find((i) => i.code === 'DUPLICATE_PAYMENT')?.key).toBe(global.repeated.key)
    expect(global.before).toEqual(global.after)
    expect(global.restored).toEqual(global.clean)
    expect(global.restored.status).toBe('PASS')
  })
  it('refuses modified inputs before replay', async () => {
    await expect(replay37(tape.subarray(1), pages)).rejects.toThrow('Unexpected ledger')
    await expect(replay37(tape, pages.subarray(1))).rejects.toThrow('Unexpected wallet')
  })
  it('has no online fallback for missing replies', async () => {
    const recording = JSON.parse(gunzipSync(tape).toString())
    recording.responses = {}
    await expect(readArchive(JSON.stringify(recording))).rejects.toThrow('Incomplete recording')
  })
})
