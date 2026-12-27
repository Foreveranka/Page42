import { sha256 } from '@noble/hashes/sha2.js'
import { bytesToHex } from '@noble/hashes/utils.js'
import { fixed } from '../examples/fixed.ts'
import { readArchive } from './archive.ts'
import { check } from './ledger.ts'
import { reconcile } from './live.ts'
import { readProvider } from './response.ts'
import type { HorizonPayment } from './sdk.ts'
import type { Payment } from './types.ts'

export const recording = '8f331a9fb9120eb08f1e9a359e6d5f6b909d6a86e6e6f20ff5a0b90afec64d21'
export const history = '61e0cfed2a73a2367c8aeab9da40cad3dbb440ef0b4b1dcc341648456c078c6c'
export const account = 'GCZC3VUBR5SJSBTC5LNOBCL6YXEHORPVN3NWYT4MSBTJJ25VYM2X66YU'
export const start = 6463816,
  end = 6463826
const missing = 'c41c04eb09ef0225dfa42000de5368bf4f8a636eec15987a388e77115e6bec06/0'
const duplicate = '4edccedfe16a34d6883cb3a68dba615f6dc985cb0a771ae98c9696eac1980530/0'

function totals(rows: Payment[]) {
  const sums = new Map<string, bigint>()
  for (const p of rows) sums.set(p.asset, (sums.get(p.asset) ?? 0n) + BigInt(p.amount))
  return [...sums]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([asset, amount]) => [asset, amount.toString()])
}

export async function replay37(tape: Uint8Array, wallet: Uint8Array) {
  check(bytesToHex(sha256(tape)) === recording, 'Unexpected ledger recording')
  check(bytesToHex(sha256(wallet)) === history, 'Unexpected wallet history')
  const stream = new Blob([new Uint8Array(tape)]).stream().pipeThrough(new DecompressionStream('gzip'))
  const { data, retrieved } = await readArchive(await readProvider(new Response(stream), 96 * 1024 * 1024))
  check(data.reference.start === start && data.reference.end === end, 'Ledger window changed')
  const original = reconcile(data)
  const lost = original.actual.find((p) => p.key === missing)
  const repeated = original.actual.find((p) => p.key === duplicate)
  check(
    original.report.status === 'PASS' &&
      lost &&
      repeated &&
      lost.to !== repeated.to &&
      lost.asset === repeated.asset &&
      lost.amount === repeated.amount,
    'Missing control pair',
  )
  const swapped = original.actual.map((p) => (p === lost ? repeated : p))
  const test = (rows: Payment[]) => reconcile(data, {}, 'file', JSON.stringify(rows)).report
  const global = {
    clean: original.report,
    broken: test(swapped),
    restored: test(original.actual),
    before: totals(original.actual),
    after: totals(swapped),
    lost,
    repeated,
  }
  const sample = JSON.parse(new TextDecoder().decode(wallet))
  check(sample.account === account && sample.start === start && sample.end === end, 'Wallet scope changed')
  const pages: HorizonPayment[][] = sample.pages
  const byAccount = (records: HorizonPayment[]) =>
    reconcile(data, { account }, 'file', JSON.stringify(fixed(records))).report
  const sdk = {
    broken: byAccount(pages[0]),
    restored: byAccount(pages.flat()),
    sizes: pages.map((p) => p.length),
  }
  return { global, sdk, retrieved, account, start, end, recording, history }
}
export type ReplayResult = Awaited<ReturnType<typeof replay37>>
