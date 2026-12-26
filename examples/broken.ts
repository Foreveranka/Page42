import type { HorizonPayment, Payment } from '../src/sdk.ts'

/** Deliberate bug. A store keyed only by transaction discards sibling payments. */
export function broken(records: HorizonPayment[]): Payment[] {
  const byTransaction = new Map<string, Payment>()
  for (const op of records) {
    const hash = op.transaction_hash
    if (byTransaction.has(hash)) continue
    const id = BigInt(op.id)
    const [units, fraction] = op.amount.split('.')
    byTransaction.set(hash, {
      key: `${hash}/${(id % 4096n) - 1n}`,
      ledger: Number(id / 4294967296n),
      from: op.from_muxed ?? op.from,
      to: op.to_muxed ?? op.to,
      asset: op.asset_type === 'native' ? 'native' : [op.asset_code, op.asset_issuer].join(':'),
      amount: String(BigInt(units) * 10000000n + BigInt(fraction)),
    })
  }
  return Array.from(byTransaction.values())
}
