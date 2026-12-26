# Snapshot provenance

Frozen on 2026-12-13 (Istanbul), protocol 30 on Stellar Testnet. 77 batches of ten LedgerCloseMeta v2 records from https://soroban-testnet.stellar.org via [getLedgers](https://developers.stellar.org/docs/data/apis/rpc/api-reference/methods/getLedgers). Each gzip file contains JSON with XDR. Range [6217200,6217970). [Terminal header](terminal-header.json) from [Horizon](https://horizon-testnet.stellar.org/ledgers/6217969). The endpoints may share infrastructure. Testnet history can expire.

The reference is a derived projection from the ledger archive. Run npm run rebuild to validate exact order and content. horizon.json holds all successful payment rows selected from the separately paginated Horizon Testnet /payments stream. The reference engine has no dependency on that list. public/actual.json is the normalized Horizon export. public/meta.json and public/envelopes.json are presentation aids. The CLI inspector reads the pinned archive directly. No customer application data was used.

The [manifest](manifest.json) describes the 20 runs of the same snapshot. The [scenario code](../src/scenarios.ts) applies deterministic local mutations. The protocol sample is real. The missing and duplicate records are controlled experiments. Only the six classic payment fields are checked. The testnet asset code does not establish real-world backing. Raw ledger content is public, can include arbitrary untrusted content and is not licensed by the Page42 MIT grant.

[Minimal Horizonless case](differential/muxed.json). See also [one expected and observed recipient](horizonless-case.json).
