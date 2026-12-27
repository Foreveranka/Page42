# Gate a processor change

The [Page42 workflow](../.github/workflows/page42.yml) gates pushes and pull requests on `adapter`. Manual dispatch also offers `fixed` and `broken`. **Selecting `broken` fails the job** even when the separate comparison confirms the expected bug. Repository branch protection is configured separately.

## Reproduce the gate locally

From a clean checkout, run `npm ci --ignore-scripts --no-audit --no-fund`. Use a fresh report directory per run.

```sh
reports=$(mktemp -d)
npm run --silent cli -- test --processor adapter --offline \
  --output "$reports/page42.json" --markdown "$reports/page42.md"
```

## Compare the processors

Run the [comparison](../scripts/check-ci.mjs) from the repository root. It runs the CLI twice with `test --processor … --offline`. Both [broken](../examples/broken.ts) and [fixed](../examples/fixed.ts) read fresh copies of the same [Horizon payments and pinned Testnet reference](../fixtures/README.md) for ledgers 6217200 through 6217969 inclusive.

```sh
reports=$(mktemp -d)
node scripts/check-ci.mjs "$reports"
```

| Processor | CLI exit | Verdict | Expected | Actual | Matched | Issues |
| --- | ---: | --- | ---: | ---: | ---: | --- |
| broken | 1 | FAIL | 1,535 | 1,050 | 1,050 | 485 × `MISSING_PAYMENT` |
| fixed | 0 | PASS | 1,535 | 1,535 | 1,535 | None |

The broken store retains only the first payment per transaction. The comparison independently collects every subsequent operation key from the reference. Each must appear exactly once as missing with `actual` equal to `absent`. The fixed store includes the operation index in its key.

The comparison exits 0 only when both complete reports and CLI exits agree with the table. It still runs the second processor if the first fails unexpectedly. A crash, truncated report, unexpected pass, different missing key or extra issue fails the check. Never append `|| true` to a required check.

For individual checks, run the following commands separately.

| Command after `npm run --silent cli --` | Expected outcome |
| --- | --- |
| `test --processor fixed` | PASS, 1,535 matched, exit 0 |
| `test --processor adapter` | PASS with the supplied application reader, exit 0 |
| `test --processor broken` | FAIL, 485 missing, exit 1 |
| `test --fixture broken` | INCONCLUSIVE, truncated reference, exit 2 |

To gate your reader, [connect it to the adapter](PROCESSOR-INTEGRATION.md) and keep the workflow's `adapter` default. Recheck the artifact policy before using any private data.

## What CI records

The runner uses Ubuntu 24.04, Node 24.24.0, a lockfile install and actions pinned by commit. Checkout, dependency setup and artifact upload require network access. Payment verification reads the local Testnet snapshot and uses no application credentials. The workflow grants read access to contents, disables persisted checkout credentials and skips the separate live script.

The gate runs directly, preserving its [exit status](CLI.md). The comparison also runs after a failed gate unless the job was cancelled. Two steps use `always()` to keep evidence after either check fails.

- The job summary shows the gate and comparison outcomes, then each available verdict with counts, issue codes and guidance. Missing or empty JSON or Markdown fails the summary step after it displays the other reports.
- The `page42-report` artifact requests seven days of retention for the available JSON and Markdown pairs named `page42` (gate), `page42-broken` and `page42-fixed`. JSON can contain identifiers, addresses and amounts. Keep uploads limited to the bundled public data.

The remaining required steps run doctor, the SDK example, the offline `npm run orbit`, `npm run case37` and `npm run wallet` checks, type checking, `npm run lint`, `node submission/check.mjs`, tests and the web build.

## Validation and sources

On 2026-12-27 a local run of the workflow commands on Node 24.13.0 produced all six reports for each gate choice. In a disposable copy the comparison rejected changed or repeated keys, a different issue code, truncation, an unexpected pass, exits 2–5, a crash without a report and a regression in the fixed processor. Removing one summary still displayed the other two and failed the summary step.

On 2026-12-26 the YAML was parsed locally and its gate and summary shell commands were exercised on macOS with Node 24.13.0. Fixed and adapter returned 0. Broken returned 1. In a disposable copy, a truncated reference returned 2, a different network returned 3 and malformed reference JSON returned 5 with the fallback summary. The [local tests](../tests/cli-extra.test.ts) also assert exit 2 for the damaged reference. See the [hosted workflow runs](https://github.com/Foreveranka/Page42/actions/workflows/page42.yml) for the current result and downloadable artifacts.

Primary references checked 2026-12-26 include [GitHub job summaries](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-commands#adding-a-job-summary), [status checks](https://docs.github.com/en/actions/reference/workflows-and-actions/expressions#always), [npm ci](https://docs.npmjs.com/cli/v11/commands/npm-ci/) and the [Node release index](https://nodejs.org/dist/index.json).

The action pins match [checkout v7.0.1](https://github.com/actions/checkout/releases/tag/v7.0.1), [setup-node v7.2.0](https://github.com/actions/setup-node/releases/tag/v7.2.0) and [upload-artifact v7.0.2](https://github.com/actions/upload-artifact/releases/tag/v7.0.2). To recheck a tag, compare the full workflow SHA with the output of `gh api repos/actions/checkout/commits/v7.0.1 --jq .sha`, substituting the relevant action and tag.
