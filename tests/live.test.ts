import { it, expect, beforeAll } from 'vitest'
import { replay } from '../scripts/orbit-fixture.ts'
import { type Capture, reconcile } from '../src/live.ts'
let snap: Capture
beforeAll(async () => {
  snap = await replay()
})
it('reconstructs the recorded interval, matching the second read path', () => {
  expect(snap.evidence.ledgers).toHaveLength(10)
  expect(snap.evidence.transactions).toBe(445)
  expect(reconcile(snap).report).toMatchObject({ status: 'PASS', matched: 18 })
  expect(reconcile(snap, {}, 'drop').report.issues.map((i) => i.code)).toEqual([
    'MISSING_TRANSACTION',
    'MISSING_PAYMENT',
  ])
  expect(reconcile(snap).report.matched).toBe(18)
})
it('handles local exports and selection without dropping extra rows silently', () => {
  const a = snap.candidate[0],
    transaction = a.key.slice(0, 64)
  expect(
    reconcile(snap, { transaction, account: a.to, asset: a.asset }, 'file', JSON.stringify([a])).report
      .status,
  ).toBe('PASS')
  expect(reconcile(snap, {}, 'file', '[]').report.status).toBe('FAIL')
  expect(() => reconcile(snap, { transaction }, 'file', JSON.stringify(snap.candidate))).toThrow(/outside/)
  expect(() => reconcile(snap, { transaction: '0'.repeat(64) })).toThrow(/No reference/)
  expect(() => reconcile(snap, { account: 'bad' })).toThrow()
  expect(() => reconcile(snap, { asset: 'USDC' })).toThrow()
  expect(() => reconcile(snap, {}, 'file', '[')).toThrow()
})
it('rejects rehydrated or modified references', () => {
  expect(() => reconcile(structuredClone(snap))).toThrow(/fresh/)
  expect(() => {
    snap.reference.rows[0].amount = '9'
  }).toThrow()
})
for (const [name, op, change] of [
  [
    'network mismatch',
    'getNetwork',
    (v: any) => {
      v.result.passphrase = 'wrong'
    },
  ],
  [
    'retention',
    'getHealth',
    (v: any) => {
      v.result.oldestLedger = 6456941
    },
  ],
  [
    'expired protocol',
    'getNetwork',
    (v: any) => {
      v.result.protocolVersion = 31
    },
  ],
  ['gap', 'getLedgers', (v: any) => v.result.ledgers.shift()],
  [
    'corrupt XDR',
    'getLedgers',
    (v: any) => {
      v.result.ledgers[0].metadataXdr = 'AAAA'
    },
  ],
  [
    'duplicate ledger',
    'getLedgers',
    (v: any) => {
      v.result.ledgers[1] = v.result.ledgers[0]
    },
  ],
  [
    'wrong final hash',
    'ledgers/6456939',
    (v: any) => {
      v.hash = 'f'.repeat(64)
    },
  ],
  [
    'bad parent',
    'ledgers/6456929',
    (v: any) => {
      v.hash = 'f'.repeat(64)
    },
  ],
  ['Horizon reversal', 'payments?', (v: any) => v._embedded.records.reverse()],
  [
    'page malformed',
    'payments?',
    (v: any) => {
      delete v._embedded
    },
  ],
] as const) {
  it('stops before comparison on ' + name, async () => {
    await expect(
      replay((k, v) => {
        if (k.includes(op)) change(v)
        return v
      }),
    ).rejects.toThrow()
  })
}
it('stops on HTTP 429', async () => {
  await expect(replay(() => new Response(null, { status: 429 }))).rejects.toThrow(/RATE_LIMIT/)
})
it('propagates provider timeout', async () => {
  await expect(
    replay(() => {
      throw new DOMException('Timeout', 'TimeoutError')
    }),
  ).rejects.toThrow(/Timeout/)
})
it('does not accept a truncated full Horizon page', async () => {
  await expect(
    replay((k, v) => {
      if (k.includes('payments?')) {
        const orig = v._embedded.records[0]
        v._embedded.records = Array.from({ length: 200 }, (_, i) => {
          const id = String(BigInt(orig.id) + BigInt(i))
          return { ...orig, id, paging_token: id }
        })
      }
      return v
    }),
  ).rejects.toThrow(/outside the recorded window/)
})
it('rejects oversized or inverted ranges', async () => {
  for (const end of [6456930, 6456961])
    await expect(replay(undefined, { start: 6456930, end })).rejects.toThrow(/1–30/)
})

it('records a window, verifies the external pin and performs an offline replay', async () => {
  const { recordWindow, replayWindow, fingerprint } = await import('../src/tape.ts')
  const { readFileSync } = await import('node:fs')
  const { gzipSync, gunzipSync } = await import('node:zlib')
  const { responses } = JSON.parse(gunzipSync(readFileSync('fixtures/orbit.gz')).toString())
  const recorded = await recordWindow({ start: 6456930, end: 6456940 }, async (url, init) =>
    Response.json(responses[String(url) + (init?.body || '')]),
  )
  expect((await replayWindow(recorded.bytes, recorded.digest)).data.reference).toEqual(snap.reference)
  await expect(replayWindow(recorded.bytes, '0'.repeat(64))).rejects.toThrow(/SHA-256/)
  const invalid = JSON.parse(gunzipSync(recorded.bytes).toString())
  delete invalid.responses[Object.keys(invalid.responses)[0]]
  const missing = gzipSync(JSON.stringify(invalid))
  await expect(replayWindow(missing, fingerprint(missing))).rejects.toThrow(/Incomplete/)
})

it('cancels an oversized provider stream before the final chunk', async () => {
  const { readProvider } = await import('../src/response.ts')
  let cancelled = false
  const body = new ReadableStream({
    pull(ctrl) { ctrl.enqueue(new Uint8Array([65, 66])) },
    cancel() { cancelled = true },
  })
  await expect(readProvider(new Response(body), 3)).rejects.toThrow('Oversized')
  expect(cancelled).toBe(true)
  expect(await readProvider(new Response('ab'), 2)).toBe('ab')
  await expect(readProvider(new Response('€'), 2)).rejects.toThrow()
})
