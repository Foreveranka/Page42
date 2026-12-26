import { Asset, Networks, encodeMuxedAccountToAddress, xdr } from '@stellar/stellar-sdk/base'
import { sha256 } from '@noble/hashes/sha2.js'
import { bytesToHex } from '@noble/hashes/utils.js'
import type { Payment } from './types.ts'
function base64ToBytes(s: string) {
  if (typeof Buffer !== 'undefined') return Buffer.from(s, 'base64')
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
}
const networkId = xdr.Hash.fromXdrObject(sha256(new TextEncoder().encode(Networks.TESTNET)))
const hex = (h: xdr.Hash) => bytesToHex(h.value)
const digest = (value: { toXDR(): Uint8Array }) => bytesToHex(sha256(value.toXDR()))

export function check(ok: unknown, reason: string): asserts ok {
  if (!ok) throw new Error(reason)
}

export function decodeLedger(raw: unknown, sequence: number, previous: string, search?: Uint8Array) {
  check(raw && typeof raw === 'object' && 'sequence' in raw && raw.sequence === sequence, 'LEDGER_GAP')
  check('metadataXdr' in raw && typeof raw.metadataXdr === 'string', 'Missing ledger XDR')
  check('hash' in raw && typeof raw.hash === 'string', 'Missing ledger hash')
  const bytes = base64ToBytes(raw.metadataXdr)
  // Inspection only: the outer hash occurs verbatim in TransactionResultPair.
  // A candidate must still pass the ledger checks and match an actual result.
  // Every batch remains covered by the capture pin before we return anything.
  if (search && typeof Buffer !== 'undefined' && Buffer.isBuffer(bytes) && !bytes.includes(search))
    return { hash: raw.hash }
  const meta = xdr.LedgerCloseMeta.fromXDR(bytes)
  check(meta.type === 'v2', 'Unsupported LedgerCloseMeta')
  const { ledgerHeader, txSet, txProcessing } = meta.v2
  const { header } = ledgerHeader
  check(header.ledgerVersion === 30, 'UNSUPPORTED_PROTOCOL')
  check(header.ledgerSeq === sequence, 'Unexpected header sequence')
  check(
    'ledgerCloseTime' in raw && raw.ledgerCloseTime === String(header.scpValue.closeTime),
    'Close time mismatch',
  )
  check('headerXdr' in raw && raw.headerXdr === ledgerHeader.toXDR('base64'), 'Header XDR mismatch')
  const hash = digest(header)
  check(hash === raw.hash && hash === hex(ledgerHeader.hash), 'Ledger hash mismatch')

  check(hex(header.previousLedgerHash) === previous, 'Broken ledger chain')
  check(
    txSet.type === 'v1TxSet' && hex(txSet.v1TxSet.previousLedgerHash) === previous,
    'Invalid transaction set parent',
  )
  check(digest(txSet) === hex(header.scpValue.txSetHash), 'Transaction set hash mismatch')
  const results = new xdr.TransactionResultSet({ results: txProcessing.map((p) => p.result) })
  check(digest(results) === hex(header.txSetResultHash), 'Transaction result set hash mismatch')
  return { hash, txProcessing, phases: txSet.v1TxSet.phases }
}

function transactionHash(taggedTransaction: xdr.TransactionSignaturePayloadTaggedTransaction) {
  return digest(new xdr.TransactionSignaturePayload({ networkId, taggedTransaction }))
}

function identify(envelope: xdr.TransactionEnvelope) {
  const tag = xdr.TransactionSignaturePayloadTaggedTransaction
  check(envelope.type !== 'envelopeTypeTxV0', 'Unsupported legacy envelope')
  const bump = envelope.type === 'envelopeTypeTxFeeBump' ? envelope.feeBump.tx : null
  const tx = envelope.type === 'envelopeTypeTx' ? envelope.v1.tx : envelope.feeBump.tx.innerTx.v1.tx
  const innerHash = transactionHash(tag.envelopeTypeTx(tx))
  const hash = bump ? transactionHash(tag.envelopeTypeTxFeeBump(bump)) : innerHash
  return { envelope, tx, hash, innerHash, feeBump: !!bump }
}

