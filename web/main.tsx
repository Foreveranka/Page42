import { anchor } from '../src/trust.ts'
import { verifyPayments } from '../src/core.ts'
import { StrKey } from '@stellar/stellar-sdk/base'
import { useState, useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowRight,
  ArrowUpRight,
  Layers,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Download,
  Menu,
  Sun,
  Moon,
  Play,
  RotateCcw,
  Terminal,
  Upload,
  X,
  Copy,
  Search,
  Shuffle,
  SlidersHorizontal,
  CircleAlert,
  LockKeyhole,
  ScanLine,
} from 'lucide-react'
import { scenario, scenarios } from '../src/scenarios.ts'
import { parseRecords } from '../src/import.ts'
import type { Payment, Reference, Report, Issue } from '../src/types.ts'
import { Art } from './Art.tsx'
import './style.css'
import { Replay } from './Replay.tsx'
import { Live } from './Live.tsx'
const identities = new WeakMap<object, number>()
let nextId = 0
function identity(obj: object) {
  if (!identities.has(obj)) identities.set(obj, ++nextId)
  return identities.get(obj)
}
const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
const fmt = (n: number) => n.toLocaleString('en-US')
const short = (s: string) => (s.length > 18 ? s.slice(0, 7) + '…' + s.slice(-6) : s)
const amount = (s: string) => {
  const a = s.padStart(8, '0')
  return a.slice(0, -7) + ('.' + a.slice(-7)).replace(/0+$/, '').replace(/\.$/, '')
}
const nav = ['Replay', 'Playground', 'Live', 'Fixtures', 'Inspector', 'Docs', 'Methodology']
const path = () => location.hash.slice(1).split('/')[0] || 'Home'
function save(name: string, value: unknown) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }))
  a.download = name + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
