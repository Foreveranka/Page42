import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parseRecords } from '../src/import.ts'

const base = 'GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF'
const other = 'GBLDL6Z2AO7RT4LKQ6J7NY52KA3F6ACYO5F5T74AON3DZMAHN5MHKQFY'
const mux0 = 'MAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB5IG'
const muxMax = 'MAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB7777777777776NSK'
const hash = 'ab'.repeat(32)
const payment = { key: `${hash}/7`, ledger: 6217200, from: other, to: base, asset: 'native', amount: '1' }
const encoded = JSON.stringify([payment])
const header = 'key,ledger,from,to,asset,amount'
const line = Object.values(payment).join(',')
const id = ((BigInt(payment.ledger) << 32n) + (123n << 12n) + 8n).toString()
const op = {
  transaction_hash: hash,
  id,
  paging_token: id,
  type: 'payment',
  type_i: 1,
  transaction_successful: true,
  from: other,
  to: base,
  asset_type: 'native',
  amount: '0.0000001',
}
const page = (...records: unknown[]) => JSON.stringify({ _embedded: { records } })

describe('canonical JSON', () => {
  it('keeps empty exports, duplicates and exact amounts', () => {
    expect(parseRecords(' [] ')).toEqual([])
    const max = { ...payment, amount: '9223372036854775807', asset: `xLm:${other}`, from: muxMax, to: mux0 }
    expect(parseRecords(`\uFEFF${JSON.stringify([payment, max, max])}`)).toEqual([payment, max, max])
  })
  it.each([
    '',
    '  ',
    '[',
    'null',
    '{}',
    '[null]',
    JSON.stringify(payment),
    encoded.replace('6217200', '6217200.00000000000001'),
    encoded.replace('"amount":', '"amou\\u006et":"2","amount":'),
  ])('rejects malformed, ambiguous or rounded JSON %#', (text) => {
    expect(() => parseRecords(text)).toThrow()
  })
  it.each([
    { amount: 1 },
    { amount: '1.0' },
    { amount: '00' },
    { amount: '-1' },
    { amount: '9223372036854775808' },
    { amount: '1e3' },
    { ledger: '42' },
    { ledger: 0 },
    { ledger: 4294967296 },
    { key: hash },
    { key: `${hash}/01` },
    { key: `${hash.toUpperCase()}/1` },
    { key: `${hash}/100` },
    { from: `${base.slice(0, -1)}G` },
    { from: `${mux0.slice(0, -1)}H` },
    { to: undefined },
    { asset: 'XLM' },
    { asset: `usd:${muxMax}` },
    { asset: `1234567890123:${base}` },
    { asset: `USD:${base.toLowerCase()}` },
    { network: 'public' },
    { memo: 'hidden' },
  ])('rejects invalid fields at the correct record %#', (patch) => {
    expect(() => parseRecords(JSON.stringify([payment, { ...payment, ...patch }]))).toThrow(/Record 2/)
  })
})

describe('CSV', () => {
  it('maps quoted reordered fields and does not coerce large amounts', () => {
    const text = `\uFEFFamount,to,from,ledger,asset,key\r\n"9007199254740993",${base},${other},6217200,"native",${payment.key}\r\n`
    expect(parseRecords(text)).toEqual([{ ...payment, amount: '9007199254740993' }])
    expect(parseRecords([header, line, line].join('\n'))).toEqual([payment, payment])
  })
  it.each([
    `${header.replace('to', 'from')}\n${line}`,
    `${header}\n${line},`,
    `${header}\n${line.slice(0, -2)}`,
    `${header}\n${line.slice(0, -1)}"1`,
    `${header}\n${line}e3`,
    `${header}\n${line.replace('6217200', '6e6')}`,
  ])('rejects invalid CSV %#', (text) => {
    expect(() => parseRecords(text)).toThrow()
  })
})

