## Full Orbit checks

Run `npm test` for the complete suite, `npm run orbit` for the ten-ledger replay and `npm run build && npm run browser` for the fixed browser flows in Chrome. For a connected check run `npm run preview` then `node scripts/orbit-browser.mjs`. Override START and END with a recent interval containing multiple transactions if retention has moved. The script captures fresh screenshots. Sections below document focused tests.

# Payment regression tests

From the project root with dependencies installed, run the focused suite and Node benchmark.

```sh
node_modules/.bin/vitest run tests/regression.test.ts --no-cache
node --import tsx scripts/bench.ts
```

**Local result: 80 tests passed, 0 failed, 0 skipped** with Vitest 4.1.12. Both TypeScript files passed strict ESNext type checking with bundler resolution and Biome lint. This result covers the focused file only.

## What the tests establish

The suite reads [the reference](../public/reference.json) and [the processor export](../public/actual.json) separately. The unchanged Testnet export matches all 1,535 successful classic payments in 1,050 outer transactions across ledgers 6,217,200 through 6,217,969 inclusive. The exclusive end is 6,217,970. The tests call production `verifyPayments` and `parseRecords` with the normal trust check enabled. No test replaces the anchor or generates expected payments from the processor export.

The numbers in test names refer to scenarios in the project brief. The count includes additional mutations and validation cases. It does not imply all 50 requested scenarios are supported.

| Area | Evidence and limits |
| --- | --- |
| Loss and replay (01–14) | Remove rows, a complete multi-payment transaction or a payment at a known page break. Replay rows or a page. Replace operation 3 with a copy of operation 4 in transaction `9a1f0aaa…e6f`. Payment count, distinct transaction count and the asset total stay constant. Both missing and duplicate keys must surface. |
| Fields and identity (15–20, 23–27) | Check diagnostics for exact stroops, asset code, issuer, addresses, muxed IDs, ledger and key changes. A non-Testnet reference must return `UNSUPPORTED`. |
| Transaction context (28–33) | A synthetic failed Horizon operation must be rejected at import. The real export exercises multiple payments, outer fee-bump identity and issuance/redemption rows. Substituting the known inner hash or dropping issuer-side payments must fail. These tests do not decode transaction results. |
| Import and integrity (39, 41, 43–46, 49) | Exercise JSON, CSV, constructed Horizon pages, incomplete exports, reorderings, integer precision and reference changes. Even identical edits on both sides after a successful verification must invalidate trust. |
| Identical siblings (50, partial) | The importer preserves synthetic identical payloads at two different operation indexes. The trusted fixture lacks this exact pair, so full positive verification remains untested. |

Memo values and types (21–22), path payments, account merges, claimable balances, Soroban transfers and custom events (34–38) are outside this suite's verification scope. It also makes no claims about transport recovery (40), raw XDR (42), protocol negotiation (47), independent provider conflict resolution (48), browser behavior or CLI behavior. Removing reference payment rows checks snapshot integrity only. It cannot demonstrate raw ledger continuity.

## Full run

The clean installation passed 213 tests across six files. See [current measurements](BENCHMARKS.md) for Node and browser performance.

## Reproduce the muxed-account comparison

Run `node scripts/differential.mjs --example` to inspect a single recipient or `npm run differential` to compare the full archived window with Horizonless 0.1.0. In the tested version, all 1,535 payments matched when comparing base accounts. Comparing full recipients exposed 108 M-address differences. The comparison measures whether the recipient's subaccount identifier survives conversion. It cannot establish a loss of funds.
