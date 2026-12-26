[Watch the 90-second demo](demo/DEMO.mp4) · [English subtitles](demo/SUBTITLES.srt) · [Before Full Orbit](BEFORE-HACKATHON.md)

# Page42 · Stellar payment regression tests

**Did your reader record every payment?** Check your export against a continuous Stellar Testnet ledger window, isolate missing operations and reproduce the failure offline. For engineers migrating payment ingestion or changing a reader. No keys, sign-in or wallet required.

## How to run

Use Node 24+ with npm. No environment variables required. Tested locally with Node 25.6.

```sh
npm ci --ignore-scripts
npm run orbit
```

The offline demo replays a [recorded Testnet comparison](docs/STELLAR-EVIDENCE.md). Expect **18/18 → 17/18** after a controlled local omission. It exits successfully only when the clean and deliberately broken checks behave as expected. Use `npm run live` for a fresh, read-only scan. Use `npm run dev` to open the web interface and choose **Live → Verify on Testnet → Simulate missing transaction**. RPC history expires. A failed fetch cannot produce PASS.

[Full Orbit changes](HACKATHON-CONTRIBUTIONS.md) · [Live guide](docs/LIVE-VERIFICATION.md) · [CLI](docs/CLI.md) · [SDK](docs/SDK.md) · [CI](docs/CI-INTEGRATION.md) · [Limits](docs/LIMITATIONS.md)

![Live Testnet result](docs/screens/Live1440.png)

## Offline Playground

A payment disappears. Another one for the same amount gets recorded twice. The count and asset totals still match. Page42 identifies the missing and repeated operations by outer transaction hash and operation index.

## Start here

Use Node 24 or newer with npm. This workspace was tested on macOS with Node 25.6.0.

```sh
npm ci --ignore-scripts
npm run dev
```

Open the local URL printed by Vite. Choose **Playground → Same count, same total → Run verification**. Open an issue to compare the two values and inspect the transaction. Select **Fix scenario** to load the clean example, then run again. To create your own case, select a candidate row and change its amount, duplicate it or remove its entire transaction. This only edits in-memory demo records.

|Check|Command|Expected|
|---|---|---|
|Rebuild from 77 compressed ledger batches|npm run rebuild|1,535 rows, 770 ledgers|
|Run the independent example|npm run cli -- test --processor fixed|PASS, exit 0|
|Deliberately keep one payment per hash|npm run cli -- test --processor broken|FAIL, 485 missing, exit 1|
|Keep both transaction count and asset totals unchanged|npm run cli -- test --fixture siblings|FAIL, missing and duplicate|
|Change reference integrity|npm run cli -- test --fixture broken|INCONCLUSIVE, exit 2|
|List the 20 scenarios|npm run cli -- fixtures|Scenario identifiers|
|Verify a candidate|npm run cli -- verify public/actual.json --json|PASS|
|Inspect an archived transaction|npm run cli -- inspect 9a9f99fa09f6c1b833f47ee1ac9e10f47d794de2a0624da685ad0f63045f4992|Envelope and result evidence|

Use `npm run --silent cli -- ... --json` for machine-readable stdout. Add `--output new-report.json` for a new file, or `--verbose` for issue details. Treat all nonzero codes as a closed gate. 3 means unsupported, 4 input error and 5 internal failure.

## Plug in a reader

In a TypeScript file in the project root, adapt your existing trusted local callback. This is a local package, unpublished on npm.

```ts
import { verifyProcessor } from './src/sdk.ts'
import { fixed } from './examples/fixed.ts'

const result = await verifyProcessor({ processor: fixed })
console.log(result.status, result.matched)
process.exitCode = result.status === 'PASS' ? 0 : 1
```

Run it with `node --import tsx your-file.ts`. Your callback receives successful classic payment **Horizon records** from the full interval, with no expected rows attached. It should return canonical records. This entry point tests mapping and persistence logic, not your network fetch loop. For other readers export the same interval as JSON or CSV. See [independent examples](examples/README.md), [CI workflow](.github/workflows/page42.yml), and [testing](docs/TESTING.md).

## Six fields

|Field|Encoding|
|---|---|
|key|64 lowercase hex characters, slash, zero-based index in the original transaction|
|ledger|Integer sequence, decimal digits in CSV|
|from, to|Full checksummed G or M addresses|
|asset|native or CODE:issuer|
|amount|Positive integer **string** in units of 10⁻⁷, no decimal point|

Use the six exact field names. See [candidate](public/actual.json) and [raw input](fixtures/horizon.json). Import files up to 16 MiB with the CLI. Use only the same Testnet scope. A filtered account export would be reported as missing records. Reports can contain raw identifiers. Never submit secret keys.

## Why use it?

The [Horizonless comparison](scripts/differential.mjs) can be reproduced with `npm run differential` or `node scripts/differential.mjs --example`. At version 0.1.0, all 1,535 rows matched at the base account level. Requiring full recipients exposed 108 M-address differences. This is a semantic difference in the tested output, not evidence of lost funds. A short script suffices to compare already-correct lists. Page42 supplies the replayed expectations, difficult examples and failure explanations.

## Playground scope and trust

Protocol 30, Stellar Testnet ledgers 6217200–6217969 inclusive. The replay in [reference.ts](src/reference.ts) verifies the archived sequence, hash chain, transaction sets, results and archive digest. The CLI and browser use a pinned digest of the 1,535 derived rows. Run the rebuild separately to validate the archive. A trusted copy of the code and pins is required.

No consensus verification, memo allocation, customer ownership, path payments, custom Soroban transfers or fiat settlement. The 20 scenarios share one window. The fault injections modify local copies only. Browser imports stay in the current tab. After loading, checks can run offline while that tab remains open.

## Build and verify

```sh
npm run typecheck
npm run lint
npm test
node --import tsx scripts/gates.ts
npm run build
npm run browser
npm run preview
```

The browser test starts a preview on port 4247, requires local Chrome and writes screenshots. For profiling run `npm run bench`. The preview serves dist on 127.0.0.1:4242. Deploy only the static dist folder after review.

[Architecture](docs/ARCHITECTURE.md) · [Methodology](docs/METHODOLOGY.md) · [Performance](docs/BENCHMARKS.md) · [Privacy](docs/PRIVACY.md) · [Limits](docs/LIMITATIONS.md) · [Provenance](fixtures/README.md) · [Demo](docs/DEMO.md) · [Full Orbit](docs/HACKATHON.md)

![Issue drill-down](docs/screens/issue.png)

[MIT](LICENSE) for original code. Third-party code, fonts and public Testnet records retain their own terms. [Dependency inventory](docs/dependencies.csv) and [notices](public/THIRD-PARTY.txt). Review archive redistribution before public release.
