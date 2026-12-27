import { toPayments } from 'horizonless'
import { MuxedAccount, Networks, TransactionBuilder, xdr } from '@stellar/stellar-sdk/base'
import { sha256 } from '@noble/hashes/sha2.js'
import { bytesToHex } from '@noble/hashes/utils.js'
import { compareRows } from './core.ts'
import { check } from './ledger.ts'
import { fixed } from '../examples/fixed.ts'
import type { Payment, Reference } from './types.ts'
import type { HorizonPayment } from './sdk.ts'

// This pin covers one saved successful Testnet payment, including its RPC inputs.
// Coverage ends at this operation, not the rest of the ledger.
export function runHorizonless(raw: string) {
  const hash = bytesToHex(sha256(new TextEncoder().encode(raw)))
  check(
    hash === '5d59242aa88187ab064ff8dcd0c18ff69bdfcd663d5c702543114fb01739a8c5',
    'Unexpected muxed sample',
  )
  const { input, expected }: { input: Parameters<typeof toPayments>[0]; expected: Payment } =
    JSON.parse(raw)
  check(typeof input.envelopeXdr === 'string' && typeof input.resultXdr === 'string', 'Missing XDR')
  const tx = TransactionBuilder.fromXDR(input.envelopeXdr, Networks.TESTNET)
  const op = tx.operations[0]
  check(
    bytesToHex(tx.hash()) === input.txHash &&
      expected.key === `${input.txHash}/0` &&
      input.ledger === expected.ledger,
    'Unexpected operation',
  )
  check(
    xdr.TransactionResult.fromXDR(input.resultXdr, 'base64').result.type === 'txSuccess',
    'Unsuccessful sample',
  )
  check(
    tx.operations.length === 1 && op.type === 'payment' && op.destination === expected.to,
    'Unexpected destination',
  )
  const rows = toPayments(input)
  check(
    rows.length === 1 && rows[0].type === 'payment' && rows[0].transaction_successful,
    'Unexpected conversion',
  )
  const [actual] = fixed([rows[0] as HorizonPayment])
  check(actual.key === expected.key, 'Operation identity changed')
  const ref: Reference = {
    network: 'testnet',
    start: expected.ledger,
    end: expected.ledger + 1,
    hash,
    rows: [expected],
  }
  const account = MuxedAccount.fromAddress(op.destination, '0')
  check(account.baseAccount().accountId() === actual.to, 'Base account differs')
  // The adapter takes the full destination from the original payment, never the expected row.
  const patched = { ...actual, to: op.destination }
  return {
    actual,
    patched,
    id: account.id(),
    broken: compareRows(ref, [actual]),
    restored: compareRows(ref, [patched]),
  }
}
export type Compatibility = ReturnType<typeof runHorizonless>
