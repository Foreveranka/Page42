import type { HorizonPayment, Payment } from '../src/sdk.ts'

/** Record every successful payment in this prefiltered Horizon feed. */
export function fixed(records: HorizonPayment[]): Payment[] {
  return records.map((op) => {
    // Horizon IDs encode the ledger in the high bits and a one-based
    // operation position in the low 12 bits, including non-payment gaps.
    const id = BigInt(op.id)
    const index = (id & 4095n) - 1n
    if (index < 0n || !/^\d+\.\d{7}$/.test(op.amount)) {
      throw new Error(`Invalid payment operation ${op.id}`)
    }
    return {
      key: `${op.transaction_hash.toLowerCase()}/${index}`,
      ledger: Number(id >> 32n),
      from: op.from_muxed ?? op.from,
      to: op.to_muxed ?? op.to,
      asset: op.asset_type === 'native' ? 'native' : `${op.asset_code}:${op.asset_issuer}`,
      amount: BigInt(op.amount.replace('.', '')).toString(),
    }
  })
}
