import { sha256 } from '@noble/hashes/sha2.js'
import { bytesToHex } from '@noble/hashes/utils.js'
import type { Reference } from './types.ts'
export const anchor = '6e980adb4d1c8c3490c3709d7b9c1476302a372c6dd91946fe3c058e54dd54cd'
/** SHA-256 over fixed-order compact JSON. Recompute on every call, even after an in-place edit. */
export function trusted(ref: Reference): boolean {
  try {
    const { network, start, end, hash, rows } = ref
    const snapshot = {
      network,
      start,
      end,
      hash,
      rows: rows.map(({ key, ledger, from, to, asset, amount }) => ({
        key,
        ledger,
        from,
        to,
        asset,
        amount,
      })),
    }
    return bytesToHex(sha256(new TextEncoder().encode(JSON.stringify(snapshot)))) === anchor
  } catch {
    return false
  }
}
