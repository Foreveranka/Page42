import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { capture } from '../src/live.ts'
export const window42 = { start: 6456930, end: 6456940 }
const bytes = readFileSync(new URL('../fixtures/orbit.gz', import.meta.url))
if (
  createHash('sha256').update(bytes).digest('hex') !==
  '937456eb673f63eb418edeb23f8cde5fae1a5f39e6a1beca0febea20edd867cd'
)
  throw Error('Evidence file changed')
const archived = JSON.parse(gunzipSync(bytes).toString('utf8'))
export const retrieved = archived.retrieved
export function replay(transform: (key: string, value: any) => unknown = (_k, v) => v, query = window42) {
  return capture(query, async (url, init) => {
    const k = String(url) + (init?.body || '')
    const original = archived.responses[k]
    if (!original) throw Error('Request outside the recorded window')
    const o = transform(k, structuredClone(original))
    return o instanceof Response ? o : Response.json(o)
  })
}
