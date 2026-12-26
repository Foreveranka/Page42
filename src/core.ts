import { StrKey } from '@stellar/stellar-sdk/base'
import { trusted } from './trust.ts'
import type { Issue, Payment, Reference, Report } from './types.ts'

const paymentKey = /^[0-9a-f]{64}\/(0|[1-9][0-9]?)$/
const creditAsset = /^[a-zA-Z0-9]{1,12}:(G[A-Z2-7]{55})$/
const publicAddress = /^(?:G[A-Z2-7]{55}|M[A-Z2-7]{68})$/
const fields = ['key', 'ledger', 'from', 'to', 'asset', 'amount'] as const
const restore = 'Restore the complete, original Testnet reference and verify its ledger range.'
const reimport = 'Re-export the full range of successful classic payments and import it again.'

function issue(
  code: string,
  key: string,
  message: string,
  fix: string,
  details: Partial<Pick<Issue, 'field' | 'expected' | 'actual'>> = {},
): Issue {
  const severity = code === 'MISSING_TRANSACTION' || code === 'INVALID_REFERENCE' ? 'CRITICAL' : 'HIGH'
  return { code, severity, key, message, fix, ...details }
}

function validLedger(value: number): boolean {
  return Number.isSafeInteger(value) && value > 0 && value <= 0xffffffff
}

// Never execute input getters or consult inherited values for canonical data.
function data<T extends object, K extends keyof T>(object: T, key: K): T[K] {
  const descriptor = Object.getOwnPropertyDescriptor(object, key)
  if (!descriptor || !Object.hasOwn(descriptor, 'value')) throw new TypeError('Expected a data property')
  return descriptor.value
}

function arrayLength(rows: unknown[]): number {
  const length = data(rows, 'length')
  if (!Number.isSafeInteger(length) || length < 0 || length > 0xffffffff)
    throw new TypeError('Invalid length')
  return length
}

function validAddress(value: string, checked: Set<string>): boolean {
  if (value.length !== 56 && value.length !== 69) return false
  if (checked.has(value)) return true
  if (!publicAddress.test(value)) return false
  const valid = value.startsWith('G')
    ? StrKey.isValidEd25519PublicKey(value)
    : StrKey.isValidMed25519PublicKey(value)
  if (valid && checked.size < 4096) checked.add(value)
  return valid
}

function validField(field: keyof Payment, value: unknown, checked: Set<string>): boolean {
  if (field === 'ledger') return typeof value === 'number' && validLedger(value)
  if (typeof value !== 'string') return false
  if (field === 'key') return paymentKey.test(value)
  if (field === 'amount') {
    return /^(0|[1-9][0-9]{0,18})$/.test(value) && (value.length < 19 || value <= '9223372036854775807')
  }
  if (field === 'asset') {
    if (value === 'native') return true
    const issuer = creditAsset.exec(value)?.[1]
    return !!issuer && validAddress(issuer, checked)
  }
  return validAddress(value, checked)
}

// Validate the canonical input boundary even for callers bypassing the importer.
// A well-formed but different value (including zero stroops) is a discrepancy.
function readRow(input: unknown, index: number, checked: Set<string>): Payment | Issue[] {
  const label = `row ${index + 1}`
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return [issue('INVALID_INPUT', label, 'Expected a payment record.', reimport)]
  }
  const source = input as Record<string, unknown>
  const row: Partial<Record<keyof Payment, unknown>> = Object.create(null)
  for (const field of fields) {
    const descriptor = Object.getOwnPropertyDescriptor(source, field)
    if (descriptor && Object.hasOwn(descriptor, 'value')) row[field] = descriptor.value
  }
  const problems: Issue[] = []
  const key = typeof row.key === 'string' && paymentKey.test(row.key) ? row.key : label
  for (const field of fields) {
    const value = row[field]
    if (!Object.hasOwn(row, field) || value == null || value === '') {
      problems.push(
        issue('MISSING_REQUIRED_FIELD', key, `Missing ${field} in ${label}.`, reimport, { field }),
      )
    } else if (field === 'amount' && typeof value === 'number') {
      problems.push(
        issue(
          'PRECISION_LOSS',
          key,
          'Numeric amounts cannot establish exact stroop precision.',
          'Export integer stroops as strings before parsing JSON.',
          { field },
        ),
      )
    } else if (!validField(field, value, checked)) {
      problems.push(
        issue(
          'INVALID_INPUT',
          key,
          `Invalid ${field} in ${label}.`,
          field === 'key'
            ? 'Use lowercase outer transaction hash / zero-based operation index without spaces.'
            : 'Use canonical payment fields and public addresses only.',
          { field },
        ),
      )
    }
  }
  // Some processors retain Horizon metadata alongside the canonical fields.
  // Ignore local IDs but never certify an explicitly conflicting scope.
  if ('network' in source && data(source, 'network') !== 'testnet') {
    problems.push(
      issue(
        'NETWORK_MISMATCH',
        key,
        'The record is not marked as Testnet.',
        'Export only Testnet records.',
        { field: 'network', expected: 'testnet' },
      ),
    )
  }
  if (
    ('type_i' in source && data(source, 'type_i') !== 1) ||
    ('type' in source && data(source, 'type') !== 'payment') ||
    ('operationType' in source && data(source, 'operationType') !== 'payment')
  ) {
    problems.push(
      issue('UNSUPPORTED_OPERATION', key, 'Only classic payment operations are supported.', reimport),
    )
  }
  if (
    ('transaction_successful' in source && data(source, 'transaction_successful') !== true) ||
    ('successful' in source && data(source, 'successful') !== true)
  ) {
    problems.push(issue('FAILED_TRANSACTION_INCLUDED', key, 'The success flag is not true.', reimport))
  }
  return problems.length ? problems : (row as Payment)
}

