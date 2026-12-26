# Troubleshooting offline checks

Start in the repository root. Use `node --version` and `npm run --silent cli -- doctor`. The CLI requires Node 24+ and installed dependencies. For a fresh installation use the [quickstart](QUICKSTART.md).

| Symptom | Next check |
| --- | --- |
| `tsx` is missing | Include dev dependencies when installing. A completely offline install requires the matching packages in your npm cache. |
| `demo` exits 1 | This is the intended hash-only bug. Compare with `test --processor fixed`. |
| Many missing operations | Confirm your export covers all accounts in Testnet ledgers 6217200–6217969. Preserve sibling operations and count the original index before filtering. |
| Counts match but verification fails | Inspect `issues` for duplicate keys, missing siblings, issuer, amount or muxed-address changes. Run `test --fixture amount --verbose` to see a one-stroop example. |
| Exit 2 | Stop the gate. For real snapshot damage, restore trusted copies of the bundled files and run `npm run rebuild`. The `broken` scenario only changes a local copy in memory. |
| Exit 3 | Check network and operation scope. The offline reference covers successful Testnet classic payments. |
| Exit 4 | Check options, [import format](PAYMENT-SCHEMA.md), file size and report destinations. Existing files are never overwritten. A raw Horizon array needs a `_embedded.records` wrapper for `verify`. |
| Exit 5 or no report | Check local fixture readability, JSON syntax and processor exceptions. Run `npm run --silent cli -- test --processor fixed` to isolate callback failures. Keep CI failed until a fresh check passes. |
| JSON starts with npm banner text | Run `npm run --silent cli -- test --json`. Keep standard error separate. |

For detailed evidence, write `--output` to a new protected file. Share only aggregate Markdown if your data contains identifiers. See the [CLI](CLI.md) and [CI guide](CI-INTEGRATION.md).
