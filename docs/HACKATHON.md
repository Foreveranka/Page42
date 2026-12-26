# Page42 · Stellar Hacks Full Orbit

![Page42. Check payment exports against Stellar ledgers.](../submission/assets/readme-cover.png)

**Did your reader record every payment?** Page42 checks a short range of Stellar Testnet ledgers against Horizon or your local export. It tells you which successful classic payments are missing, repeated or different.

[Application copy and checklists](../submission/README.md) · [Captured comparison](../submission/observation.json) · [Scan implementation](../src/live.ts)

## What changed for Full Orbit

On 13 December 2026, Page42 already had an offline comparison engine, a browser playground, CLI and SDK examples, and a [frozen 770-ledger sample](../fixtures/README.md). The sample, the equal-total example and the ability to detect missing transactions predate this entry. The [earlier Bridge draft](../submission/BUILD-YOUR-BRIDGE.original.md) documents that scope. Its presence alone does not establish a prior submission.

The new [live command](../scripts/live.ts) reads **1 to 30 Testnet ledgers** and checks the resulting payments against a separately read Horizon feed or a local file. You can narrow the comparison by account, asset or transaction. A controlled demo removes one transaction's payments locally after checking that the sources agree. This lets a developer repeat a failure on recent data without sending a transaction.

## See the live result

![A local omission changes the browser result to FAIL with 17 of 18 payments recorded.](../submission/screenshots/live-omission.png)

In the browser, open **Live**, select **Verify on Testnet** and wait for a matching window. Choose **Simulate missing transaction**, then **Restore Horizon rows**. The browser keeps the same capture for both comparisons. [View the clean result](../submission/screenshots/live-pass.png).

## Reproduce the check

Use Node.js 24 or later and npm from the project root. Run the recorded comparison first. The replay reconstructs the two data sources, simulates a missing transaction and restores the original rows. It works after the recorded window expires.

```sh
npm ci --ignore-scripts
npm run orbit
```

For a fresh read-only comparison, run the following command.

```sh
npm run --silent live
```

Read the returned `start` and exclusive `end`. Reuse both to compare the same window. The following example uses our recorded range while it remains available. Run each command separately. The middle command deliberately exits with code 1.

```sh
npm run --silent live -- --start 6456930 --end 6456940
npm run --silent live -- --start 6456930 --end 6456940 --drop
npm run --silent live -- --start 6456930 --end 6456940
```

For your own reader, append `--input payments.json` to the first command with matching bounds. Supply a [six-field export](PAYMENT-SCHEMA.md) for the entire selected scope. Even with a local file the scan needs network access. The file stays local. Treat reports as sensitive because they include records and public addresses.

## A recorded example

On 26 December 2026 the scan covered ledgers 6,456,930 through 6,456,939 inclusive. Two captures had identical reference rows and ledger hashes. The [summary](../submission/observation.json) preserves the retrieval times and terminal hash.

| Input | Expected | Observed | Matched | Result |
|---|---:|---:|---:|---|
| Horizon feed | 18 | 18 | 18 | PASS |
| Local copy with one transaction omitted | 18 | 17 | 17 | FAIL |

[Horizon transaction record](https://horizon-testnet.stellar.org/transactions/3c0fa10adee118d81a6ff32dfebf158ace2f08c3504437a4f74066770d22cc7d) · [Ledger 6,456,931](https://horizon-testnet.stellar.org/ledgers/6456931)

The transaction succeeded on Testnet. Operation 0 disappeared only from the local copy. The transaction and payment alerts describe one omission. Page42 observed public activity and did not create, sign or submit the transaction. No wallet or contract deployment was involved.

## How to interpret the result

![RPC reference and candidate converge on operation-level comparison.](../submission/assets/architecture.png)

[Stellar RPC getLedgers](https://developers.stellar.org/docs/data/apis/rpc/api-reference/methods/getLedgers) supplies ledger close metadata. The [decoder](../src/ledger.ts) checks the hash chain, associates transaction results with envelopes and extracts successful classic payments. The live reader checks the boundaries against Horizon. [Horizon payments](https://developers.stellar.org/docs/data/apis/horizon/api-reference/list-all-payments) includes additional operation types, so the candidate must use the same filter. The API references and transaction record were checked on 26 December 2026.

PASS covers each outer transaction hash and original zero-based operation index exactly once, plus ledger, sender, recipient, asset and integer amount. A discrepancy calls for checking export scope and filters before diagnosing a bug. Provider errors or an empty reference cannot establish a pass. Both services may share infrastructure. This check cannot validate consensus, customer crediting, balances, path payments or Soroban transfers.

If history expires, select a newer range. To see the separate **pre-existing offline example**, run `npm run cli -- test --fixture transaction` and then `npm run cli -- test --processor fixed`. The first removes three payments from one transaction and the second checks all 1,535 archived payments.
