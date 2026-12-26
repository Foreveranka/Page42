// Maintainer tool. Write new evidence to a new path. Never replace reviewed captures.
import { capture, reconcile } from '../src/live.ts'
import { writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
const [file, a, b] = process.argv.slice(2)
const responses: Record<string, unknown> = {}
const data = await capture({ start: Number(a), end: Number(b) }, async (url, init) => {
  const res = await fetch(url, init)
  responses[String(url) + (init?.body || '')] = await res.clone().json()
  return res
})
if (reconcile(data).report.status !== 'PASS') throw Error('This demo needs an initially matching pair')
const archive = gzipSync(JSON.stringify({ retrieved: data.evidence.fetchedAt, responses }))
writeFileSync(file, archive, { flag: 'wx' })
console.log(createHash('sha256').update(archive).digest('hex'), file)