describe('Horizon pages', () => {
  it('normalizes every bundled real Horizon operation to the independent payment export', () => {
    const raw = readFileSync(new URL('../fixtures/horizon.json', import.meta.url), 'utf8')
    const actual = readFileSync(new URL('../public/actual.json', import.meta.url), 'utf8')
    const normalized = parseRecords(`{"_embedded":{"records":${raw}}}`)
    expect(normalized).toHaveLength(1535)
    expect(normalized).toEqual(JSON.parse(actual))
  })
  it('uses one-based TOID positions and exact decimal scaling', () => {
    expect(parseRecords(page())).toEqual([])
    expect(parseRecords(page(op, { ...op, amount: '2.1' }, { ...op, amount: '3' }))).toEqual([
      payment,
      { ...payment, amount: '21000000' },
      { ...payment, amount: '30000000' },
    ])
  })
  it('rejects unsafe numeric IDs before JSON rounding can mask lost precision', () => {
    const unsafe = page(op).replace(`"id":"${id}"`, `"id":${id}`)
    expect(() => parseRecords(unsafe)).toThrow(/exact integers.*Horizon IDs/)
  })
  it('preserves muxed endpoints, zero and maximum IDs, credit issuer and int64 maximum', () => {
    const credit = {
      ...op,
      from: base,
      from_muxed: mux0,
      from_muxed_id: '0',
      to_muxed: muxMax,
      to_muxed_id: '18446744073709551615',
      asset_type: 'credit_alphanum12',
      asset_code: 'Token',
      asset_issuer: other,
      amount: '922337203685.4775807',
    }
    expect(parseRecords(page(credit))).toEqual([
      { ...payment, from: mux0, to: muxMax, asset: `Token:${other}`, amount: '9223372036854775807' },
    ])
  })
  it.each([
    { transaction_successful: false },
    { transaction_successful: 'true' },
    { transaction_successful: undefined },
    { type: 'path_payment_strict_send' },
    { type_i: 2 },
    { type: undefined },
    { network: 'public' },
    { _links: { self: { href: 'https://horizon.stellar.org/operations/1' } } },
    { id: 123 },
    { id: undefined },
    { id: (BigInt(id) - 8n).toString(), paging_token: undefined },
    { paging_token: '1' },
    { transaction_hash: undefined },
    { ledger: 1 },
    { source_account: base },
    { amount: 1 },
    { amount: '0.00000001' },
    { amount: '922337203685.4775808' },
    { amount: '0' },
    { asset_type: undefined },
    { asset_type: 'credit_alphanum4' },
    { asset_issuer: other },
    { to_muxed_id: '0' },
    { to_muxed: mux0, to_muxed_id: 0 },
    { to_muxed: muxMax, to_muxed_id: '0' },
    { from_muxed: mux0 },
  ])('rejects the entire mixed page for invalid or unsupported row %#', (patch) => {
    expect(() => parseRecords(page(op, { ...op, ...patch }))).toThrow(/Record 2/)
  })
})

describe('private inputs', () => {
  it('detects secret-shaped text even inside escaped JSON metadata', () => {
    const fake = `S${'A'.repeat(55)}`
    for (const text of [
      fake,
      `${header}\n${line.replace(base, fake)}`,
      page({ ...op, created_at: fake }).replace(fake, `\\u0053${fake.slice(1)}`),
    ]) {
      expect(() => parseRecords(text)).toThrow(/secret key/i)
      expect(() => parseRecords(text)).not.toThrow(fake)
    }
  })
  it('never includes raw parser diagnostics or field contents', () => {
    for (const text of [
      '[PRIVATE_DATA]',
      `${header}\nPRIVATE_DATA`,
      encoded.replace(base, 'PRIVATE_DATA'),
    ]) {
      expect(() => parseRecords(text)).toThrow()
      expect(() => parseRecords(text)).not.toThrow(/PRIVATE_DATA/)
    }
  })
})
