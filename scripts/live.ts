import { recordWindow, replayWindow } from '../src/tape.ts'
import { statSync, writeFileSync, readFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { capture, reconcile } from '../src/live.ts'
try {
  const { values: v } = parseArgs({
    options: {
      record: { type: 'string' },
      replay: { type: 'string' },
      sha256: { type: 'string' },
      start: { type: 'string' },
      end: { type: 'string' },
      account: { type: 'string' },
      asset: { type: 'string' },
      transaction: { type: 'string' },
      input: { type: 'string' },
      drop: { type: 'boolean' },
    },
  })
  if (v.drop && v.input !== undefined) throw Error('Choose either --drop or --input')
  if ((v.replay !== undefined) !== (v.sha256 !== undefined))
    throw Error('Use --replay and --sha256 together')
  if (v.input !== undefined && statSync(v.input).size > 2000000) throw Error('File too large')
  if (v.replay !== undefined && (v.record !== undefined || v.start !== undefined || v.end !== undefined))
    throw Error('Replay uses recorded bounds only')
  const query = {
    start: v.start === undefined ? undefined : Number(v.start),
    end: v.end === undefined ? undefined : Number(v.end),
  }
  let data, recording
  if (v.replay !== undefined) {
    if (statSync(v.replay).size > 100 * 1024 * 1024) throw Error('Recording too large')
    const archived = await replayWindow(readFileSync(v.replay), v.sha256 ?? '')
    data = archived.data
    recording = { mode: 'offline replay', digest: v.sha256, retrieved: archived.retrieved }
  } else if (v.record !== undefined) {
    const c = await recordWindow(query)
    writeFileSync(v.record, c.bytes, { flag: 'wx', mode: 0o600 })
    data = c.data
    recording = { mode: 'live capture', digest: c.digest, retrieved: data.evidence.fetchedAt }
    console.error('Recording SHA-256', c.digest)
  } else data = await capture(query)
  const result = reconcile(
    data,
    { account: v.account, asset: v.asset, transaction: v.transaction },
    v.input !== undefined ? 'file' : v.drop ? 'drop' : 'horizon',
    v.input === undefined ? undefined : readFileSync(v.input, 'utf8'),
  )
  console.log(
    JSON.stringify(
      {
        ...result,
        recording,
        evidence: { ...result.evidence, fetchedAt: recording?.retrieved ?? result.evidence.fetchedAt },
      },
      null,
      2,
    ),
  )
  process.exitCode = result.report.status === 'PASS' ? 0 : result.report.status === 'FAIL' ? 1 : 2
} catch (e) {
  console.log(
    JSON.stringify({
      status: 'INCONCLUSIVE',
      message: e instanceof Error ? e.message : 'Live provider failed',
    }),
  )
  process.exitCode = 2
}
