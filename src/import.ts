import Papa from 'papaparse'
import type { Payment } from './types.ts'

type Row = Record<string, unknown>
const columns = ['key', 'ledger', 'from', 'to', 'asset', 'amount']
const maxInt64 = 9223372036854775807n
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

class InputError extends Error {}

function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new InputError(message)
}

function object(value: unknown): value is Row {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function rejectSecrets(text: string) {
  check(
    !/(?:^|[^A-Z2-7])S[A-Z2-7]{55}(?![A-Z2-7])/i.test(text),
    'Possible Stellar secret key detected. Remove all private keys before importing.',
  )
}

// Stellar StrKey encodes version + public key [+ big-endian uint64] + LE CRC16-XModem.
function decode(value: string): Uint8Array | undefined {
  if (value.length !== 56 && value.length !== 69) return
  const bytes = new Uint8Array(value.length === 56 ? 35 : 43)
  let bits = 0,
    buffer = 0,
    offset = 0
  for (const char of value) {
    const digit = alphabet.indexOf(char)
    if (digit < 0) return
    buffer = (buffer << 5) | digit
    bits += 5
    if (bits >= 8) {
      bits -= 8
      bytes[offset++] = buffer >>> bits
    }
  }
  if (buffer & ((1 << bits) - 1) || bytes[0] !== (bytes.length === 35 ? 48 : 96)) return
  let crc = 0
  for (const byte of bytes.subarray(0, -2)) {
    crc ^= byte << 8
    for (let i = 0; i < 8; i++) crc = ((crc << 1) ^ (crc & 0x8000 ? 0x1021 : 0)) & 0xffff
  }
  if (bytes.at(-2) === (crc & 255) && bytes.at(-1) === crc >> 8) return bytes
}

function account(value: unknown, field: string, baseOnly = false): string {
  check(
    typeof value === 'string' && (!baseOnly || value.startsWith('G')) && decode(value),
    `Invalid ${field}. Use a checksummed Stellar ${baseOnly ? 'G address.' : 'G or M address.'}`,
  )
  return value
}

function canonical(row: Row): Payment {
  check(
    Object.keys(row).length === columns.length && columns.every((k) => Object.hasOwn(row, k)),
    'Expected exactly key, ledger, from, to, asset, amount.',
  )
  const { key, ledger, asset, amount } = row
  check(
    typeof key === 'string' && /^[a-f0-9]{64}\/(?:0|[1-9]\d?)$/.test(key),
    'Use a lowercase outer transaction hash followed by / and operation index 0–99.',
  )
  check(
    typeof ledger === 'number' && Number.isInteger(ledger) && ledger > 0 && ledger <= 0xffffffff,
    'Use a positive 32-bit integer for ledger.',
  )
  check(typeof asset === 'string', 'Use native or CODE:issuer for asset.')
  if (asset !== 'native') {
    const match = /^([a-zA-Z0-9]{1,12}):(.+)$/.exec(asset)
    check(match, 'Use native or CODE:issuer for asset.')
    account(match[2], 'asset issuer', true)
  }
  check(
    typeof amount === 'string' && /^[1-9]\d{0,18}$/.test(amount) && BigInt(amount) <= maxInt64,
    'Use a positive integer string in stroops for amount (maximum 9223372036854775807).',
  )
  return { key, ledger, from: account(row.from, 'from'), to: account(row.to, 'to'), asset, amount }
}

function endpoint(row: Row, field: 'from' | 'to'): string {
  const base = account(row[field], field, true)
  const mux = row[`${field}_muxed`]
  const id = row[`${field}_muxed_id`]
  if (mux === undefined && id === undefined) return base
  const bytes = typeof mux === 'string' && mux.startsWith('M') && decode(mux)
  check(
    bytes &&
      typeof mux === 'string' &&
      decode(base)
        ?.subarray(1, 33)
        .every((b, i) => bytes[i + 1] === b),
    `Missing or inconsistent ${field}_muxed address.`,
  )
  check(
    id === undefined || id === new DataView(bytes.buffer).getBigUint64(33).toString(),
    'Use a string muxed ID matching the M address.',
  )
  return mux
}

const horizonFields = new Set([
  '_links',
  'id',
  'paging_token',
  'transaction_successful',
  'source_account',
  'source_account_muxed',
  'source_account_muxed_id',
  'type',
  'type_i',
  'created_at',
  'transaction_hash',
  'asset_type',
  'asset_code',
  'asset_issuer',
  'from',
  'to',
  'from_muxed',
  'from_muxed_id',
  'to_muxed',
  'to_muxed_id',
  'amount',
  'network',
  'ledger',
])

function testnet(row: Row) {
  check(row.network === undefined || row.network === 'testnet', 'Only Testnet records are supported.')
  if (row._links === undefined) return
  check(object(row._links), 'Invalid Horizon links.')
  for (const link of Object.values(row._links)) {
    check(
      object(link) &&
        typeof link.href === 'string' &&
        /^https:\/\/horizon-testnet\.stellar\.org\//.test(link.href),
      'Expected Horizon Testnet links.',
    )
  }
}

function horizon(row: Row): Payment {
  testnet(row)
  check(
    row.type === 'payment' &&
      (row.type_i === undefined || row.type_i === 1) &&
      row.transaction_successful === true,
    'Include only successful classic Horizon payment operations.',
  )
  check(
    Object.keys(row).every((k) => horizonFields.has(k)),
    'Unexpected Horizon payment fields.',
  )
  check(
    typeof row.id === 'string' &&
      /^[1-9]\d{0,18}$/.test(row.id) &&
      (row.paging_token === undefined || row.paging_token === row.id),
    'Expected a Horizon operation ID string matching the paging token.',
  )
  // Horizon TOID packs ledger:32, transaction:20 and one-based operation:12.
  const id = BigInt(row.id)
  const ledger = Number(id >> 32n)
  const index = Number(id & 4095n) - 1
  check(
    id <= maxInt64 &&
      (id & 0xfffff000n) !== 0n &&
      index >= 0 &&
      index < 100 &&
      (row.ledger === undefined || row.ledger === ledger),
    'Invalid Horizon operation ID or ledger.',
  )
  check(typeof row.transaction_hash === 'string', 'Missing Horizon transaction hash.')
  const from = endpoint(row, 'from')
  check(
    (row.source_account === undefined || row.source_account === row.from) &&
      (row.source_account_muxed === undefined || row.source_account_muxed === row.from_muxed) &&
      (row.source_account_muxed_id === undefined || row.source_account_muxed_id === row.from_muxed_id),
    'Inconsistent Horizon source account.',
  )
  const to = endpoint(row, 'to')
  let asset = 'native'
  if (row.asset_type === 'native') {
    check(
      row.asset_code === undefined && row.asset_issuer === undefined,
      'Native payments cannot include a code or issuer.',
    )
  } else {
    check(
      typeof row.asset_code === 'string' &&
        typeof row.asset_issuer === 'string' &&
        row.asset_type === (row.asset_code.length <= 4 ? 'credit_alphanum4' : 'credit_alphanum12'),
      'Expected a Horizon credit asset with matching type, code and issuer.',
    )
    asset = `${row.asset_code}:${row.asset_issuer}`
  }
  check(
    typeof row.amount === 'string' && /^(0|[1-9]\d{0,11})(\.\d{1,7})?$/.test(row.amount),
    'Use a Horizon decimal amount string with up to seven fractional digits.',
  )
  const [units, fraction = ''] = row.amount.split('.')
  const amount = BigInt(units + fraction.padEnd(7, '0')).toString()
  return canonical({ key: `${row.transaction_hash}/${index}`, ledger, from, to, asset, amount })
}

function records(rows: unknown[], convert: (row: Row) => Payment) {
  return rows.map((value, i) => {
    try {
      check(object(value), 'Expected a payment object.')
      return convert(value)
    } catch (error) {
      if (error instanceof InputError) throw new InputError(`Record ${i + 1}: ${error.message}`)
      throw error
    }
  })
}

function json(text: string) {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new InputError('Invalid JSON. Check quotes, commas and closing brackets.')
  }
  // Inspect valid tokens before trusting JSON.parse's last-key-wins and rounded numbers.
  const stack: Set<string>[] = []
  for (const token of text.matchAll(/"(?:[^"\\]|\\.)*"\s*:?|[{}]|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g)) {
    const raw = token[0]
    if (raw === '{') stack.push(new Set())
    else if (raw === '}') stack.pop()
    else if (raw.startsWith('"')) {
      const key = raw.endsWith(':')
      if (!key && !raw.includes('\\')) continue
      const decoded: string = JSON.parse(key ? raw.slice(0, -1) : raw)
      rejectSecrets(decoded)
      if (key) {
        const keys = stack.at(-1)
        check(keys && !keys.has(decoded), 'Duplicate JSON field. Keep one value per field.')
        keys.add(decoded)
      }
    } else {
      check(
        /^\d+$/.test(raw) && Number.isSafeInteger(Number(raw)),
        'Use exact integers for numeric fields and strings for amounts and Horizon IDs.',
      )
    }
  }
  if (Array.isArray(data)) return records(data, canonical)
  check(
    object(data) &&
      object(data._embedded) &&
      Array.isArray(data._embedded.records) &&
      Object.keys(data).every((k) => ['_embedded', '_links', 'network'].includes(k)) &&
      Object.keys(data._embedded).length === 1,
    'Expected a payment array or a Horizon page with _embedded.records.',
  )
  testnet(data)
  return records(data._embedded.records, horizon)
}