function account(address: string) {
  if (!address.startsWith('M') || !StrKey.isValidMed25519PublicKey(address)) {
    return { base: address, id: undefined }
  }
  const bytes = StrKey.decodeMed25519PublicKey(address)
  const base = StrKey.encodeEd25519PublicKey(bytes.subarray(0, 32))
  const id = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getBigUint64(32)
  return { base, id }
}

// Count every finding independently of the retained prefix. The cap must never
// hide a mismatch from the verdict, match count or input error classification.
class Findings {
  readonly entries: Issue[] = []
  total = 0
  unsupportedOnly = true

  constructor(readonly limit: number) {}

  push(entry: Issue) {
    this.total++
    if (entry.code !== 'UNSUPPORTED_OPERATION' && entry.code !== 'NETWORK_MISMATCH') {
      this.unsupportedOnly = false
    }
    if (this.entries.length < this.limit) this.entries.push(entry)
  }

  write(report: Report) {
    report.issues = this.entries
    if (this.total > this.entries.length) {
      report.truncated = true
      report.totalIssues = this.total
    }
  }
}

function compareFields(expected: Payment, actual: Payment, issues: Findings) {
  const { key } = expected
  function mismatch(field: keyof Payment, code: string, message: string, fix: string) {
    issues.push(
      issue(code, key, message, fix, {
        field,
        expected: String(expected[field]),
        actual: String(actual[field]),
      }),
    )
  }
  if (expected.ledger !== actual.ledger) {
    mismatch(
      'ledger',
      'INCORRECT_LEDGER',
      'Payment recorded against a different ledger.',
      'Check the ledger sequence and the exclusive end of the export range.',
    )
  }
  if (expected.amount !== actual.amount) {
    mismatch(
      'amount',
      'INCORRECT_AMOUNT',
      'The credited amount differs in stroops.',
      'Reconcile integer stroops without floating-point conversion.',
    )
  }
  if (expected.asset !== actual.asset) {
    const [code, issuer] = expected.asset.split(':')
    const [otherCode, otherIssuer, overflow] = actual.asset.split(':')
    if (code !== otherCode || !issuer || !otherIssuer || overflow !== undefined) {
      mismatch(
        'asset',
        'INCORRECT_ASSET',
        'The asset code or asset type differs.',
        'Keep native XLM distinct from issued assets and preserve asset code case.',
      )
    }
    if (issuer && otherIssuer && issuer !== otherIssuer) {
      mismatch(
        'asset',
        'INCORRECT_ISSUER',
        'The asset has a different issuer.',
        'Identify credit assets by both code and issuing account.',
      )
    }
  }
  for (const field of ['from', 'to'] as const) {
    if (expected[field] === actual[field]) continue
    const left = account(expected[field])
    const right = account(actual[field])
    if (left.base === right.base) {
      const lost = right.id === undefined
      mismatch(
        field,
        lost ? 'MUXED_ID_LOSS' : 'INCORRECT_MUXED_ID',
        `Same base account, but ${field} ID differs (expected ${left.id ?? 'none'}, got ${right.id ?? 'none'}).`,
        'Preserve the complete M address and its unsigned 64-bit ID.',
      )
    } else {
      mismatch(
        field,
        field === 'from' ? 'INCORRECT_SOURCE' : 'INCORRECT_DESTINATION',
        field === 'from' ? 'The payment source differs.' : 'The payment recipient differs.',
        'Check the operation-level account, including its muxed address.',
      )
    }
  }
}

