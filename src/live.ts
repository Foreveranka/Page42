import { readProvider } from './response.ts'
import { Networks, StrKey } from '@stellar/stellar-sdk/base'
import { decodeLedger, forEachTransaction, check } from './ledger.ts'
import { fixed } from '../examples/fixed.ts'
import type { Payment, Reference, Report } from './types.ts'
import type { HorizonPayment } from './sdk.ts'
import { compareRows } from './core.ts'
import { parseRecords } from './import.ts'

export const rpc = 'https://soroban-testnet.stellar.org'
export const horizon = 'https://horizon-testnet.stellar.org'
export interface Scope {
  account?: string
  asset?: string
  transaction?: string
}
export interface Query extends Scope {
  start?: number
  end?: number
}
export interface Capture {
  reference: Reference
  candidate: Payment[]
  evidence: {
    source: string
    candidate: string
    network: string
    fetchedAt: string
    firstParent: string
    ledgers: string[]
    transactions: number
    successful: number
    operations: number
    requests: number
    pages: number
    protocol: number
    integrity: string
    limitations: string
    coverage: string
    excluded: string
  }
}
const hash = /^[a-f0-9]{64}$/
const verified = new WeakSet<Capture>()
export async function capture(
  query: Query = {},
  request: typeof fetch = fetch,
  progress = (s: string) => {
    void s
  },
): Promise<Capture> {
  let requests = 0
  async function json(url: string, body?: object) {
    requests++
    const res = await request(url, {
      method: body ? 'POST' : 'GET',
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
      cache: 'no-store',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(18000),
      redirect: 'error',
    })
    check(res.ok, res.status === 429 ? 'RATE_LIMIT' : `Provider HTTP ${res.status}`)
    const raw = await readProvider(res)
    return JSON.parse(raw)
  }
  async function call(method: string, params?: object) {
    const response = await json(rpc, { jsonrpc: '2.0', id: 1, method, params })
    check(
      response.id === 1 && response.jsonrpc === '2.0' && !response.error && response.result,
      'RPC unavailable · ' + method,
    )
    return response.result
  }
  progress('Checking network and retention')
  const [net, health, root] = await Promise.all([
    call('getNetwork'),
    call('getHealth'),
    json(horizon + '/'),
  ])
  check(
    net.passphrase === Networks.TESTNET && root.network_passphrase === Networks.TESTNET,
    'NETWORK_MISMATCH',
  )
  check(net.protocolVersion === 30, 'UNSUPPORTED_PROTOCOL')
  check(
    health.status === 'healthy' &&
      [
        health.latestLedger,
        health.oldestLedger,
        root.history_latest_ledger,
        root.history_elder_ledger,
      ].every(Number.isSafeInteger),
    'Provider unavailable',
  )
  const latest = Math.min(health.latestLedger, root.history_latest_ledger)
  const end = query.end ?? latest - 2
  const start = query.start ?? end - 10
  check(
    Number.isSafeInteger(end) &&
      Number.isSafeInteger(start) &&
      start > 1 &&
      end > start &&
      end - start <= 30,
    'Use 1–30 ledgers. End is exclusive.',
  )
  check(
    start >= health.oldestLedger && start - 1 >= root.history_elder_ledger && end - 1 <= latest,
    `Outside retained history. Choose recent ledgers through ${latest}.`,
  )
  const [before, last] = await Promise.all([
    json(horizon + '/ledgers/' + (start - 1)),
    json(horizon + '/ledgers/' + (end - 1)),
  ])
  check(
    before.sequence === start - 1 &&
      last.sequence === end - 1 &&
      hash.test(before.hash) &&
      hash.test(last.hash),
    'Missing Horizon anchors',
  )
  let previous = before.hash
  const rows: Payment[] = [],
    ledgers: string[] = [],
    seen = new Set<string>()
  let operations = 0,
    successful = 0
  for (let n = start; n < end; ) {
    progress(`Checking ledger ${n} of ${end - 1}`)
    const limit = Math.min(5, end - n)
    const batch = await call('getLedgers', { startLedger: n, pagination: { limit } })
    check(Array.isArray(batch.ledgers) && batch.ledgers.length === limit, 'INCOMPLETE_REFERENCE')
    for (const raw of batch.ledgers) {
      const decoded = decodeLedger(raw, n, previous)
      forEachTransaction(decoded, n, seen, (item, _order, p, payments) => {
        operations += item.tx.operations.length
        if (['txSuccess', 'txFeeBumpInnerSuccess'].includes(p.result.result.result.type)) successful++
        rows.push(...payments)
      })
      previous = decoded.hash
      ledgers.push(previous)
      n++
    }
  }
  check(previous === last.hash, 'Horizon and RPC end hashes disagree')
  check(rows.length > 0, 'No classic payments found. Choose another window.')
  let cursor = BigInt(start) << 32n
  const ops: HorizonPayment[] = []
  let pages = 0
  while (true) {
    check(++pages <= 20, 'Horizon page budget exceeded. Shorten the interval.')
    progress('Reading Horizon page ' + pages)
    const page = await json(horizon + '/payments?order=asc&limit=200&cursor=' + cursor)
    const records = page?._embedded?.records
    check(Array.isArray(records) && records.length <= 200, 'Invalid Horizon page')
    for (const op of records) {
      check(
        typeof op?.id === 'string' &&
          /^\d+$/.test(op.id) &&
          BigInt(op.id) > cursor &&
          op.paging_token === op.id,
        'Non-increasing or invalid Horizon cursor',
      )
      cursor = BigInt(op.id)
      if (Number(cursor >> 32n) >= end) continue
      check(
        typeof op.type === 'string' && typeof op.transaction_successful === 'boolean',
        'Malformed Horizon operation',
      )
      if (op.type === 'payment' && op.transaction_successful) ops.push(op)
    }
    if (Number(cursor >> 32n) >= end || records.length < 200) break
  }
  const result: Capture = {
    reference: { network: 'testnet', start, end, hash: previous, rows },
    candidate: fixed(ops),
    evidence: {
      source: rpc,
      candidate: horizon,
      network: 'testnet',
      fetchedAt: new Date().toISOString(),
      firstParent: before.hash,
      ledgers,
      transactions: seen.size,
      successful,
      operations,
      requests,
      pages,
      protocol: net.protocolVersion,
      integrity: 'Linked headers and transaction sets/results checked, with Horizon boundary hashes.',
      limitations: 'Shared network and provider trust. No consensus, attribution or customer settlement verification.',
      coverage:
        'Continuous protocol 30 XDR and Horizon boundary hashes. Successful classic payment operations only.',
      excluded: 'Path payments, Soroban events, account merges, memos and customer credits.',
    },
  }
  for (const list of [rows, result.candidate]) {
    for (const row of list) Object.freeze(row)
    Object.freeze(list)
  }
  Object.freeze(ledgers)
  Object.freeze(result.reference)
  Object.freeze(result.evidence)
  verified.add(result)
  return Object.freeze(result)
}

