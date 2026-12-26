# Turn a live check into a reusable regression test

Use a recent, closed interval during a Testnet reader migration. No wallet, credentials or environment variables are needed. Run from the repository root with Node 24+ after `npm ci --ignore-scripts`.

## Capture once

```sh
npm run --silent live -- --record scan.private.gz > scan.json
node -e "const a=require('./scan.json'); console.log(a.start, a.end, a.report)"
```

Save the SHA-256 printed on stderr separately in a trusted CI configuration. Use a new filename each time. The archive contains provider responses, including unrelated public Testnet transactions. It excludes your imported file. Protect both archive and reports. A pin detects later changes, but cannot authenticate whoever made the recording.

Export the **same** interval from your payment reader in [Page42 format](PAYMENT-SCHEMA.md). The end is exclusive. Pass the full set, even when the reader missed a transaction. Use `[]` for a deliberately empty JSON export. For a scoped export apply the same predicates below. Do not copy expected rows into the processor under test.

```sh
npm run --silent live -- --replay scan.private.gz --sha256 "$PIN" --input reader.json
```

Set PIN to the saved digest. On every change regenerate reader.json from your own saved source inputs before running this check. A static export tests the same historical file again. Use [the adapter](PROCESSOR-INTEGRATION.md) for a runnable reader example with the larger fixed fixture.

## Try the bundled capture without network

```sh
PIN=937456eb673f63eb418edeb23f8cde5fae1a5f39e6a1beca0febea20edd867cd
npm run --silent live -- --replay fixtures/orbit.gz --sha256 "$PIN" > sample.json
node -e "console.log(JSON.stringify(require('./sample.json').actual.slice(1)))" > missing.json
npm run --silent live -- --replay fixtures/orbit.gz --sha256 "$PIN" --input missing.json
```

Expect exit 1 and the missing operation in [the evidence](STELLAR-EVIDENCE.md). This local negative control intentionally edits a copy of Horizon's output. `npm run orbit` exercises both verdicts and the restoration in one command.

## Scope and outcomes

- Online mode uses Stellar Testnet, protocol 30. Supply `--start N --end M` for 1–30 ledgers [N,M). Otherwise M is two below the lower provider tip and N is M minus ten. Retention changes. Remove stale bounds to scan recent data.
- Optional filters combine by AND after capture. `--account` matches exact G or M sender or recipient, `--asset` accepts native or CODE:ISSUER, `--transaction` takes a lower-case outer hash. A hash filter cannot detect a missing unrelated transaction. Out-of-scope files and empty reference scopes cannot pass.
- `--input` accepts JSON or CSV up to 2,000,000 bytes. Live file mode still reads both providers for cross-checks. Only public ledger requests go to the providers. They see IP address, timing and range. Filters and file contents are local. Opening a transaction link separately reveals that hash.
- Exit 0 means PASS within this scope. Exit 1 means FAIL. Exit 2 means INCONCLUSIVE, including bad evidence, outages and invalid arguments. Read report.status or top-level status on errors. Do not deploy on 1 or 2. An omission can trigger both transaction and operation findings. Never sum these as losses.
- RPC batches contain at most five ledgers. Horizon uses ascending cursors with 200 records per page, up to 20 pages. Responses are capped at 32 MiB each, with an 18-second request timeout. Recordings allow up to 96 MiB decoded. On capacity failure split [N,M) into consecutive smaller checks. All parts must pass.
- The web Live tab refreshes over the network. Export rows saves the candidate and Report saves the comparison. For raw response replay use the CLI. Offline Playground is a different fixed sample.
