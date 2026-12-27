![Page42 — Check payment exports against Stellar ledgers](submission/assets/readme-cover.png)

# Page42

[![Page42 CI](https://github.com/Foreveranka/Page42/actions/workflows/page42.yml/badge.svg)](https://github.com/Foreveranka/Page42/actions/workflows/page42.yml)

**Find the payment your export missed.** Page42 helps wallet and indexer developers check a Stellar Testnet payment reader against the ledger, identifies the exact operations that differ and saves the evidence for offline regression tests.

[Try the interactive demo](https://page42.vercel.app/#Replay) · [Check live Testnet](https://page42.vercel.app/#Live) · [Watch the 90-second demo](https://page42.vercel.app/demo.mp4) · [Subtitles](demo/SUBTITLES.srt) · [Run a live check](docs/LIVE-VERIFICATION.md) · [Connect a reader](docs/PROCESSOR-INTEGRATION.md) · [CI workflow](docs/CI-INTEGRATION.md)

**Stellar Hacks · Full Orbit** — The [live verification and replay work](HACKATHON-CONTRIBUTIONS.md) builds on a [pre-existing offline verifier](BEFORE-HACKATHON.md).

## Try a real integration

| Case | What to check | Result after repair |
| --- | --- | --- |
| [Stellar Wallet SDK and JS SDK](https://page42.vercel.app/#Replay) | The app stops reading after five payments | All 20 match across four pages |
| [Same total](https://page42.vercel.app/#Replay/Totals) | One duplicate masks an omission in a 37-row export | Exact matches rise from 35 to 37 |
| [Horizonless 0.1.0](https://page42.vercel.app/#Replay/Horizonless) | Base account survives conversion, customer ID is missing | The adapter preserves the full M address |

[Reproduce the SDK reads and inspect the evidence](docs/WALLET.md) · [Share developer feedback](https://github.com/Foreveranka/Page42/issues/new?template=field-test.md)

<a id="reproduce-a-missing-payment"></a>

## How to run

Requires Node.js 24+ and npm. No wallet, API keys or environment variables are needed. Run these commands from the project directory.

```sh
npm ci --ignore-scripts
npm run orbit
```

The demo replays a [recorded Testnet window](docs/STELLAR-EVIDENCE.md) of 445 transactions across ten ledgers. It runs offline after installation.

| Step | Matched payments | Verdict |
| --- | ---: | --- |
| Compare the RPC reference with Horizon | 18 of 18 | **PASS** |
| Remove one transaction from a local copy | 17 of 18 | **FAIL** |
| Restore the captured rows | 18 of 18 | **PASS** |

The missing transaction and missing payment alerts point to the same omission in ledger **6,456,931**, operation **0**. The payment succeeded on Testnet. Only the local copy changed. The demo command succeeds when all three checks behave as expected.

![Page42 identifying the missing operation in a local copy of a Testnet export](submission/screenshots/live-omission.png)

## Check your own reader

Run `npm run dev` and open the URL printed by Vite.

1. Choose **Live → Verify on Testnet**. Page42 reads 1–30 recent ledgers. The end ledger is exclusive.
2. Export the same interval from your own reader as [JSON or CSV](docs/PAYMENT-SCHEMA.md). Match the selected account, asset and transaction filters. Live accepts files up to 2 MB.
3. Select **Compare file**. Inspect each discrepancy by outer transaction hash and zero-based operation index. Check the ledger, sender, recipient, asset and amount before changing the reader.

For a repeatable command-line check, capture the provider responses once. Use a fresh filename and keep the SHA-256 printed on stderr separately.

```sh
npm run --silent live -- --record scan.private.gz > scan.json
node -e "const s = require('./scan.json'); console.log(s.start, s.end, s.report)"
```

Set `PIN` to that digest. Regenerate `reader.json` from your reader for the printed interval after each code change, then run the comparison offline.

```sh
npm run --silent live -- --replay scan.private.gz --sha256 "$PIN" --input reader.json
```

For this command, **0** means the selected payments matched, **1** means a discrepancy was found and **2** means verification was inconclusive. Block a release on either nonzero result. See the [replay guide](docs/LIVE-VERIFICATION.md) for a complete example with a bundled recording.

## Why compare individual operations?

If a reader skips one payment and records an equal payment twice, both the row count and the asset total can still match. In **Playground → Same count, same total**, run verification and open the two findings. Select **Fix scenario** and run again to confirm the correction.

The Playground includes 20 scenarios based on a [fixed 770-ledger archive](fixtures/README.md) with 1,535 successful classic payments. Its CLI and SDK are useful for testing mapping and persistence logic without a live provider.

| Task | Command | Expected result |
| --- | --- | --- |
| Test a sample reader | `npm run cli -- test --processor fixed` | 1,535 matches |
| Keep just one payment per hash | `npm run cli -- test --processor broken` | 485 missing |
| Preserve counts and totals | `npm run cli -- test --fixture siblings` | Missing and duplicate operations |
| Supply a damaged reference | `npm run cli -- test --fixture broken` | Inconclusive |
| Rebuild the reference from ledger metadata | `npm run rebuild` | 770 ledgers |

[CLI reference](docs/CLI.md) · [TypeScript SDK](docs/SDK.md) · [Reader examples](examples/README.md) · [Troubleshooting](docs/TROUBLESHOOTING.md)

## What a pass covers

Page42 reconstructs successful classic payment operations from Stellar RPC ledger metadata and checks the window boundaries against Horizon. It compares each expected operation with Horizon or your file. Reading the full interval makes a transaction visible even when its hash is absent from the export.

- **Scope** — Stellar Testnet, protocol 30. A pass applies only to the chosen window and filters. Path payments, Soroban transfers, memo allocation and customer balances are outside the check.
- **Trust** — RPC and Horizon can share infrastructure. Page42 checks linked headers and transaction results. It does not verify validator consensus or establish customer settlement.
- **Privacy** — Live scans contact public providers. File contents and filters stay local. Reports and recordings can include public addresses, amounts and unrelated transactions. Keep sensitive data out of shared artifacts.

[Architecture](docs/ARCHITECTURE.md) · [Methodology](docs/METHODOLOGY.md) · [Limitations](docs/LIMITATIONS.md) · [Privacy](docs/PRIVACY.md) · [Testnet evidence](docs/STELLAR-EVIDENCE.md)

## Development

```sh
npm run typecheck
npm run lint
npm test
node --import tsx scripts/gates.ts
npm run build
```

Run `npm run browser` with local Chrome for the browser checks. It starts a preview on port 4247 and writes screenshots. Use `npm run preview` to explore the build at `127.0.0.1:4242`.

[Testing](docs/TESTING.md) · [Benchmarks](docs/BENCHMARKS.md) · [Muxed-account comparison](docs/TESTING.md#reproduce-the-muxed-account-comparison) · [Full Orbit guide](docs/HACKATHON.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)

## License

[MIT](LICENSE) covers the original code. Third-party packages, fonts and public Testnet records retain their own terms. See the [dependency inventory](docs/dependencies.csv) and [third-party notices](public/THIRD-PARTY.txt).