export type Identified = ReturnType<typeof identify>

function extractPayments(ledger: number, item: Identified, processing: xdr.TransactionResultMetaV1) {
  const { tx, hash, innerHash, feeBump } = item
  const outer = processing.result.result.result
  const wrapped = outer.type === 'txFeeBumpInnerSuccess' || outer.type === 'txFeeBumpInnerFailed'
  check(wrapped === feeBump, 'Fee bump result mismatch')
  const outcome = wrapped ? outer.innerResultPair.result.result : outer
  if (wrapped) {
    check(hex(outer.innerResultPair.transactionHash) === innerHash, 'Inner transaction hash mismatch')
    check(
      (outer.type === 'txFeeBumpInnerSuccess') === (outcome.type === 'txSuccess'),
      'Inner status mismatch',
    )
  }
  const payments: Payment[] = []
  // Failed transactions may contain individually successful operations that rolled back.
  if (outcome.type === 'txFailed') return payments
  check(outcome.type === 'txSuccess', 'Unexpected transaction result')
  check(outcome.results.length === tx.operations.length, 'Incomplete operation results')
  for (const [index, op] of tx.operations.entries()) {
    const result = outcome.results[index]
    // Passive offers in this capture use the manageSellOffer result arm.
    check(
      result.type === 'opInner' &&
        (result.tr.type === op.body.type ||
          (op.body.type === 'createPassiveSellOffer' && result.tr.type === 'manageSellOffer')),
      'Operation result mismatch',
    )
    if (op.body.type !== 'payment') continue
    check(
      result.tr.type === 'payment' && result.tr.paymentResult.type === 'paymentSuccess',
      'Unsuccessful payment',
    )
    const payment = op.body.paymentOp
    const asset = Asset.fromOperation(payment.asset)
    check(payment.amount > 0n, 'Invalid amount')
    payments.push({
      key: `${hash}/${index}`,
      ledger,
      from: encodeMuxedAccountToAddress(op.sourceAccount ?? tx.sourceAccount),
      to: encodeMuxedAccountToAddress(payment.destination),
      asset: asset.isNative() ? 'native' : `${asset.getCode()}:${asset.getIssuer()}`,
      amount: payment.amount.toString(),
    })
  }
  return payments
}

export function forEachTransaction(
  decoded: ReturnType<typeof decodeLedger>,
  ledger: number,
  seen: Set<string>,
  consume: (item: Identified, order: number, p: xdr.TransactionResultMetaV1, payments: Payment[]) => void,
) {
  const { phases, txProcessing } = decoded
  check(phases && txProcessing, 'Missing transaction data')
  const envelopes = phases.flatMap((phase) =>
    phase.type === 'v0Components'
      ? phase.v0Components.flatMap((c) => c.txsMaybeDiscountedFee.txs)
      : phase.parallelTxsComponent.executionStages.flat(2),
  )
  check(envelopes.length === txProcessing.length, 'Incomplete transaction results')
  const pending = new Map<string, Identified>()
  for (const envelope of envelopes) {
    const item = identify(envelope)
    check(!seen.has(item.hash), 'Duplicate transaction')
    seen.add(item.hash)
    pending.set(item.hash, item)
  }
  // The set is not in application order. Consume each result exactly once.
  for (const [i, p] of txProcessing.entries()) {
    const id = hex(p.result.transactionHash)
    const item = pending.get(id)
    check(item, 'Unmatched transaction result or wrong network')
    pending.delete(id)
    const payments = extractPayments(ledger, item, p)
    consume(item, i + 1, p, payments)
  }
  check(!pending.size, 'Missing transaction result')
}
