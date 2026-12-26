import { readFileSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { rebuildReference } from '../src/reference.ts'
import { trusted } from '../src/trust.ts'

const rebuilt = rebuildReference()
if (!trusted(rebuilt)) throw new Error('INVALID_REFERENCE: replay differs from the pinned payment digest')
const published: unknown = JSON.parse(
  readFileSync(new URL('../public/reference.json', import.meta.url), 'utf8'),
)
if (!isDeepStrictEqual(rebuilt, published)) {
  throw new Error('INVALID_REFERENCE: public/reference.json differs from replay (including row order)')
}
console.log(
  `Verified ${rebuilt.network} [${rebuilt.start}, ${rebuilt.end}): ${rebuilt.end - rebuilt.start} ledgers, ${rebuilt.rows.length} payments. End hash ${rebuilt.hash}`,
)
