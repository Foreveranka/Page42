# Gate a processor change

The [Page42 workflow](../.github/workflows/page42.yml) selects `adapter` on push and pull request. Manual dispatch also offers `fixed` and `broken`. Only a successful verification step can lead to a successful job. Repository branch protection is configured separately.

## Reproduce the gate locally

From a clean checkout, run `npm ci --ignore-scripts --no-audit --no-fund`. Use a fresh report directory per run.

```sh
reports=$(mktemp -d)
npm run --silent cli -- test --processor adapter --offline \
  --output "$reports/page42.json" --markdown "$reports/page42.md"
```

Run each negative control separately. Never append `|| true` to a required check.

| Command after `npm run --silent cli --` | Expected outcome |
| --- | --- |
| `test --processor fixed` | PASS, 1,535 matched, exit 0 |
| `test --processor adapter` | PASS with the supplied application reader, exit 0 |
| `test --processor broken` | FAIL, 485 missing, exit 1 |
| `test --fixture broken` | INCONCLUSIVE, truncated reference, exit 2 |

To gate your reader, [connect it to the adapter](PROCESSOR-INTEGRATION.md) and keep the workflow's `adapter` default. Recheck the artifact policy before using any private data. The supplied job also runs the offline Orbit replay after the main gate passes.

## What CI records

The runner uses Ubuntu 24.04, Node 24.24.0, a lockfile install and actions pinned by commit. Checkout, dependency setup and artifact upload require network access. Payment verification reads the local Testnet snapshot and uses no application credentials. The workflow grants read access to contents, disables persisted checkout credentials and skips the separate live script.

The verification command runs directly, preserving its [exit status](CLI.md). After the gate runs, two steps use `always()` to keep evidence on failures.

- The job summary displays status, counts, issue codes and guidance. An absent summary causes a diagnostic and a failed step.
- The `page42-report` artifact requests seven days of retention for full JSON and aggregate Markdown. JSON can contain identifiers, addresses and amounts. Keep uploads limited to the bundled public data.

Doctor, the SDK example, type checking, tests and the web build follow a passing gate. A payment PASS alone does not establish that the whole job passed.

## Validation and sources

On 2026-12-26 the YAML was parsed locally and its gate and summary shell commands were exercised on macOS with Node 24.13.0. Fixed and adapter returned 0. Broken returned 1. In a disposable copy, a truncated reference returned 2, a different network returned 3 and malformed reference JSON returned 5 with the fallback summary. The [local tests](../tests/cli-extra.test.ts) also assert exit 2 for the damaged reference. No hosted GitHub Actions execution, summary rendering or artifact upload was tested.

Primary references checked 2026-12-26 include [GitHub job summaries](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-commands#adding-a-job-summary), [status checks](https://docs.github.com/en/actions/reference/workflows-and-actions/expressions#always), [npm ci](https://docs.npmjs.com/cli/v11/commands/npm-ci/) and the [Node release index](https://nodejs.org/dist/index.json).

The action pins correspond to [checkout v7.0.1, 2026-07-20](https://github.com/actions/checkout/releases/tag/v7.0.1), [setup-node v7.2.0, 2026-12-02](https://github.com/actions/setup-node/releases/tag/v7.2.0) and [upload-artifact v7.0.2, 2026-10-07](https://github.com/actions/upload-artifact/releases/tag/v7.0.2).
