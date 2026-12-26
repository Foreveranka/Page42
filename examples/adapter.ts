import type { HorizonPayment, Processor } from '../src/sdk.ts'

// Replace this type and the reader with the output of your local test store.
// Keep every row, including duplicate credits, so the verifier can see them.
export type Credit = {
  outerHash: string
  operationIndex: number
  ledgerSequence: number
  sender: string
  recipient: string
  asset: { code: string; issuer: string } | null
  stroops: bigint
}

type ReadCredits = (operations: HorizonPayment[]) => Promise<Credit[]>

export function adaptReader(readCredits: ReadCredits): Processor {
  return async (operations) => {
    const credits = await readCredits(operations)
    return credits.map((credit) => ({
      key: `${credit.outerHash}/${credit.operationIndex}`,
      ledger: credit.ledgerSequence,
      from: credit.sender,
      to: credit.recipient,
      asset: credit.asset ? `${credit.asset.code}:${credit.asset.issuer}` : 'native',
      amount: credit.stroops.toString(),
    }))
  }
}

// Stand-in for a read from a disposable, in-memory application database.
export const exampleReader: ReadCredits = async (operations) =>
  operations.map((op) => {
    const id = BigInt(op.id)
    return {
      outerHash: op.transaction_hash,
      operationIndex: Number(id & 0xfffn) - 1,
      ledgerSequence: Number(id >> 32n),
      sender: op.from_muxed ?? op.from,
      recipient: op.to_muxed ?? op.to,
      asset: op.asset_type === 'native' ? null : { code: op.asset_code, issuer: op.asset_issuer },
      stroops: BigInt(op.amount.replace('.', '')),
    }
  })