function describe(row: Payment) {
  return `Ledger ${row.ledger}: ${row.amount} stroops of ${row.asset} from ${row.from} to ${row.to}`
}

// Only correlate a unique missing/extra pair. Identical sibling operations
// are legal, so a payload match alone must never establish payment identity.
function signature(row: Payment) {
  return JSON.stringify([row.key.slice(0, 64), row.ledger, row.from, row.to, row.asset, row.amount])
}

function remember(map: Map<string, Payment | null>, row: Payment) {
  const id = signature(row)
  map.set(id, map.has(id) ? null : row)
}

function compare(
  expected: Map<string, Payment>,
  actual: Iterable<Payment>,
  report: Report,
  issues: Findings,
) {
  const seen = new Map<string, number>()
  // Only reference hashes can contribute to missing transactions or index
  // hints. Do not retain hashes or payload signatures for unrelated exports.
  const transactions = new Map<string, boolean>()
  for (const key of expected.keys()) transactions.set(key.slice(0, 64), false)
  const extra = new Map<string, Payment | null>()
  const missing = new Map<string, Payment | null>()
  const mismatched = new Set<string>()
  for (const row of actual) {
    const { key } = row
    const hash = key.slice(0, 64)
    const known = transactions.has(hash)
    if (known) transactions.set(hash, true)
    const count = (seen.get(key) ?? 0) + 1
    seen.set(key, count)
    if (count > 1) {
      issues.push(
        issue(
          'DUPLICATE_PAYMENT',
          key,
          `Occurrence ${count} may double-count this operation.`,
          'Deduplicate retries by network, outer transaction hash and operation index.',
          { field: 'key', expected: '1', actual: String(count) },
        ),
      )
    }
    const payment = expected.get(key)
    if (!payment) {
      // A conflicting retry can make a different key's index hint ambiguous.
      if (known) remember(extra, row)
      if (count === 1) {
        issues.push(
          issue(
            'EXTRA_PAYMENT',
            key,
            'No payment with this key exists in the reference.',
            'Check the network, ledger range, outer hash, operation index and success filter.',
            { field: 'key', expected: 'absent', actual: describe(row) },
          ),
        )
      }
      continue
    }
    const before = issues.total
    compareFields(payment, row, issues)
    if (issues.total !== before) mismatched.add(key)
  }

  for (const [key, row] of expected) {
    if (seen.has(key)) {
      if (seen.get(key) === 1 && !mismatched.has(key)) report.matched++
      continue
    }
    const hash = key.slice(0, 64)
    if (!transactions.get(hash)) {
      transactions.set(hash, true)
      issues.push(
        issue(
          'MISSING_TRANSACTION',
          key,
          `No payments found for outer transaction ${hash}.`,
          'Check pagination and fee-bump outer hash handling.',
          { field: 'key', expected: hash, actual: 'absent' },
        ),
      )
    }
    issues.push(
      issue('MISSING_PAYMENT', key, 'Expected payment is absent from the export.', reimport, {
        field: 'key',
        expected: describe(row),
        actual: 'absent',
      }),
    )
    if (extra.size) remember(missing, row)
  }
  for (const [id, left] of missing) {
    const right = extra.get(id)
    if (left && right && seen.get(right.key) === 1) {
      issues.push(
        issue(
          'INCORRECT_OPERATION_INDEX',
          right.key,
          'A missing payment in this transaction has identical fields at a different index.',
          'Count all operations from zero before filtering for payments.',
          { field: 'key', expected: left.key, actual: right.key },
        ),
      )
    }
  }
  report.status = issues.total ? 'FAIL' : 'PASS'
}

/**
 * Verify against the pinned Testnet snapshot on every call. An optional
 * nonnegative maxIssues bounds retained details only. Omit it for a full report.
 */
export function verifyPayments(
  ref: Reference,
  actual: Payment[],
  options: { maxIssues?: number } = {},
): Report {
  const limit = options.maxIssues ?? Number.MAX_SAFE_INTEGER
  const report = reconcile(ref, actual, true, limit)
  // Reference and non-array errors return early with one diagnostic.
  if (limit === 0 && report.issues.length) {
    report.totalIssues = report.issues.length
    report.truncated = true
    report.issues = []
  }
  return report
}

