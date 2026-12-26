import { readFileSync } from 'node:fs'
import { verifyPayments } from './core.ts'
import type { Payment, Reference, Report } from './types.ts'

export { verifyPayments }
export type { Issue, Payment, Reference, Report } from './types.ts'

/** Fields used by processors. Each object also retains the original Horizon metadata. */
export type HorizonPayment = {
  id: string
  transaction_hash: string
  transaction_successful: true
  type: 'payment'
  from: string
  from_muxed?: string
  to: string
  to_muxed?: string
  amount: string
} & (
  | { asset_type: 'native' }
  | {
      asset_type: 'credit_alphanum4' | 'credit_alphanum12'
      asset_code: string
      asset_issuer: string
    }
)

export type Processor = (records: HorizonPayment[]) => Payment[] | Promise<Payment[]>

/** Load a fresh copy of the bundled Testnet reference. Verification checks its trust anchor. */
export function loadFixture(): Reference {
  return JSON.parse(readFileSync(new URL('../public/reference.json', import.meta.url), 'utf8'))
}

function isPaymentRecord(row: HorizonPayment): boolean {
  return (
    row?.type === 'payment' &&
    row.transaction_successful === true &&
    typeof row.id === 'string' &&
    /^\d+$/.test(row.id) &&
    typeof row.transaction_hash === 'string' &&
    /^[a-f0-9]{64}$/.test(row.transaction_hash) &&
    typeof row.amount === 'string' &&
    /^\d+\.\d{7}$/.test(row.amount) &&
    typeof row.from === 'string' &&
    typeof row.to === 'string' &&
    (row.from_muxed === undefined || typeof row.from_muxed === 'string') &&
    (row.to_muxed === undefined || typeof row.to_muxed === 'string') &&
    (row.asset_type === 'native' ||
      (['credit_alphanum4', 'credit_alphanum12'].includes(row.asset_type) &&
        typeof row.asset_code === 'string' &&
        typeof row.asset_issuer === 'string'))
  )
}

/**
 * Run a trusted local callback on fresh raw Horizon records only. This is not a sandbox.
 * Bad fixture files and thrown processor errors reject the promise. The shared verifier
 * validates the returned records and decides the verdict.
 */
export async function verifyProcessor({ processor }: { processor: Processor }): Promise<Report> {
  if (typeof processor !== 'function') throw new TypeError('Expected a processor function')
  const ref = loadFixture()
  const input: unknown = JSON.parse(
    readFileSync(new URL('../fixtures/horizon.json', import.meta.url), 'utf8'),
  )
  if (!Array.isArray(input) || !input.length || !input.every(isPaymentRecord)) {
    throw new TypeError('Invalid Horizon fixture')
  }
  const actual = await processor(input)
  if (!Array.isArray(actual)) throw new TypeError('Processor must return a payment array')
  return verifyPayments(ref, actual)
}
