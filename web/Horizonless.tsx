import { useState, useEffect } from 'react'
import type { Compatibility } from '../src/horizonless.ts'
import { ArrowRight, CircleCheck, CircleAlert } from 'lucide-react'
export function Horizonless() {
  const [data, set] = useState<Compatibility>()
  const [error, fail] = useState('')
  const [patched, apply] = useState(false)
  useEffect(() => {
    const worker = new Worker(new URL('./muxWorker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }) => {
      if (data.problem) fail(data.problem)
      else set(data.result)
      worker.terminate()
    }
    worker.onerror = () => fail('Could not start the Horizonless check.')
    worker.postMessage('start')
    return () => worker.terminate()
  }, [])
  if (error) return <p role="alert">{error}</p>
  if (!data) return <p role="status">Converting a recorded payment with Horizonless…</p>
  const report = patched ? data.restored : data.broken
  const pass = report.status === 'PASS'
  const address = patched ? data.patched.to : data.actual.to
  return (
    <>
      <div className="rp-panel">
        <div className="rp-info">
          <small>Horizonless 0.1.0 · Ledger {data.actual.ledger}</small>
          <div className="rp-list">
            <div>
              Base account <code>Match</code>
            </div>
            <div>
              Ledger ID <code>{data.id}</code>
            </div>
            <div>
              Export ID <code>{patched ? data.id : 'Missing'}</code>
            </div>
          </div>
          <p>
            The M address includes a customer ID. The G address identifies only the shared account. A
            service that credits individual customers needs both pieces.
          </p>
        </div>
        <div className="rp-out" aria-live="polite">
          <div className="rp-label" style={{ color: pass ? 'var(--green)' : 'var(--danger)' }}>
            {pass ? <CircleCheck size={18} /> : <CircleAlert size={18} />}
            {report.status}
          </div>
          <div className="rp-count">
            {report.matched} <span>/ {report.expected}</span>
          </div>
          <p>{pass ? 'Full destination matches.' : report.issues[0]?.code}</p>
          <button className="btn primary" type="button" onClick={() => apply(!patched)}>
            {patched ? 'Use raw conversion' : 'Preserve the full address'}
            <ArrowRight size={15} />
          </button>
        </div>
      </div>
      <details className="rp-details">
        <summary>Inspect addresses and transaction ID</summary>
        <p>
          Original destination <code>{data.patched.to}</code>
        </p>
        <p>
          Current export <code>{address}</code>
        </p>
        <p>
          Transaction and operation <code>{data.actual.key}</code>
        </p>
        <p>
          This check calls toPayments in your browser on a single archived transaction. The Page42 adapter
          reads the full destination from its envelope. This tests compatibility with exact-recipient
          accounting. The on-chain payment succeeded.
        </p>
      </details>
    </>
  )
}