/**
 * Compare canonical rows AFTER the caller verifies reference provenance and
 * completeness. This checks structure, scope and values only. A PASS here
 * cannot authenticate the reference. Use verifyPayments for the fixed fixture.
 */
export function compareRows(reference: Reference, actual: unknown): Report {
  return reconcile(reference, actual, false, Number.MAX_SAFE_INTEGER)
}

function reconcile(ref: Reference, actual: unknown, pinned: boolean, limit: number): Report {
  const report: Report = { status: 'INCONCLUSIVE', issues: [], matched: 0, expected: 0, actual: 0 }
  const expected = new Map<string, Payment>()
  const checked = new Set<string>()
  let candidate: unknown[] | undefined
  try {
    if (Array.isArray(actual)) {
      report.actual = arrayLength(actual)
      candidate = actual
    }
  } catch {
    // A revoked proxy is unreadable. Reference errors still take precedence.
  }

  try {
    const rows = data(ref, 'rows')
    if (Array.isArray(rows)) report.expected = arrayLength(rows)
    const network = data(ref, 'network')
    const start = data(ref, 'start')
    const end = data(ref, 'end')
    const hash = data(ref, 'hash')
    if (
      !Array.isArray(rows) ||
      !network ||
      typeof hash !== 'string' ||
      !validLedger(start) ||
      !Number.isSafeInteger(end) ||
      end <= start ||
      end > 0x100000000
    ) {
      report.issues.push(issue('INVALID_REFERENCE', '', 'Invalid reference or ledger range.', restore))
      return report
    }
    if (network !== 'testnet') {
      report.status = 'UNSUPPORTED'
      report.issues.push(
        issue('NETWORK_MISMATCH', '', 'Only Stellar Testnet is supported.', restore, {
          field: 'network',
          expected: 'testnet',
        }),
      )
      return report
    }
    if (!report.expected) {
      report.issues.push(
        issue('INCOMPLETE_REFERENCE', '', 'An empty reference cannot establish coverage.', restore),
      )
      return report
    }
    for (let i = 0; i < report.expected; i++) {
      const row = readRow(data(rows, i), i, checked)
      if (
        Array.isArray(row) ||
        row.amount === '0' ||
        row.ledger < start ||
        row.ledger >= end ||
        expected.has(row.key)
      ) {
        report.issues.push(
          issue(
            'INVALID_REFERENCE',
            '',
            `Invalid, duplicate or out-of-range reference row ${i + 1}.`,
            restore,
          ),
        )
        return report
      }
      expected.set(row.key, row)
    }
    if (pinned && trusted({ network, start, end, hash, rows: Array.from(expected.values()) }) !== true) {
      report.issues.push(
        issue('INVALID_REFERENCE', '', 'Reference does not match the trusted snapshot.', restore),
      )
      return report
    }
  } catch {
    report.issues.push(issue('UNVERIFIABLE', '', 'Reference integrity could not be checked.', restore))
    return report
  }

  if (!candidate || !Number.isSafeInteger(limit) || limit < 0) {
    report.status = 'ERROR'
    report.issues.push(
      issue(
        'INVALID_INPUT',
        '',
        candidate ? 'Invalid issue limit.' : 'Expected an array of payments.',
        reimport,
      ),
    )
    return report
  }

  const errors = new Findings(limit)
  const differences = new Findings(limit)
  // Consume each own array slot once. Never call candidate-supplied entries,
  // iterators or getters, and never reread an input after validating it.
  function* validatedRows(rows: unknown[]) {
    for (let i = 0; i < report.actual; i++) {
      const row = readRow(data(rows, i), i, checked)
      if (Array.isArray(row)) {
        for (const error of row) errors.push(error)
      } else if (!errors.total) yield row
    }
  }
  try {
    compare(expected, validatedRows(candidate), report, differences)
  } catch {
    errors.push(issue('INVALID_INPUT', '', 'Expected readable payment records without gaps.', reimport))
  }
  if (errors.total) {
    errors.write(report)
    report.matched = 0
    report.status = errors.unsupportedOnly ? 'UNSUPPORTED' : 'ERROR'
    return report
  }
  differences.write(report)
  for (const [index, entry] of report.issues.entries()) {
    const row = expected.get(entry.key)
    entry.id = `P42-${index + 1}`
    entry.transactionHash = entry.key.slice(0, 64)
    entry.operationIndex = Number(entry.key.slice(65))
    entry.confidence = entry.code === 'INCORRECT_OPERATION_INDEX' ? 'inferred' : 'direct'
    if (row) {
      entry.ledger = row.ledger
      entry.asset = row.asset
    }
  }
  return report
}
