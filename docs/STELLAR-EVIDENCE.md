# Evidence from Stellar Testnet

Page42 read existing public activity on 26 December 2026. We did not originate these payments, deploy a contract or sign a transaction. This demonstrates a reader. It proves neither a missing on-chain payment nor a loss.

|UTC retrieval or run|Ledgers [start,end)|Transactions scanned|Expected / matched|Outcome|
|---|---|---:|---:|---|
|2026-12-26T18:08:34.304Z|6456930–6456940|445|18 / 18|PASS · horizon|
|2026-12-26T18:08:46.689Z|6456930–6456940|445|18 / 17|FAIL · drop|
|2026-12-26T18:08:59.140Z|6456940–6456970|1087|130 / 130|PASS · horizon|

The first window was captured again at 2026-12-26T18:10:55.855Z. The packaged [recording](../fixtures/orbit.gz) contains the original provider payloads with explicit window metadata. SHA-256 `937456eb673f63eb418edeb23f8cde5fae1a5f39e6a1beca0febea20edd867cd`. Run `npm run orbit` to rebuild both views, remove the first single-payment transaction locally, check the two correlated findings and restore the original. The second interval illustrates pagination through three Horizon pages. Only the first interval ships with raw responses.

## Check individual operations

Index is zero-based within the outer transaction. Amounts are integer units of 10⁻⁷ of each asset. Hash links depend on Testnet retention. Retrieval time above is separate from ledger close time.

