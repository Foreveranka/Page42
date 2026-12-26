import type { Payment, Reference } from './types.ts'
export const scenarios = [
  [
    'same-total',
    'Same count, same total',
    'Replace one 2 XLM record with another sent to a different recipient.',
  ],
  ['clean', 'Clean processor', 'Compare an independent Horizon export to the ledger reference.'],
  ['transaction', 'Missing transaction', 'Skip an entire transaction containing three payments.'],
  ['muxed', 'Muxed account loss', 'Replace a full M address with its underlying G account.'],
  ['missing', 'Missing payment', 'Drop one operation from a multi-payment transaction.'],
  ['duplicate', 'Duplicate payment', 'Record a payment twice after a retry.'],
  ['amount', 'Off by one stroop', 'Increase a payment by the smallest possible unit.'],
  ['issuer', 'Wrong issuer', 'Keep the asset code but substitute a different issuer.'],
  ['pagination', 'Pagination boundary', 'Skip a payment after a real Horizon page break.'],
  ['fee', 'Fee bump handling', 'Record a fee-bumped payment under the inner transaction hash.'],
  ['events', 'Transfer events only', 'Model a reader that omits mint and burn payments.'],
  [
    'siblings',
    'Repeated sibling',
    'Duplicate operation 4 in place of operation 3, preserving both transaction count and totals.',
  ],
  ['mint', 'Issuance omitted', 'Skip every issued payment originating from its issuer.'],
  ['burn', 'Redemption omitted', 'Skip payments returned to the issuer.'],
  ['source', 'Wrong source', 'Attribute an operation to the wrong sender.'],
  ['recipient', 'Wrong recipient', 'Substitute a different public destination.'],
  ['index', 'Offset index', 'Read a zero-based operation index as one-based.'],
  ['batch', 'Batch retry', 'Replay the first ten rows of the export.'],
  ['hash', 'Hash deduplication', 'Keep only the first payment of each transaction.'],
  ['broken', 'Broken reference', 'Truncate the expected records and test the integrity guard.'],
].map(([id, name, description]) => ({ id, name, description }))
export const originalM = 'MDYFVAGSL4USWHEVLHLARYGX4ROEV57DKE74PFYVGQCQZJNB5TENKAAAAAACCSJ6CCQIM'
export const baseG = 'GDYFVAGSL4USWHEVLHLARYGX4ROEV57DKE74PFYVGQCQZJNB5TENLO6A'
/** Apply controlled faults only to copies of the public sample. */
export function scenario(id: string, ref: Reference, input: Payment[]) {
  let rows = input.map((x) => ({ ...x }))
  const pick = (test: (p: Payment) => boolean) => {
    const result = rows.find(test)
    if (!result) throw Error('Incomplete scenario input')
    return result
  }
  const multi = '9a9f99fa09f6c1b833f47ee1ac9e10f47d794de2a0624da685ad0f63045f4992'
  switch (id) {
    case 'clean':
      break
    case 'same-total':
      rows[0] = {
        ...pick((x) => x.key === '5ac015e8e1a789653fc2a12774bd544d2db79e38097f3b65de4aaca787a23934/0'),
      }
      break
    case 'transaction':
      rows = rows.filter((x) => !x.key.startsWith(multi + '/'))
      break
    case 'missing':
      rows.splice(
        rows.findIndex((x) => x.key.startsWith(multi + '/')),
        1,
      )
      break
    case 'muxed':
      pick((x) => x.to === originalM).to = baseG
      break
    case 'duplicate':
      rows.splice(1, 0, { ...rows[0] })
      break
    case 'amount':
      rows[0].amount = String(BigInt(rows[0].amount) + 1n)
      break
    case 'issuer': {
      const r = pick((x) => x.asset !== 'native')
      r.asset = r.asset.split(':')[0] + ':' + rows[0].from
      break
    }
    case 'pagination':
      rows = rows.filter(
        (x) => x.key !== '66e96e60243d043d5c71ce7b1329bf92117ead84feb5ce9d1128ca151404357b/24',
      )
      break
    case 'fee': {
      const r = pick((x) => x.key === 'fb398ee5e05614b60573bc154db014138a1509681060dac129afc8d1a68d53c3/7')
      r.key = '3744fc0a46d8766384eec5322c3bde016c35d558cd76ad38529fc0c99e128551/7'
      break
    }
    case 'events':
      rows = rows.filter((r) => r.asset === 'native' || ![r.from, r.to].includes(r.asset.split(':')[1]))
      break
    case 'siblings': {
      const tx = '9a1f0aaa19a93da97597d8031edae05519ba9fbf566161057cfa40a1a4d38e6f'
      rows[rows.findIndex((x) => x.key === tx + '/3')] = { ...pick((x) => x.key === tx + '/4') }
      break
    }
    case 'mint':
      rows = rows.filter((x) => x.asset.split(':')[1] !== x.from)
      break
    case 'burn':
      rows = rows.filter((x) => x.asset.split(':')[1] !== x.to)
      break
    case 'source':
      rows[0].from = rows[0].to
      break
    case 'recipient':
      rows[0].to = rows[0].from
      break
    case 'index':
      rows[0].key = rows[0].key.split('/')[0] + '/1'
      break
    case 'batch':
      rows.push(...rows.slice(0, 10).map((x) => ({ ...x })))
      break
    case 'hash': {
      const seen = new Set<string>()
      rows = rows.filter((x) => {
        const h = x.key.split('/')[0]
        if (seen.has(h)) return false
        seen.add(h)
        return true
      })
      break
    }
    case 'broken':
      ref = { ...ref, rows: ref.rows.slice(1) }
      break
    default:
      throw Error('Unknown scenario')
  }
  return { ref, rows }
}
