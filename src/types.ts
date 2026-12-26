export type Payment = {
  key: string
  ledger: number
  from: string
  to: string
  asset: string
  amount: string
}
export type Issue = {
  id?: string
  transactionHash?: string
  operationIndex?: number
  ledger?: number
  asset?: string
  confidence?: 'direct' | 'inferred'
  code: string
  severity: string
  key: string
  field?: string
  expected?: string
  actual?: string
  message: string
  fix: string
}
export type Reference = { network: 'testnet'; start: number; end: number; rows: Payment[]; hash: string }
export type Report = {
  status: 'PASS' | 'FAIL' | 'INCONCLUSIVE' | 'UNSUPPORTED' | 'ERROR'
  issues: Issue[]
  /** Present together only when an explicit maxIssues omitted details. */
  totalIssues?: number
  truncated?: true
  matched: number
  expected: number
  actual: number
}
