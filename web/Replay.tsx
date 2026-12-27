import { Horizonless } from './Horizonless.tsx'
import { useEffect, useState } from 'react'
import { ArrowUpRight, CircleCheck, CircleAlert, Download, RotateCcw, ArrowRight } from 'lucide-react'
import type { ReplayResult } from '../src/case37.ts'
import './replay.css'

const tabs = ['#Replay', '#Replay/Totals', '#Replay/Horizonless']
const repo = 'https://github.com/Foreveranka/Page42'
const short = (s: string) => `${s.slice(0, 8)}…${s.slice(-6)}`

export function Replay() {
  const [result, set] = useState<ReplayResult>()
  const [error, fail] = useState('')
  const [tab, select] = useState(Math.max(0, tabs.indexOf(location.hash)))
  const wallet = tab === 0
  const mux = tab === 2
  const [fixed, restore] = useState(false)
  useEffect(() => {
    const sync = () => {
      select(Math.max(0, tabs.indexOf(location.hash)))
      restore(false)
    }
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])
  useEffect(() => {
    if (mux || result) return
    fail('')
    const worker = new Worker(new URL('./replayWorker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }) => {
      if (data.problem) fail(data.problem)
      else set(data.result)
      worker.terminate()
    }
    worker.onerror = () => fail('Verification stopped. Reload to retry.')
    worker.postMessage('start')
    return () => worker.terminate()
  }, [mux, result])
  const run = wallet ? result?.sdk : result?.global
  const report = fixed ? run?.restored : run?.broken
  const ok = report?.status === 'PASS'
  const issues = report?.issues ?? []
  const first = issues.find((i) => i.code === 'MISSING_PAYMENT')
  const actions = ['Wallet history', 'Same total', 'Horizonless']
  function download() {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' }),
    )
    link.download = 'page42-testnet-6463816.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }
  return (
    <section className="replay">
      <div className="eyebrow">
        <span className="pulse" />
        RECORDED TESTNET · INTERACTIVE DEMO
      </div>
      <h1>
        {mux
          ? 'Which customer gets the credit?'
          : wallet
            ? 'Where did the other payments go?'
            : 'The totals match. Who got paid?'}
      </h1>
      <p>
        {mux
          ? 'Run a real Stellar payment through Horizonless. See what happens when a shared account receives a payment for a specific customer.'
          : wallet
            ? 'A wallet reads the first page of its payment history and stops. Compare its export with the original Stellar ledgers.'
            : 'A payment is replaced by another of equal value. The row count and totals still balance. Check the individual operations.'}
      </p>
      <div className="rp-switch">
        {actions.map((label, i) => (
          <button
            key={label}
            type="button"
            aria-pressed={tab === i}
            onClick={() => {
              select(i)
              history.replaceState(null, '', tabs[i])
              restore(false)
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {mux ? (
        <Horizonless />
      ) : error ? (
        <p role="alert">{error}</p>
      ) : result && report ? (
        <>
          <div className="rp-panel">
            <div className="rp-info">
              <small>{wallet ? 'Stellar Wallet SDK · Account history' : 'Horizon · All payments'}</small>
              {wallet ? (
                <div className="rp-pages">
                  {result.sdk.sizes.map((size, i) => {
                    const read = fixed || i === 0
                    return (
                      <div
                        key={result.sdk.sizes.slice(0, i + 1).join('-')}
                        className={read ? 'included' : ''}
                      >
                        <small>Page {i + 1}</small>
                        <strong>{size}</strong>
                        <span>{read ? 'Read' : 'Skipped'}</span>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div className="rp-list">
                  <div>
                    Exported rows{' '}
                    <code>
                      {report.actual} / {report.expected}
                    </code>
                  </div>
                  <div>
                    Totals by asset{' '}
                    <code>
                      {JSON.stringify(result.global.before) === JSON.stringify(result.global.after)
                        ? 'Equal'
                        : 'Different'}
                    </code>
                  </div>
                  <div>
                    Recipients <code>{ok ? 'Match' : 'Mismatch'}</code>
                  </div>
                </div>
              )}
              <p>
                {wallet
                  ? 'Both Stellar SDKs returned the same four pages. We simulate a pagination error in the app reading them.'
                  : 'Both operations sent 0.0000001 XLM to different accounts. Only the local export changes.'}
              </p>
            </div>
            <div className="rp-out" aria-live="polite">
              <div className="rp-label" style={{ color: ok ? 'var(--green)' : 'var(--danger)' }}>
                {ok ? <CircleCheck size={18} /> : <CircleAlert size={18} />}
                {report.status}
              </div>
              <div className="rp-count">
                {report.matched} <span>/ {report.expected}</span>
              </div>
              <p>
                {ok
                  ? 'All payments match the ledger.'
                  : wallet
                    ? `${report.expected - report.matched} payments missing from the export.`
                    : 'One payment missing, one duplicated.'}
              </p>
              <button className="btn primary" type="button" onClick={() => restore(!fixed)}>
                {fixed ? (
                  <>
                    <RotateCcw size={16} />
                    Replay error
                  </>
                ) : (
                  <>
                    {wallet ? 'Read all pages' : 'Restore original export'} <ArrowRight size={16} />
                  </>
                )}
              </button>
            </div>
          </div>
          {first && (
            <div className="rp-trace">
              Missing payment <code title={first.key}>{short(first.key)}</code> · Ledger {first.ledger}
              {!wallet && (
                <>
                  {' '}
                  · Duplicate <code>{short(result.global.repeated.key)}</code>
                </>
              )}
            </div>
          )}
          <details className="rp-details">
            <summary>Inspect evidence and operation IDs</summary>
            <p>
              Recorded {result.retrieved} · Ledgers {result.start}–{result.end - 1}. Page42 reconstructs the
              reference from RPC ledger XDR in your browser.
            </p>
            {wallet && (
              <p>
                Public Testnet account <code>{result.account}</code>
              </p>
            )}
            <p>
              Recording SHA-256 <code>{result.recording}</code>
            </p>
            <p>
              Wallet snapshot SHA-256 <code>{result.history}</code>
            </p>
            {issues.map((i) => (
              <p key={i.code + i.key}>
                <b>{i.code}</b> <code>{i.key}</code>
                <br />
                {i.fix}
              </p>
            ))}
            <button type="button" onClick={download}>
              <Download size={16} />
              Download both runs
            </button>
          </details>
        </>
      ) : (
        <p role="status">Checking the recording and decoding 10 Stellar ledgers…</p>
      )}
      <div className="rp-footer">
        <a href="https://page42.vercel.app/demo.mp4">
          Watch the film · 90s <ArrowUpRight size={15} />
        </a>
        <a href="#Live">
          Check live Testnet <ArrowUpRight size={15} />
        </a>
        <a href={`${repo}/blob/main/docs/WALLET.md`}>
          Reproduce in code <ArrowUpRight size={15} />
        </a>
        <a href={`${repo}/issues/new?template=field-test.md`}>
          Share feedback <ArrowUpRight size={15} />
        </a>
      </div>
    </section>
  )
}