function csv(text: string) {
  const result = Papa.parse<string[]>(text.replace(/(?:\r\n|\n|\r)$/, ''), {
    delimiter: ',',
    header: false,
    dynamicTyping: false,
  })
  check(!result.errors.length, 'Malformed CSV. Check quotes and separators.')
  const [header, ...rows] = result.data
  check(
    header?.length === columns.length && columns.every((k) => header.includes(k)),
    'CSV requires exactly these headers: key, ledger, from, to, asset, amount.',
  )
  return records(
    rows.map((fields, i) => {
      check(fields.length === header.length, `Record ${i + 1}: Expected six CSV fields.`)
      const row: Row = Object.fromEntries(header.map((k, j) => [k, fields[j]]))
      if (typeof row.ledger === 'string' && /^[1-9]\d{0,9}$/.test(row.ledger))
        row.ledger = Number(row.ledger)
      return row
    }),
    canonical,
  )
}

/**
 * Import canonical arrays, canonical CSV or a Horizon _embedded.records page.
 * Keep duplicates and order for verification. Network labels and links can
 * contradict Testnet, but only the verifier can check the actual reference.
 */
export function parseRecords(text: string): Payment[] {
  try {
    check(typeof text === 'string' && text.trim(), 'Paste a payment array, CSV or Horizon page.')
    rejectSecrets(text)
    const input = text.replace(/^\uFEFF/, '')
    return /^\s*[[{]/.test(input) ? json(input) : csv(input)
  } catch (error) {
    if (error instanceof InputError) throw error
    throw new InputError('Could not read payments. Check the file format and size.')
  }
}