function CopyText({ text }: { text: string }) {
  const [copied, set] = useState(false)
  return (
    <button
      type="button"
      title="Copy"
      aria-label="Copy"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text)
          set(true)
          setTimeout(() => set(false), 1600)
        } catch {
          window.prompt('Copy this value', text)
        }
      }}
    >
      {copied ? <Check /> : <Copy />}
    </button>
  )
}
function Code({ s }: { s: string }) {
  return (
    <div className="code">
      <code>{s}</code>
      <CopyText text={s} />
    </div>
  )
}
type Data = {
  reference: Reference
  actual: Payment[]
  meta: {
    tx: Record<string, { fee: boolean; ops: number; status: string; innerId: string }>
    events: Record<string, string>
  }
  envelopes: Record<string, { envelope: string; operations: string[] }>
}
async function load(): Promise<Data> {
  const [reference, actual, meta, envelopes] = await Promise.all(
    ['reference', 'actual', 'meta', 'envelopes'].map(async (name) => {
      const r = await fetch('/' + name + '.json')
      if (!r.ok) throw Error(name)
      return r.json()
    }),
  )
  return { reference, actual, meta, envelopes }
}
function Brand() {
  return (
    <a className="brand" href="#Home">
      <img src="/mark.svg" width="32" height="32" alt="" />
      Page42
    </a>
  )
}
function Shell({ data }: { data: Data }) {
  const { reference, actual } = data
  const [page, go] = useState(path),
    [dark, theme] = useState(false),
    [menu, toggle] = useState(false)
  const [chosen, setChoice] = useState('same-total'),
    [sample, setSample] = useState(() => scenario('same-total', reference, actual))
  const [report, setReport] = useState<Report>(),
    [ms, setMs] = useState(0),
    [busy, setBusy] = useState(false),
    [fault, error] = useState('')
  const [selected, open] = useState<Payment>(),
    [showImport, importing] = useState(false),
    [custom, mark] = useState(false)
  const seq = useRef(0)
  function change(rows: Payment[], r = sample.ref) {
    seq.current++
    setBusy(false)
    setReport(undefined)
    error('')
    setSample({ rows, ref: r })
    mark(true)
  }
  function choose(id: string) {
    const next = scenario(id, reference, actual)
    change(next.rows, next.ref)
    setChoice(id)
    mark(false)
    open(undefined)
  }
  function run() {
    setBusy(true)
    error('')
    worker.postMessage({ ...sample, seq: ++seq.current })
  }
  useEffect(() => {
    function move() {
      go(path())
      toggle(false)
      open(undefined)
      importing(false)
      window.scrollTo(0, 0)
      const id = location.hash.split('/')[1]
      if (path() === 'Playground' && scenarios.some((s) => s.id === id)) {
        seq.current++
        setBusy(false)
        setReport(undefined)
        mark(false)
        setSample(scenario(id, reference, actual))
        setChoice(id)
      }
    }
    window.addEventListener('hashchange', move)
    worker.onmessage = (e) => {
      if (seq.current !== e.data.seq) return
      setReport(e.data.result)
      setMs(e.data.ms)
      setBusy(false)
    }
    worker.onerror = () => {
      error('Worker unavailable. Reload to retry.')
      setBusy(false)
    }
    if (location.hash.includes('/')) move()
    return () => window.removeEventListener('hashchange', move)
  }, [reference, actual])
  const demo = scenarios.find((s) => s.id === chosen)
  function select(id: string) {
    choose(id)
    if (page !== 'Playground') location.hash = 'Playground'
  }
  function inspect(key: string) {
    const x = reference.rows.find((r) => r.key === key) || sample.rows.find((r) => r.key === key)
    if (x) open(x)
  }
  return (
    <div className={dark ? 'dark app' : 'app'}>
      <header>
        <div className="wrap bar">
          <Brand />
          <nav className={menu ? 'shown' : ''}>
            {nav.map((n) => (
              <a
                key={n}
                className={page === n ? 'active' : ''}
                onClick={() => toggle(false)}
                href={'#' + n}
              >
                {n}
              </a>
            ))}
          </nav>
          <span className="network">
            <i />
            Stellar Testnet
          </span>
          <button type="button" title="Toggle theme" aria-label="Toggle theme" onClick={() => theme(!dark)}>
            {dark ? <Sun /> : <Moon />}
          </button>
          <button type="button" className="hamb" aria-label="Menu" onClick={() => toggle(!menu)}>
            <Menu />
          </button>
        </div>
      </header>
      <main className="wrap">
        {page === 'Replay' && <Replay />}
        {page === 'Live' && <Live />}
        {page === 'Home' && (
          <>
            <section className="hero">
              <div>
                <div className="eyebrow">
                  <span className="pulse" /> STELLAR PAYMENT TESTING
                </div>
                <h1>
                  Catch payment bugs
                  <br />
                  <em>before production.</em>
                </h1>
                <p>
                  Compare recent Stellar Testnet payments or replay a fixed sample. Find missing records,
                  duplicates and incorrect recipients before you ship.
                </p>
                <div className="buttons">
                  <a className="btn primary" href="#Replay">
                    Try the demo <ArrowRight />
                  </a>
                  <a className="btn" href="#Live">
                    <ScanLine />
                    Verify live
                  </a>
                </div>
              </div>
              <Art />
            </section>
            <Preview data={data} select={select} />
            <div className="features">
              {[
                [
                  <Layers key="layers" />,
                  'Real ledger data',
                  '770 consecutive ledgers with 1,535 successful payment operations.',
                ],
                [
                  <LockKeyhole key="lock" />,
                  'Local by design',
                  'Your records stay in this browser. No wallet, account or API key.',
                ],
                [
                  <Terminal key="terminal" />,
                  'Built for CI',
                  'Test a processor locally and block a release when its output changes.',
                ],
              ].map(([icon, title, content]) => (
                <article key={String(title)}>
                  {icon}
                  <h3>{title}</h3>
                  <p>{content}</p>
                </article>
              ))}
            </div>
          </>
        )}
        {page === 'Playground' && (
          <>
            <Intro
              label="PLAYGROUND"
              title="Test a payment processor"
              text="Change the export, run a check and inspect the differences. All edits stay in this tab."
            />
            <div className="panel">
              <div className="toolbar">
                <div className="grow">
                  <small>SCENARIO {custom ? ' / EDITED' : ''}</small>
                  <select aria-label="Scenario" value={chosen} onChange={(e) => choose(e.target.value)}>
                    {scenarios.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name}
                      </option>
                    ))}
                  </select>
                </div>
                <button type="button" className="btn" onClick={() => importing(true)}>
                  <Upload />
                  Import
                </button>
                <button type="button" className="btn" onClick={() => choose('clean')}>
                  <RotateCcw />
                  Restore clean
                </button>
                <button type="button" className="btn primary" disabled={busy} onClick={run}>
                  <Play />
                  {busy ? 'Checking…' : 'Run verification'}
                </button>
              </div>
              <div className="strip">
                {custom ? 'Custom candidate · Only the pinned payment scope can pass.' : demo?.description}{' '}
                <span>Testnet · 6217200 – 6217969 · Classic payment</span>
              </div>
              {fault && <p role="alert">{fault}</p>}
              {report ? (
                <Results key={seq.current} {...{ report, ms, inspect }} fix={() => choose('clean')} />
              ) : (
                <div className="stats">
                  {[
                    ['Reference', sample.ref.rows.length],
                    ['Candidate', sample.rows.length],
                    ['Unique keys', new Set(sample.rows.map((x) => x.key)).size],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <small>{k}</small>
                      <strong>{fmt(Number(v))}</strong>
                    </div>
                  ))}
                  <div>
                    <small>Result</small>
                    <strong>Pending</strong>
                  </div>
                </div>
              )}
            </div>
            <Records {...{ sample, change, open }} key={chosen + String(custom)} />
          </>
        )}
        {page === 'Fixtures' && <Library {...{ reference, actual, select }} />}
        {page === 'Inspector' && <Inspector data={data} open={open} />}
        {page === 'Docs' && <Docs />}
        {page === 'Methodology' && <Method />}
        {!['Home', ...nav].includes(page) && (
          <a className="btn" href="#Home">
            Return home
          </a>
        )}
      </main>
      <footer className="wrap">
        <Brand />
        <span>Classic payments · Testnet only</span>
        <a href="#Methodology">
          Verification scope <ArrowUpRight />
        </a>
      </footer>
      {selected && (
        <Details
          data={data}
          row={selected}
          close={() => open(undefined)}
          edit={
            page === 'Playground' && sample.rows.includes(selected)
              ? (op, mod) => {
                  const i = sample.rows.indexOf(selected),
                    rs = sample.rows.slice()
                  if (op === 'delete') rs.splice(i, 1)
                  if (op === 'duplicate') rs.splice(i, 0, { ...selected })
                  if (op === 'transaction')
                    rs.splice(
                      0,
                      rs.length,
                      ...rs.filter((x) => x.key.split('/')[0] !== selected.key.split('/')[0]),
                    )
                  if (op === 'edit' && mod) rs[i] = mod
                  change(rs)
                  open(undefined)
                }
              : undefined
          }
        />
      )}
      {showImport && (
        <Import
          close={() => importing(false)}
          apply={(rows) => {
            setChoice('clean')
            change(rows, reference)
            importing(false)
          }}
        />
      )}
    </div>
  )
}
function Intro({ label, title, text }: { label: string; title: string; text: string }) {
  return (
    <div className="intro">
      <small>{label}</small>
      <h2>{title}</h2>
      <p>{text}</p>
    </div>
  )
}
function Preview({ data, select }: { data: Data; select: (id: string) => void }) {
  const [id, set] = useState('same-total'),
    [result, report] = useState<Report>()
  const [run, busy] = useState(false)
  const demo = scenario(id, data.reference, data.actual)
  const a = demo.rows.length,
    b = data.reference.rows.length
  const total = (rs: Payment[]) => {
    const sums = new Map<string, bigint>()
    for (const r of rs) sums.set(r.asset, (sums.get(r.asset) || 0n) + BigInt(r.amount))
    return [...sums].sort().join('|')
  }
  return (
    <section className="panel preview">
      <div className="toolbar">
        <span className="icon">
          <ScanLine />
        </span>
        <h3 className="grow">Verification preview</h3>
        <select
          aria-label="Preview scenario"
          value={id}
          disabled={run}
          onChange={(e) => {
            set(e.target.value)
            report(undefined)
          }}
        >
          {scenarios.slice(0, 7).map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="btn primary"
          disabled={run}
          onClick={async () => {
            busy(true)
            try {
              report(verifyPayments(demo.ref, demo.rows))
            } finally {
              busy(false)
            }
          }}
        >
          <Play />
          {run ? 'Checking…' : 'Run verification'}
        </button>
      </div>
      <div className="stats">
        {[
          ['Expected payments', fmt(b)],
          ['Recorded payments', fmt(a)],
          ['Asset totals', total(demo.rows) === total(data.reference.rows) ? 'Matches' : 'Differs'],
          ['Verification', result?.status ?? 'Not run'],
        ].map(([k, v]) => (
          <div key={k}>
            <small>{k}</small>
            <strong className={v}>
              {v === 'Matches' ? <Check /> : v === 'FAIL' ? <CircleAlert /> : null}
              {v}
            </strong>
          </div>
        ))}
      </div>
      <div className="strip">
        <span>
          {result
            ? result.status === 'PASS'
              ? 'All supported fields match.'
              : result.issues
                  .map((i) => i.code.replaceAll('_', ' ').toLowerCase())
                  .filter((x, i, z) => z.indexOf(x) === i)
                  .join(' · ')
            : scenarios.find((s) => s.id === id)?.description}
        </span>
        <button type="button" onClick={() => select(id)}>
          Open in playground <ArrowRight />
        </button>
      </div>
    </section>
  )
}
function Results({
  report: r,
  ms,
  inspect,
  fix,
}: {
  report: Report
  ms: number
  inspect: (s: string) => void
  fix: () => void
}) {
  const [filter, set] = useState('All'),
    [rev, sort] = useState(false),
    [limit, more] = useState(8)
  const issues = r.issues.filter((i) => filter === 'All' || filter === i.code)
  if (rev) issues.reverse()
  const all = new Map<string, number>()
  for (const i of r.issues) all.set(i.code, (all.get(i.code) || 0) + 1)
  const codes = Array.from(all.keys())
  const counts = (code: string) => all.get(code)
  const valid = r.status === 'PASS' || r.status === 'FAIL'
  return (
    <div aria-live="polite">
      <div className="toolbar">
        <b className={r.status}>{r.status}</b>
        <span className="grow">
          Reference {valid ? 'verified for scope' : 'or input requires review'} · {ms.toFixed(1)} ms
        </span>
        <button
          type="button"
          className="btn"
          onClick={() =>
            save('page42-report', {
              ...r,
              ms,
              network: 'testnet',
              start: 6217200,
              endExclusive: 6217970,
              profile: 'classic-payment',
            })
          }
        >
          <Download />
          Report
        </button>
        {r.status !== 'PASS' && (
          <button type="button" className="btn" onClick={fix}>
            Fix scenario <RotateCcw />
          </button>
        )}
      </div>
      <div className="stats">
        {[
          ['Expected', r.expected],
          ['Actual', r.actual],
          ['Matched', r.matched],
          ['Issues', r.issues.length],
        ].map(([k, v]) => (
          <div key={k}>
            <small>{k}</small>
            <strong>{fmt(Number(v))}</strong>
          </div>
        ))}
      </div>
      {r.issues.length > 0 && (
        <>
          <div className="strip">
            <select aria-label="Filter issues" value={filter} onChange={(e) => set(e.target.value)}>
              <option value="All">All issues</option>
              {codes.map((c) => (
                <option key={c} value={c}>
                  {c} ({counts(c)})
                </option>
              ))}
            </select>
            <button type="button" onClick={() => sort(!rev)}>
              Reverse order
            </button>
          </div>
          {issues.slice(0, limit).map((i) => (
            <IssueRow key={identity(i)} issue={i} inspect={inspect} />
          ))}
          {issues.length > limit && (
            <button type="button" className="btn" onClick={() => more(limit + 20)}>
              Show more
            </button>
          )}
        </>
      )}
    </div>
  )
}
function IssueRow({ issue: i, inspect }: { issue: Issue; inspect: (k: string) => void }) {
  return (
    <details>
      <summary>
        <CircleAlert />
        <b>{i.code.replaceAll('_', ' ')}</b>
        <code>{short(i.key)}</code>
        <span>{i.severity}</span>
        <ChevronDown />
      </summary>
      <article>
        {i.id && (
          <small>
            {i.id} · {i.confidence} {i.ledger ? ' · Ledger ' + i.ledger : ''}
          </small>
        )}
        <p>{i.message}</p>
        <div className="pair">
          <div>
            <small>Expected</small>
            <code>{i.expected ?? '—'}</code>
          </div>
          <div>
            <small>Actual</small>
            <code>{i.actual ?? '—'}</code>
          </div>
        </div>
        <p>{i.fix}</p>
        {i.key.includes('/') && (
          <button type="button" className="btn" onClick={() => inspect(i.key)}>
            Inspect operation <ChevronRight />
          </button>
        )}
      </article>
    </details>
  )
}
function Records({
  sample,
  change,
  open,
}: {
  sample: { rows: Payment[]; ref: Reference }
  change: (rows: Payment[]) => void
  open: (r: Payment) => void
}) {
  const [expected, set] = useState(false)
  const list = expected ? sample.ref.rows : sample.rows
  return (
    <div className="panel space">
      <div className="toolbar">
        <div className="buttons grow">
          <button type="button" className={expected ? '' : 'picked'} onClick={() => set(false)}>
            Candidate
          </button>
          <button type="button" className={expected ? 'picked' : ''} onClick={() => set(true)}>
            Reference
          </button>
        </div>
        {!expected && (
          <button
            type="button"
            className="btn"
            onClick={() => {
              const rows = list.slice()
              for (let i = rows.length - 1; i > 0; i--) {
                const k = Math.floor(Math.random() * (i + 1))
                ;[rows[i], rows[k]] = [rows[k], rows[i]]
              }
              change(rows)
            }}
          >
            <Shuffle />
            Shuffle
          </button>
        )}
        <button type="button" className="btn" onClick={() => save('payments', list)}>
          <Download />
          JSON
        </button>
      </div>
      <Rows key={String(expected)} list={list} open={open} edit={!expected} />
    </div>
  )
}
function Rows({
  list,
  open,
  edit = false,
}: {
  list: Payment[]
  open: (r: Payment) => void
  edit?: boolean
}) {
  const [q, setQ] = useState(''),
    [idx, setIdx] = useState(0)
  const filtered = q
    ? list.filter((x) => Object.values(x).join(' ').toLowerCase().includes(q.toLowerCase()))
    : list
  const last = Math.max(Math.ceil(filtered.length / 10) - 1, 0),
    p = Math.min(idx, last)
  return (
    <>
      <div className="strip">
        <label aria-label="Search payments">
          <Search />
          <input
            placeholder="Search hash, asset, address…"
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              setIdx(0)
            }}
          />
        </label>
        <span>
          {fmt(filtered.length)} records · {edit ? 'Select to edit' : 'Select to inspect'}
        </span>
      </div>
      <div className="tr th">
        <span>Hash / op</span>
        <span>Ledger</span>
        <span>Recipient</span>
        <span>Amount</span>
        <span>Asset</span>
        <span />
      </div>
      {filtered.slice(p * 10, p * 10 + 10).map((r) => (
        <button type="button" key={identity(r)} className="tr" onClick={() => open(r)}>
          <code>{short(r.key)}</code>
          <code>{r.ledger}</code>
          <code>{short(r.to)}</code>
          <code>{amount(r.amount)}</code>
          <b>{r.asset === 'native' ? 'XLM' : r.asset.split(':')[0]}</b>
          {edit ? <SlidersHorizontal /> : <ChevronRight />}
        </button>
      ))}
      {!filtered.length && <article>No matching records.</article>}
      <div className="pages">
        <button type="button" aria-label="Previous" disabled={!p} onClick={() => setIdx(p - 1)}>
          <ChevronLeft />
        </button>{' '}
        {p + 1} / {last + 1}{' '}
        <button type="button" aria-label="Next" disabled={p >= last} onClick={() => setIdx(p + 1)}>
          <ChevronRight />
        </button>
      </div>
    </>
  )
}
function Dialog({ close, children }: { close: () => void; children: React.ReactNode }) {
  const el = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    el.current?.showModal()
  }, [])
  return (
    <dialog ref={el} onCancel={close}>
      <button type="button" className="close" aria-label="Close" onClick={close}>
        <X />
      </button>
      {children}
    </dialog>
  )
}
function Details({
  data,
  row: r,
  close,
  edit,
}: {
  data: Data
  row: Payment
  close: () => void
  edit?: (action: string, row?: Payment) => void
}) {
  const [hash, index] = r.key.split('/'),
    t = data.meta.tx[hash],
    ev = data.envelopes[hash]
  const decoded = r.to.startsWith('M') ? StrKey.decodeMed25519PublicKey(r.to) : null
  const [draft, update] = useState({ ...r }),
    [msg, warn] = useState('')
  return (
    <Dialog close={close}>
      <small>TESTNET · LEDGER {r.ledger}</small>
      <h3>Operation {index}</h3>
      <Code s={hash} />
      {edit && (
        <>
          <small>Edit candidate · amount in stroops</small>
          {(['key', 'to', 'from', 'asset', 'amount'] as const).map((k) => (
            <label key={k}>
              {k}
              <input
                aria-label={k}
                value={draft[k]}
                onChange={(e) => update({ ...draft, [k]: e.target.value })}
              />
            </label>
          ))}
          {msg && <p role="alert">{msg}</p>}
          <div className="buttons">
            <button
              type="button"
              className="btn primary"
              onClick={() => {
                try {
                  edit('edit', parseRecords(JSON.stringify([draft]))[0])
                } catch (e) {
                  warn(String(e))
                }
              }}
            >
              Apply edit
            </button>
            <button type="button" className="btn" onClick={() => edit('duplicate')}>
              Duplicate
            </button>
            <button type="button" className="btn" onClick={() => edit('delete')}>
              Delete payment
            </button>
            <button type="button" className="btn" onClick={() => edit('transaction')}>
              Remove transaction
            </button>
            {draft.to.startsWith('M') && (
              <button
                type="button"
                className="btn"
                onClick={async () => {
                  try {
                    update({
                      ...draft,
                      to: StrKey.encodeEd25519PublicKey(
                        StrKey.decodeMed25519PublicKey(draft.to).subarray(0, 32),
                      ),
                    })
                  } catch {
                    warn('Invalid M address')
                  }
                }}
              >
                Remove muxed ID
              </button>
            )}
          </div>
        </>
      )}
      <h3>Recorded values</h3>
      {decoded && (
        <>
          <small>
            Muxed ID ·{' '}
            {new DataView(decoded.buffer, decoded.byteOffset, decoded.byteLength)
              .getBigUint64(32)
              .toString()}
          </small>
          <Code s={StrKey.encodeEd25519PublicKey(decoded.subarray(0, 32))} />
        </>
      )}
      <div className="code">
        <code>{JSON.stringify(r, null, 2)}</code>
        <CopyText text={JSON.stringify(r)} />
      </div>
      {t && ev ? (
        <>
          <h3>Ledger evidence</h3>
          <p>
            {t.status} · {t.fee ? 'Fee bump' : 'Classic envelope'} · {t.ops} operations ·{' '}
            {data.meta.events[r.key] ?? 'No payment event at this index'}
          </p>
          {t.fee && (
            <>
              <small>Inner hash</small>
              <Code s={t.innerId} />
            </>
          )}
          {data.reference.rows
            .filter((x) => x.key.startsWith(hash + '/'))
            .map((x) => (
              <div key={x.key}>
                <small>Payment / {x.key.split('/')[1]}</small>
                <Code s={JSON.stringify(x, null, 2)} />
              </div>
            ))}
          <details>
            <summary>
              Decoded operation types <ChevronDown />
            </summary>
            <p>{ev.operations.map((o, i) => i + ' ' + o).join(' · ')}</p>
          </details>
          <details>
            <summary>
              Envelope XDR <ChevronDown />
            </summary>
            <Code s={ev.envelope} />
          </details>
        </>
      ) : (
        <p>No transaction at this hash in the payment snapshot.</p>
      )}
    </Dialog>
  )
}
function Import({ apply, close }: { apply: (r: Payment[]) => void; close: () => void }) {
  const [text, set] = useState(''),
    [err, warn] = useState(''),
    [ok, confirm] = useState(false)
  async function file(f?: File) {
    if (!f) return
    if (f.size > 16777216) {
      set('')
      warn('16 MiB limit')
      return
    }
    set(await f.text())
    warn('')
  }
  return (
    <Dialog close={close}>
      <small>LOCAL PROCESSING</small>
      <h3>Import a candidate</h3>
      <p>
        Use a full export for Testnet ledgers 6217200–6217969 only. Other ranges cannot be verified here.
        Never paste secret keys.
      </p>
      <a href="/actual.json" download>
        Download sample JSON ↓
      </a>
      <input type="file" accept=".json,.csv" onChange={(e) => file(e.target.files?.[0])} />
      <textarea
        placeholder="Drop a file or paste JSON, Horizon records or CSV here"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          file(e.dataTransfer.files[0])
        }}
        value={text}
        onChange={(e) => set(e.target.value)}
      />
      <label>
        <input type="checkbox" checked={ok} onChange={() => confirm(!ok)} /> My export covers this Testnet
        range and classic payment scope.
      </label>
      {err && <p role="alert">{err}</p>}
      <button
        type="button"
        className="btn primary"
        disabled={!ok || !text}
        onClick={() => {
          try {
            if (text.length > 16777216) throw Error('Too large')
            apply(parseRecords(text))
          } catch (e) {
            warn(String(e))
          }
        }}
      >
        Load candidate
      </button>
    </Dialog>
  )
}
function Library({
  reference,
  actual,
  select,
}: {
  reference: Reference
  actual: Payment[]
  select: (s: string) => void
}) {
  const [q, set] = useState(''),
    [kind, filter] = useState('All')
  const items = scenarios.filter(
    (x) =>
      (x.name + x.description).toLowerCase().includes(q.toLowerCase()) &&
      (kind === 'All' || (kind === 'Baseline') === (x.id === 'clean')),
  )
  return (
    <>
      <Intro
        label="FIXTURE LIBRARY"
        title="One snapshot, twenty scenarios"
        text="Each case uses the same 1,535-payment Testnet reference. Mutations change a local copy. Download a case to see its manifest and input."
      />
      <div className="toolbar">
        <label aria-label="Search scenarios" className="grow">
          <Search />
          <input value={q} placeholder="Find a scenario" onChange={(e) => set(e.target.value)} />
        </label>
        <select value={kind} onChange={(e) => filter(e.target.value)}>
          <option>All</option>
          <option>Baseline</option>
          <option>Mutations</option>
        </select>
      </div>
      <div className="grid">
        {items.map((x) => (
          <article className="panel" key={x.id}>
            <small>{x.id === 'clean' ? 'HORIZON EXPORT' : 'CONTROLLED MUTATION'}</small>
            <h3>{x.name}</h3>
            <p>{x.description}</p>
            <div className="buttons">
              <button type="button" className="btn" onClick={() => select(x.id)}>
                Try scenario <ArrowRight />
              </button>
              <button
                type="button"
                title="Download case"
                onClick={() =>
                  save(x.id, {
                    ...x,
                    profile: 'classic-payment-v1',
                    origin: x.id === 'clean' ? 'REAL_LEDGER_DATA' : 'CONTROLLED_MUTATION',
                    protocol: 30,
                    source: 'Stellar Testnet Horizon and getLedgers',
                    schema: 1,
                    captured: '2026-12-13',
                    expected: x.id === 'clean' ? 'PASS' : x.id === 'broken' ? 'INCONCLUSIVE' : 'FAIL',
                    referenceSHA256: anchor,
                    ...scenario(x.id, reference, actual),
                  })
                }
              >
                <Download />
              </button>
            </div>
          </article>
        ))}
      </div>
      {!items.length && <p>No scenarios match.</p>}
    </>
  )
}
function Inspector({ data, open }: { data: Data; open: (r: Payment) => void }) {
  return (
    <>
      <Intro
        label="INSPECTOR"
        title="Transaction evidence"
        text="Explore 1,050 payment-bearing transactions by outer hash. Operation indices start at zero. Select a record for its envelope and decoded operation types."
      />
      <div className="panel">
        <Rows list={data.reference.rows} open={open} />
      </div>
    </>
  )
}
function Docs() {
  return (
    <div className="doc">
      <Intro
        label="DOCUMENTATION"
        title="Run your first regression test"
        text="Use the playground in your browser, or run the CLI from the Page42 source folder. No wallet or API credentials required."
      />
      <a className="btn primary" href="#Playground">
        Open playground <ArrowRight />
      </a>
      <h3>01 / Install locally</h3>
      <Code s={'npm ci\nnpm run cli -- test --processor fixed\nnpm run cli -- test --processor broken'} />
      <p>
        The fixed reader preserves every operation. The broken reader keeps only the first payment per
        transaction and exits with code 1.
      </p>
      <h3>02 / Load a scenario</h3>
      <Code
        s={
          'npm run cli -- fixtures\nnpm run cli -- test --fixture muxed\nnpm run cli -- verify public/actual.json --json'
        }
      />
      <p>
        Only import records from the same pinned snapshot. Use the{' '}
        <a href="/actual.json" download>
          sample JSON
        </a>
        , a Horizon export or CSV with key, ledger, from, to, asset and amount. Use the outer hash followed
        by a slash and the zero-based operation index. Amounts are integer strings in 10⁻⁷ units. Use native
        for XLM or CODE:issuer for credit assets.
      </p>
      <h3>03 / Connect a processor</h3>
      <Code
        s={
          "import { verifyProcessor } from './src/sdk.ts'\nimport { fixed } from './examples/fixed.ts'\nconst report = await verifyProcessor({ processor: fixed })\nconsole.log(report.status)"
        }
      />
      <p>
        Replace fixed with a trusted local function that converts the supplied Horizon payments into
        candidate rows. Do not load untrusted code. The example workflow in .github/workflows gates pull
        requests on the fixed processor.
      </p>
      <h3>04 / Read the result</h3>
      <p>
        0 PASS · 1 FAIL · 2 INCONCLUSIVE · 3 UNSUPPORTED · 4 INPUT ERROR · 5 INTERNAL ERROR. Stop on any
        nonzero code. Missing transaction groups may contain multiple missing payment issues. Read
        individual details before counting affected payments.
      </p>
      <a href="#Methodology">Scope and limitations →</a>
    </div>
  )
}
function Method() {
  return (
    <div className="doc">
      <Intro
        label="METHODOLOGY"
        title="Where the expected rows come from"
        text="The reference starts from a fixed ledger range, independent of the transaction hashes in the candidate."
      />
      <h3>1 / Capture a closed range</h3>
      <p>
        770 Stellar Testnet ledgers, 6217200 through 6217969, protocol 30. The archive includes 13,404
        transactions. The local replay checks continuity, header hashes, transaction sets, results and the
        pinned boundary.
      </p>
      <h3>2 / Read successful classic payments</h3>
      <p>
        Match each envelope to its result. Use the outer transaction hash and inner operation index for fee
        bumps. Preserve the source, full recipient, asset issuer, ledger and exact amount. Failed
        transactions contribute no payments.
      </p>
      <h3>3 / Verify a snapshot</h3>
      <p>
        The web check verifies a pinned SHA-256 digest of the reference. The source project can rebuild it
        from the raw ledger batches. This is a scoped consistency check, not independent consensus
        verification.
      </p>
      <Code s="npm exec tsx scripts/rebuild.ts" />
      <h3>4 / Compare every occurrence</h3>
      <p>
        Check each key and field, including repeated records. A missing transaction can be found even when
        the candidate never mentions its hash. A mismatch is evidence of a recording difference, not proof
        of lost funds.
      </p>
      <h3>Limits and privacy</h3>
      <p>
        No general token events, path payments, account merges, claimable balances, memo ownership or
        off-chain settlement. Playground uses a fixed snapshot. Live checks recent Testnet ledgers via RPC
        and Horizon. Browser checks run locally. No payment data is uploaded. Downloaded reports may contain
        full addresses. Clear the tab to discard edits.
      </p>
      <a href="/reference.json" download>
        Download pinned reference ↓
      </a>
    </div>
  )
}
load()
  .then((data) =>
    createRoot(document.querySelector<HTMLDivElement>('#root') ?? document.body).render(
      <Shell data={data} />,
    ),
  )
  .catch(() => {
    document.body.textContent = 'Unable to load the snapshot. Check local files and reload.'
  })