export type Mode = 'horizon' | 'drop' | 'file'
export function reconcile(data: Capture, scope: Scope = {}, mode: Mode = 'horizon', input?: string) {
  check(verified.has(data), 'Use a fresh verified capture')
  const { account, asset, transaction } = scope
  if (mode === 'file')
    check(input !== undefined && new TextEncoder().encode(input).length <= 2000000, 'Use a file up to 2 MB')
  if (account)
    check(
      StrKey.isValidEd25519PublicKey(account) || StrKey.isValidMed25519PublicKey(account),
      'Use an exact G or M address',
    )
  if (asset)
    check(
      asset === 'native' ||
        (/^[a-zA-Z0-9]{1,12}:G[A-Z2-7]{55}$/.test(asset) &&
          StrKey.isValidEd25519PublicKey(asset.split(':')[1])),
      'Use native or CODE:ISSUER',
    )
  if (transaction) check(hash.test(transaction), 'Use a 64-character lowercase transaction hash')
  const accepts = (p: Payment) =>
    (!account || p.to === account || p.from === account) &&
    (!asset || p.asset === asset) &&
    (!transaction || p.key.split('/')[0] === transaction)
  const rows = data.reference.rows.filter(accepts)
  check(rows.length, 'No reference payments for this scope')
  const reference = { ...data.reference, rows }
  let actual = data.candidate.filter(accepts)
  let removed: string | undefined
  if (mode === 'file') {
    actual = parseRecords(input ?? '')
    check(
      actual.every((p) => p.ledger >= reference.start && p.ledger < reference.end && accepts(p)),
      'Export includes rows outside the selected scope',
    )
  } else if (mode === 'drop') {
    check(
      compareRows(reference, actual).status === 'PASS',
      'Resolve the source discrepancy before simulating a missing transaction',
    )
    const groups = new Map<string, number>()
    for (const p of actual) {
      const h = p.key.split('/')[0]
      groups.set(h, (groups.get(h) ?? 0) + 1)
    }
    removed = [...groups].sort((a, b) => b[1] - a[1])[0][0]
    actual = actual.filter((p) => p.key.split('/')[0] !== removed)
  } else check(mode === 'horizon', 'Unknown source')
  const report: Report = compareRows(reference, actual)
  return {
    report,
    mode,
    removed,
    scope: { account, asset, transaction },
    start: reference.start,
    end: reference.end,
    evidence: data.evidence,
    rows,
    actual,
  }
}
