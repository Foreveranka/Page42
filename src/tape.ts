import { readProvider } from './response.ts'
import { createHash } from 'node:crypto'
import { gzipSync, gunzipSync } from 'node:zlib'
import { capture, type Query } from './live.ts'
const limit = 96 * 1024 * 1024
export const fingerprint = (b: Uint8Array) => createHash('sha256').update(b).digest('hex')
export async function recordWindow(range: Query, provider: typeof fetch = fetch) {
  const responses: Record<string, unknown> = {}
  let size = 0
  const data = await capture(range, async (url, init) => {
    const r = await provider(url, init)
    if (!r.ok) return r
    const text = await readProvider(r)
    size += Buffer.byteLength(text)
    if (size > limit - 1024 * 1024) throw Error('Recording limit reached. Shorten the window.')
    responses[String(url) + (init?.body || '')] = JSON.parse(text)
    return new Response(text)
  })
  const { start, end } = data.reference
  const raw = Buffer.from(
    JSON.stringify({ version: 1, start, end, retrieved: data.evidence.fetchedAt, responses }),
  )
  if (raw.length > limit) throw Error('Recording too large')
  const bytes = gzipSync(raw)
  return { data, bytes, digest: fingerprint(bytes) }
}
export async function replayWindow(bytes: Uint8Array, sha: string) {
  if (!/^[a-f0-9]{64}$/.test(sha) || fingerprint(bytes) !== sha)
    throw Error('Recording does not match the separately retained SHA-256')
  const archive = JSON.parse(gunzipSync(bytes, { maxOutputLength: limit }).toString('utf8'))
  if (
    archive.version !== 1 ||
    !Number.isSafeInteger(archive.start) ||
    !Number.isSafeInteger(archive.end) ||
    !Number.isFinite(Date.parse(archive.retrieved))
  )
    throw Error('Unsupported recording')
  const data = await capture({ start: archive.start, end: archive.end }, async (url, init) => {
    const k = String(url) + (init?.body || '')
    if (!Object.hasOwn(archive.responses, k)) throw Error('Incomplete recording')
    return Response.json(archive.responses[k])
  })
  return { data, retrieved: archive.retrieved as string }
}
