# Page42 · Full Orbit submission kit

![Page42 — Find the missing payment](assets/open-graph.png)

**English application draft · 26 December 2026**  
For the tested workflow, see the [run instructions](../README.md#how-to-run), [90-second demo](../demo/DEMO.mp4) and [observed Testnet transactions](../docs/STELLAR-EVIDENCE.md).

[Reproduction guide](../docs/HACKATHON.md) · [Live scan results](observation.json) · [Assets](#media) · [Release checks](#repository-checklist)

## Project name

Page42

## Tagline

Find the payment your export missed.

## One-sentence pitch

Page42 helps developers find missing, repeated or changed payments by comparing their export with a read-only scan of Stellar Testnet ledgers.

## Short description

A Stellar transaction can contain several payments. Save one row per transaction and the rest can disappear. Page42 reconstructs successful classic payments from ledger data, compares them with Horizon or your export, and points to the exact operation behind a difference.

## Long description

Suppose your payment reader restarts midway through a page. It returns a valid file. How would you tell whether it skipped a transaction? Counting records helps until a duplicate takes the place of a missing payment of equal value.

Page42 gives you a second view of the same ledger window. Choose up to 30 Stellar Testnet ledgers. Page42 reads the closed ledgers over RPC, checks their continuity and builds the expected list of successful classic payments. It compares that list with the Horizon feed or a local export. A transaction hash tells you which transaction to inspect. The original operation index tells you which payment inside it is at issue.

In our ten-ledger example, all 18 payments matched. We removed one transaction from a local copy. The report identified the missing transaction and its single payment. Restoring the original Horizon rows brought the comparison back to 18 matches. The network data stayed unchanged throughout.

The Full Orbit work brings that test to recent Testnet activity. Our earlier verifier used an archived sample. Both modes check specific payment fields. Neither can tell you whether a customer's account was credited.

## Problem statement

A reader can produce well-formed rows while omitting a whole transaction, merging sibling operations or dropping a muxed recipient ID. A total alone cannot identify which record changed. Generating both sides of a test with the same reader can reproduce its mistake twice.

## Solution

Build the expected rows from ledger close metadata, then compare the candidate one operation at a time. If a row is absent, inspect its outer hash and index, check scope and pagination, correct the reader and rerun the same range. A discrepancy is a reason to investigate the export. It is insufficient evidence of financial loss.

## Target audience and market fit

Wallet backend engineers, indexer maintainers and payment integration teams are the intended users. The first use case is testing a reader change before merging it. A team can supply an export without replacing its data pipeline. This is a market hypothesis. The next validation step is to have maintainers run a known regression against their own Testnet exports and measure time to identify the affected operation. We make no adoption, revenue or incident-rate claims.

A concrete example of the reporting risk appears in [Stellar Disbursement Platform PR #1139](https://github.com/stellar/stellar-disbursement-platform-backend/pull/1139), reviewed on 26 December 2026. Its authors describe receiver queries that excluded direct payments from statistics and CSV output. That example motivates checking completeness. We have not tested Page42 against that system.

## Why Stellar

Stellar exposes ledger close metadata through RPC and payment-related operations through Horizon. A single envelope can carry multiple operations, and a fee bump wraps another transaction. Preserving the outer hash, original index, full muxed addresses and asset issuer allows a developer to inspect differences that a transaction count or a list of asset codes would obscure.

## Technical architecture

![Data flow from the RPC reference and candidate to a six-field report](assets/architecture.png)

1. The [live reader](../src/live.ts) checks network identity and retained history for an inclusive start and exclusive end. It reads RPC ledgers and compares the boundaries with Horizon.
2. The [XDR decoder](../src/ledger.ts) uses the Stellar JavaScript SDK to associate envelopes with transaction results and extract successful classic payments. The reference does not consume Horizon payment rows.
3. A separate [Horizon mapper](../examples/fixed.ts) normalizes the candidate. A local JSON or CSV export can replace that candidate. The current scan still contacts both services.
4. The [comparator](../src/core.ts) checks one occurrence per operation key, then ledger, sender, recipient, asset and integer amount. The [browser worker](../web/liveWorker.ts) keeps the capture available for local comparisons.

## Innovation and competitive advantage

A short script can compare two prepared lists. The harder part is generating expected rows without relying on the reader under test. Page42 combines replay of ledger metadata, a second input path and an explicit local failure case. A developer can isolate an omitted transaction on a recent window and restore the same input without moving funds. The advantage depends on the reader preserving operation identity.

## What was built during Full Orbit

| Before Full Orbit · 13 December 2026 | Full Orbit contribution · 26 December 2026 |
|---|---|
| Frozen 770-ledger replay with 1,535 payments | Bounded live scan of 1–30 Testnet ledgers with RPC and Horizon boundary checks |
| Offline CLI, SDK, browser playground and six-field comparison | Live CLI and browser controls for selecting the interval, filtering and comparing a matching export |
| Existing missing-transaction detection and equal-total fixtures | Apply an omission to a clean live candidate, inspect the missing operation and restore the captured rows |

The [preserved Bridge draft](BUILD-YOUR-BRIDGE.original.md) is historical. Its event instructions and relative links belong to the original checkout. Prior participation or submission has not been established. AI assistance was used in preparing code, copy and graphics. Review the complete contribution and assistance disclosure before submission.

## Working features and blockchain evidence

Run `npm run orbit` to reproduce the recorded check offline. The [capture and replay guide](../docs/LIVE-VERIFICATION.md) explains how to repeat it with a new window and your own export.

The [26 December 2026 observation](observation.json) records a ten-ledger comparison over `[6456930, 6456940)`. Page42 scanned 445 transactions. The RPC reference and Horizon candidate matched on 18 payments. Removing one transaction locally yielded 17 matches and one missing payment. A separate file-mode check using the original 18 Horizon rows as a JSON export passed. It exercises the import path with the same data source.

[Public transaction at ledger 6456931](https://horizon-testnet.stellar.org/transactions/3c0fa10adee118d81a6ff32dfebf158ace2f08c3504437a4f74066770d22cc7d) · [Recorded steps and source links](../docs/HACKATHON.md)

Page42 reads public Testnet records. This hash identifies observed third-party activity. We generated no transaction, signed nothing and deployed no contract. The missing record was deliberately introduced off-chain.

## Known limitations

- Only successful classic payment operations on supported Testnet ledger metadata qualify. Path payments, Soroban transfers, memo routing and balances are outside scope.
- PASS describes six fields for the chosen scope. It cannot establish consensus, customer crediting, settlement or full historical coverage.
- RPC and Horizon may share infrastructure. History expires and provider errors can prevent a verdict. A new window will generally produce different data.
- A partial export can look like a missing payment. Check the range, account, asset and transaction filters first. Reports can contain sensitive identifiers.

## Installation instructions

From the project root with Node.js 24 or newer and npm, run the following commands.

```sh
npm ci --ignore-scripts
npm run dev
```

Open the local Vite URL and select **Live**. To use the command line instead, run `npm run --silent live`. See the [fixed-range and file commands](../docs/HACKATHON.md#reproduce-the-check).

## Demo description

For a live walkthrough, open **Live** and select a retained window with payments. Click **Verify on Testnet**. When the inputs agree, choose **Simulate missing transaction**. Expand the transaction and payment findings, then compare the key with the payment evidence. Select **Restore Horizon rows** and show the original result again. Use **Compare file** for the same interval to demonstrate an integration. The omission changes only a local copy. The [local video file](../demo/DEMO.mp4) is a separate artifact. Check its final cut against this walkthrough before using it.

## Future roadmap

1. Test with maintainers' own Testnet exports and document where field mapping fails.
2. Test automatic splitting of dense ledger ranges and verify that no payment is lost at a boundary.
3. Evaluate an additional independently operated data source and add coverage for path payments only after specifying their distinct semantics.

## Copy by character count

These are requested writing lengths. Actual portal constraints require a separate form check. Each plain-text file contains exactly the indicated number of characters including spaces, with no trailing newline.

[50](copy/50.txt) · [100](copy/100.txt) · [160](copy/160.txt) · [300](copy/300.txt) · [500](copy/500.txt) · [1,000](copy/1000.txt) · [2,000](copy/2000.txt)

## Social post draft

Did every payment make it into the export? Page42 matched 18 classic payments across 10 Stellar Testnet ledgers. We removed one transaction locally. The report pointed to the exact missing operation. Built for Full Orbit on top of our offline verifier.

## Media

| Deliverable | Source | Render |
|---|---|---|
| Project logo | [SVG](assets/logo.svg) | [1024 × 1024](assets/logo.png) |
| Open Graph | [SVG](assets/open-graph.svg) | [1200 × 630](assets/open-graph.png) |
| Social banner | [SVG](assets/social-banner.svg) | [1500 × 500](assets/social-banner.png) |
| Architecture | [SVG](assets/architecture.svg) | [1600 × 900](assets/architecture.png) |
| README cover | [SVG](assets/readme-cover.svg) | [1600 × 560](assets/readme-cover.png) |
| Demo thumbnail | [SVG](assets/demo-thumbnail.svg) | [1920 × 1080](assets/demo-thumbnail.png) |

**Full Orbit product screenshots** · Real local browser run on 26 December 2026, using the same ledger range as the CLI observation. The browser fetched a separate capture.

| Horizon comparison | Simulated local omission |
|---|---|
| ![18 expected, 18 recorded, PASS](screenshots/live-pass.png) | ![18 expected, 17 recorded, FAIL](screenshots/live-omission.png) |

After restoring the Horizon rows, we exported the 18 records and loaded them again using **Compare file**. [View the local file result](screenshots/live-file.png).

**Earlier product screenshots** · [Offline playground](screenshots/Playground1440.png) · [Expanded finding](screenshots/issue.png) · [Operation inspector](screenshots/operation.png). These depict the original archived sample.

The original submission mark adapts Page42's stacked-page motif with a displaced entry. SVGs embed Geist and Geist Mono where used. Their [font](assets/geist-OFL.txt) and [monospace font](assets/geist-mono-OFL.txt) licenses are included. From the root, `node submission/render.mjs` regenerates the artwork using Playwright and Chrome. `node submission/screens.mjs` checks the browser flow while the example range remains available. Add `--save` only when intentionally replacing the dated captures.

## Repository checklist

- [x] Preserve the earlier draft and distinguish existing functionality.
- [x] Check character counts, graphic dimensions and the recorded comparison using `node submission/check.mjs`. Add `--sources` in the original workspace to compare against the baseline manifest and local reports.
- [x] Verify the final checkout, build, tests, release contents and installation commands together.
- [ ] Review the [MIT license](../LICENSE), third-party notices, Testnet redistribution terms, excluded research files and report privacy.
- [ ] Confirm ownership, contribution history, public access and permanent source links before sharing a repository.

## Submission checklist

- [x] Check the [official event page](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail) and [rules](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/rules) directly. The submission deadline is 29 December 2026 at 20:00 UTC.
- [ ] Confirm deadline, team registration, prior work, AI disclosure, video terms and whether a read-only integration satisfies the evidence requirement. Never present an observed transaction as our own.
- [ ] Verify field lengths and media limits in the signed-in form. Confirm the final repository, demo and video URLs, permissions and playback.
- [ ] Review all pasted text and images for accuracy and private information. Obtain explicit authorization before publishing or submitting.
