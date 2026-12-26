import { verifyPayments } from '../src/core.ts'
import type { Payment, Reference } from '../src/types.ts'
self.onmessage = ({ data }: { data: { ref: Reference; rows: Payment[]; seq: number } }) => {
  const start = performance.now()
  const result = verifyPayments(data.ref, data.rows)
  postMessage({ result, seq: data.seq, ms: performance.now() - start })
}
