import { xdr, Networks, TransactionBuilder } from '@stellar/stellar-sdk'
import fs from 'node:fs'
import { gunzipSync } from 'node:zlib'
const { tx } = JSON.parse(fs.readFileSync('public/meta.json'))
const evidence = {}
for (let i = 6217200; i < 6217970; i += 10) {
  for (const raw of JSON.parse(gunzipSync(fs.readFileSync('fixtures/ledgers/l' + i + '.gz')))) {
    const l = xdr.LedgerCloseMeta.fromXDR(raw.metadataXdr, 'base64').v2
    for (const e of l.txSet.v1TxSet.phases.flatMap((p) =>
      p.v0Components
        ? p.v0Components.flatMap((c) => c.txsMaybeDiscountedFee.txs)
        : p.parallelTxsComponent.executionStages.flat(2),
    )) {
      const envelope = e.toXDR('base64'),
        t = TransactionBuilder.fromXDR(envelope, Networks.TESTNET)
      const id = Buffer.from(t.hash()).toString('hex')
      if (tx[id])
        evidence[id] = { envelope, operations: (t.innerTransaction ?? t).operations.map((o) => o.type) }
    }
  }
}
if (Object.keys(evidence).length !== 1050) throw Error('Envelope coverage')
fs.writeFileSync('public/envelopes.json', JSON.stringify(evidence))
