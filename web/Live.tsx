import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, ArrowRight, Download, Radio, ScanLine } from 'lucide-react'
import type { reconcile, Mode } from '../src/live.ts'
import './live.css'
type Result = ReturnType<typeof reconcile>
function download(obj: unknown, name: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' }))
  a.download = name + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
function short(v: string) {
  return v.slice(0, 9) + '…' + v.slice(-7)
}
export function Live() {
  const [status, setStatus] = useState(''),
    [error, setError] = useState(''),
    [result, show] = useState<Result>(),
    [snap, keep] = useState(false)
  const [scope, setScope] = useState({ account: '', asset: '', transaction: '' })
  const [start, first] = useState(''),
    [end, last] = useState(''),
    [page, setPage] = useState(0)
  const worker = useRef<Worker | null>(null)
  useEffect(() => () => worker.current?.terminate(), [])
  function reset() {
    worker.current?.terminate()
    worker.current = null
    setStatus('')
    keep(false)
    show(undefined)
    setError('')
  }
  function run(refresh: boolean, mode: Mode = 'horizon', input?: string) {
    setStatus('Checking records')
    setError('')
    show(undefined)
    setPage(0)
    if (refresh) {
      worker.current?.terminate()
      keep(false)
      worker.current = new Worker(new URL('./liveWorker.ts', import.meta.url), { type: 'module' })
    }
    const w = worker.current
    if (!w) {
      setStatus('')
      setError('Load a new window.')
      return
    }
    w.onerror = () => {
      reset()
      setError('Cannot start verification. Reload to retry.')
    }
    w.onmessage = ({ data }) => {
      if (w !== worker.current) return
      if (data.progress) {
        setStatus(data.progress)
        return
      }
      setStatus('')
      if (data.problem) {
        setError(data.problem)
        return
      }
      show(data.result)
      keep(true)
    }
    w.postMessage({
      refresh,
      scope,
      mode,
      input,
      query: { start: start ? Number(start) : undefined, end: end ? Number(end) : undefined },
    })
  }
  const r = result?.report
  return (
    <section className="live">
      <div className="eyebrow">
        <Radio size={16} /> LIVE VERIFICATION · TESTNET
      </div>
      <h1>Did your reader miss a payment?</h1>
      <p>Compare successful classic payments from Stellar ledger data with Horizon or your own export.</p>
      <div className="lvgrid">
        <div className="lvbox">
          <h2>01　Ledger window</h2>
          <div className="lvfields">
            {['Start · inclusive', 'End · exclusive'].map((label, i) => (
              <label key={label}>
                {label}
                <input
                  type="number"
                  min="2"
                  disabled={!!status}
                  placeholder={i ? 'Auto' : 'Auto'}
                  value={i ? end : start}
                  onChange={(e) => {
                    reset()
                    ;(i ? last : first)(e.target.value)
                  }}
                />
              </label>
            ))}
          </div>
          <p>Leave both blank for 10 recent ledgers. Choose up to 30.</p>
          <details>
            <summary>Filter payments</summary>
            {(['account', 'asset', 'transaction'] as const).map((key, i) => (
              <label key={key}>
                {['Sender or recipient', 'Asset', 'Outer transaction'][i]}
                <input
                  disabled={!!status}
                  value={scope[key]}
                  placeholder={['Exact G or M address', 'native or CODE:ISSUER', 'Lowercase hash'][i]}
                  onChange={(e) => {
                    reset()
                    setScope({ ...scope, [key]: e.target.value.trim() })
                  }}
                />
              </label>
            ))}
          </details>
          <button type="button" className="btn primary" disabled={!!status} onClick={() => run(true)}>
            <ScanLine /> {snap ? 'Refresh from Testnet' : 'Verify on Testnet'}
          </button>
          <p>
            Read-only. Stellar RPC and Horizon receive ledger ranges and cursors. Your filters and files
            stay here.
          </p>
        </div>
        <div className="lvbox lvreport" aria-live="polite">
          <h2>02　Verification report</h2>
          {status ? (
            <>
              <h3>{status}…</h3>
              <button type="button" className="btn" onClick={reset}>
                Cancel
              </button>
            </>
          ) : error ? (
            <>
              <h3>INCONCLUSIVE</h3>
              <p>{error}</p>
              <p>
                Check the input or refresh with a recent range.{' '}
                <a href="#Playground">Try the offline sample</a>
              </p>
            </>
          ) : result && r ? (
            <>
              <div className="lvhead">
                <strong style={{ color: r.status === 'PASS' ? 'var(--green)' : 'var(--danger)' }}>
                  {r.status}
                </strong>
                <span>
                  {result.mode === 'drop'
                    ? 'Simulated omission'
                    : result.mode === 'file'
                      ? 'Local export'
                      : 'Horizon comparison'}
                </span>
              </div>
              <div className="lvnums">
                {[
                  ['Expected', r.expected],
                  ['Recorded', r.actual],
                  ['Matched', r.matched],
                ].map(([name, n]) => (
                  <div key={name}>
                    {name}
                    <b>{n}</b>
                  </div>
                ))}
              </div>
              <p>
                Ledgers {result.start}–{result.end - 1} · {result.evidence.transactions} transactions
                scanned · {result.evidence.ledgers.length} linked headers
              </p>
              <p>RPC boundary hashes checked against Horizon · {result.evidence.fetchedAt}</p>
              {result.removed && (
                <p>One transaction was removed from a local copy. Network records are unchanged.</p>
              )}
              <div className="lvissues">
                {r.issues.slice(0, 6).map((issue) => (
                  <details key={JSON.stringify(issue)}>
                    <summary>
                      {issue.code} · {short(issue.key)}
                    </summary>
                    <p>
                      {issue.message} {issue.fix}
                    </p>
                    <p>
                      Expected {issue.expected ?? '—'} / Recorded {issue.actual ?? '—'}
                    </p>
                  </details>
                ))}
              </div>
              {r.issues.length > 6 && (
                <p>Showing 6 of {r.issues.length}. Download the full report for all issues.</p>
              )}
              <div className="buttons">
                <button type="button" className="btn" onClick={() => download(result, 'page42-live')}>
                  <Download /> Report
                </button>
                <button type="button" className="btn" onClick={() => download(result.actual, 'candidate')}>
                  Export rows
                </button>
              </div>
            </>
          ) : (
            <div className="lvempty">
              <div>
                Ledger XDR <ArrowRight /> Compare <ArrowRight /> Horizon
              </div>
              <h3>Ready to scan</h3>
              <p>
                After verification, remove a transaction from the local copy and see exactly which payments
                disappear.
              </p>
            </div>
          )}
        </div>
      </div>
      {snap && !status && (
        <div className="lvbox lvtools">
          <h2>03　Test this window locally</h2>
          <div className="buttons">
            <button className="btn" type="button" onClick={() => run(false, 'drop')}>
              Simulate missing transaction
            </button>
            <button type="button" className="btn" onClick={() => run(false)}>
              Restore Horizon rows
            </button>
            <label className="btn">
              Compare file
              <input
                type="file"
                accept=".json,.csv"
                onChange={async (e) => {
                  const f = e.target.files?.[0]
                  e.target.value = ''
                  if (!f) return
                  const w = worker.current
                  try {
                    if (f.size > 2000000) throw Error()
                    const text = await f.text()
                    if (w === worker.current) run(false, 'file', text)
                  } catch {
                    show(undefined)
                    setError('Choose a readable file up to 2 MB.')
                  }
                }}
              />
            </label>
          </div>
          <p>
            Use a complete JSON or CSV export for this exact window and filters. No path payments, Soroban
            transfers, memo checks or customer balance checks.
          </p>
        </div>
      )}
      {result && (
        <div className="lvbox">
          <h2>Payment evidence · {result.rows.length} expected</h2>
          {result.rows.slice(page * 8, page * 8 + 8).map((row) => (
            <details key={row.key}>
              <summary>
                <code>{short(row.key)}</code>
                <span>
                  {shortAsset(row.asset)} ·{' '}
                  {BigInt(row.amount) / 10000000n + '.' + row.amount.padStart(8, '0').slice(-7)}
                </span>
              </summary>
              <p>
                Ledger {row.ledger} · Operation {row.key.split('/')[1]} · {row.asset}
              </p>
              <p>From {row.from}</p>
              <p>To {row.to}</p>
              <a
                href={'https://horizon-testnet.stellar.org/transactions/' + row.key.split('/')[0]}
                target="_blank"
                rel="noreferrer"
              >
                View on Horizon <ArrowUpRight size={14} />
              </a>
            </details>
          ))}
          <div className="buttons">
            <button className="btn" type="button" disabled={!page} onClick={() => setPage(page - 1)}>
              Previous
            </button>
            <button
              className="btn"
              type="button"
              disabled={(page + 1) * 8 >= result.rows.length}
              onClick={() => setPage(page + 1)}
            >
              Next
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
function shortAsset(s: string) {
  return s === 'native' ? 'XLM' : s.split(':')[0]
}