|Ledger|Transaction|Index|Asset|Units|Expected and observed in clean comparison|
|---:|---|---:|---|---:|---|
|6456931|[3c0fa10adee118d81a6ff32dfebf158ace2f08c3504437a4f74066770d22cc7d](https://horizon-testnet.stellar.org/transactions/3c0fa10adee118d81a6ff32dfebf158ace2f08c3504437a4f74066770d22cc7d)|0|USDC|9211860|1 / 1|
|6456932|[bfd32b970521174e6ec439f4db9feba2d53e0752e4f0cac6fbff2b861966deb1](https://horizon-testnet.stellar.org/transactions/bfd32b970521174e6ec439f4db9feba2d53e0752e4f0cac6fbff2b861966deb1)|1|ODTBILL|100000000|1 / 1|
|6456934|[422be68034926f81b6f9a55aa4c0a5487eaa859eccef1bdb4a0940f3f553deaa](https://horizon-testnet.stellar.org/transactions/422be68034926f81b6f9a55aa4c0a5487eaa859eccef1bdb4a0940f3f553deaa)|0|native|1|1 / 1|
|6456934|[223280d329b84807466299c7d5355fbf8a1731a267ac6e68a4c817bbcf679643](https://horizon-testnet.stellar.org/transactions/223280d329b84807466299c7d5355fbf8a1731a267ac6e68a4c817bbcf679643)|0|USDC|144998804870|1 / 1|
|6456935|[c533e6aff7f362ade1feaadab83612d3960ac0bd6e62291f2fe6313337004dee](https://horizon-testnet.stellar.org/transactions/c533e6aff7f362ade1feaadab83612d3960ac0bd6e62291f2fe6313337004dee)|0|USDC|1200000000|1 / 1|
|6456935|[0fdbeeeb71c9c076cd78121dce26f67535b48b9c5e40787b88f6fc6e43387c33](https://horizon-testnet.stellar.org/transactions/0fdbeeeb71c9c076cd78121dce26f67535b48b9c5e40787b88f6fc6e43387c33)|0|ODTBILL|40000000|1 / 1|
|6456937|[7306bd0624a79bcf890f6246cb2dc6643b440a758badf2dafaa1290d2f61e752](https://horizon-testnet.stellar.org/transactions/7306bd0624a79bcf890f6246cb2dc6643b440a758badf2dafaa1290d2f61e752)|0|USDC|140198804870|1 / 1|
|6456937|[dd6fe4c5c8613804f5349c58b1b897b6ad3b252875455fe4d7187c2cc563efb9](https://horizon-testnet.stellar.org/transactions/dd6fe4c5c8613804f5349c58b1b897b6ad3b252875455fe4d7187c2cc563efb9)|0|USDC|144969421055|1 / 1|
|6456937|[ccd61924f9e69ca876fbcde4c8187e7d24497e8254f5713f959b44de62de4af0](https://horizon-testnet.stellar.org/transactions/ccd61924f9e69ca876fbcde4c8187e7d24497e8254f5713f959b44de62de4af0)|0|USDC|1200000000|1 / 1|
|6456938|[4704720b5ee183290c8a0de09516970ae5df0562412b406cc3f42410fc09c16b](https://horizon-testnet.stellar.org/transactions/4704720b5ee183290c8a0de09516970ae5df0562412b406cc3f42410fc09c16b)|0|USDC|144910679163|1 / 1|
|6456938|[c494c5963fb5306ab507343b55590767233208b93d4fe1c0b71e4a4dd8495765](https://horizon-testnet.stellar.org/transactions/c494c5963fb5306ab507343b55590767233208b93d4fe1c0b71e4a4dd8495765)|0|USDC|144940045821|1 / 1|
|6456938|[c10c318005f3c2d1f3cb44c724e6a4d42b26efb51cfb7babe5246a4e616eac04](https://horizon-testnet.stellar.org/transactions/c10c318005f3c2d1f3cb44c724e6a4d42b26efb51cfb7babe5246a4e616eac04)|0|USDC|1200000000|1 / 1|
|6456938|[70210d9350933940fe3e6de31c578ed8a606e31fa92226b3ed8d10735489eda5](https://horizon-testnet.stellar.org/transactions/70210d9350933940fe3e6de31c578ed8a606e31fa92226b3ed8d10735489eda5)|0|native|200000|1 / 1|
|6456938|[1479eb7b9088d57f65aa9ec0aec3840bc6fa0c66b9e62a8bd9fa2a94934fe827](https://horizon-testnet.stellar.org/transactions/1479eb7b9088d57f65aa9ec0aec3840bc6fa0c66b9e62a8bd9fa2a94934fe827)|0|ODTBILL|60000000|1 / 1|
|6456939|[40be11c03e05f46f53c637ebd2118436997ca4eea3b4bac7a5252c41378da619](https://horizon-testnet.stellar.org/transactions/40be11c03e05f46f53c637ebd2118436997ca4eea3b4bac7a5252c41378da619)|0|USDC|1200000000|1 / 1|
|6456939|[821f628910c3469c65290987bb493fc2d87d714237660c363b165d6ed1898b94](https://horizon-testnet.stellar.org/transactions/821f628910c3469c65290987bb493fc2d87d714237660c363b165d6ed1898b94)|0|USDC|144881321079|1 / 1|
|6456939|[6dd51d4a068013c2d67f036232a4da7ede508df4502a14237b3e8f074eeb5027](https://horizon-testnet.stellar.org/transactions/6dd51d4a068013c2d67f036232a4da7ede508df4502a14237b3e8f074eeb5027)|0|USDC|1200000000|1 / 1|
|6456939|[ee6be9e8748d76ba1f70b521f9856c3d510b836cad6407994ade1c41ac3a864e](https://horizon-testnet.stellar.org/transactions/ee6be9e8748d76ba1f70b521f9856c3d510b836cad6407994ade1c41ac3a864e)|0|native|1|1 / 1|

## Verification boundary

The [RPC ledger method](https://developers.stellar.org/docs/data/apis/rpc/api-reference/methods/getLedgers) supplies XDR. The [Horizon operations view](https://developers.stellar.org/docs/data/apis/horizon/api-reference/list-all-payments) supplies the candidate. They use distinct data paths but share the chain and may share infrastructure. Boundary hashes are cross-checks. No validator quorum proof is performed. [Reproduction and limits](LIVE-VERIFICATION.md) · [Run summaries](../submission/observation.json).
