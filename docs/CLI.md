# Offline CLI

Run `npm run --silent cli -- <command>` from the repository root. Use `--help` for the installed command list and `--version` for the package version. This [entry point](../src/cli.ts) uses the bundled Testnet window. The separate `npm run live` script is outside the offline CLI and the CI job.

| Command | What it does |
| --- | --- |
| `doctor` | Checks Node 24+, compares the canonical export to the anchored reference, then normalizes and compares the raw Horizon export. Stops on the first problem. |
| `demo` | Runs the broken processor and shows an example missing operation. Expected exit 1. |
| `test --processor fixed` | Runs the default reader. Use `broken` for the deliberate hash bug or `adapter` for application credits. |
| `fixtures` | Lists scenario IDs, descriptions and the half-open ledger interval. |
| `test --fixture amount` | Injects a one-stroop change. Replace `amount` with an ID from `fixtures`. |
| `verify public/actual.json` | Compares one local [JSON, CSV or Horizon export](PAYMENT-SCHEMA.md) up to 16 MiB. |
| `inspect <hash>` | Reads archived evidence for a 64-digit hexadecimal transaction hash without the operation suffix. |

Choose one of `--fixture` and `--processor`. Both apply only to `test`. Doctor checks the derived files. Run `npm run rebuild` to replay the ledger archive.

## Save evidence

```sh
reports=$(mktemp -d)
npm run --silent cli -- test --processor fixed --offline \
  --output "$reports/payments.json" --markdown "$reports/summary.md"
cat "$reports/summary.md"
```

`--json` selects JSON stdout. `--quiet` suppresses normal stdout while preserving report files. `--verbose` adds individual issues to plain output. `--no-color` and `--offline` make the defaults explicit. Treat detailed reports and verbose output as private.

`--output` writes JSON. `--markdown` writes counts, exit code and guidance for doctor, demo, test and verify. Both require distinct new files in existing directories. Check the process exit even if a file exists. A write failure can leave a partial set of files. Parsing and startup failures may produce no report. Use `--json` for structured CLI errors once the CLI has started.

| Exit | Meaning |
| ---: | --- |
| 0 | PASS or successful informational command |
| 1 | FAIL, payment discrepancies |
| 2 | INCONCLUSIVE, reference cannot support a verdict |
| 3 | UNSUPPORTED, verifier rejected the scope |
| 4 | ERROR, input, options or output path rejected |
| 5 | Internal error, including unreadable bundled data during verification |

Use a verification command for a [CI gate](CI-INTEGRATION.md). Keep every nonzero exit fatal. [Troubleshooting](TROUBLESHOOTING.md)
