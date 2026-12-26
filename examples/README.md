# Verify a local payment processor

From the repository root, follow the [quickstart](../docs/QUICKSTART.md) to install dependencies. Run each example separately. All inputs are local public Testnet records.

| Command | Behavior |
| --- | --- |
| `npm run --silent cli -- demo` | [Broken](broken.ts) keeps one payment per transaction. Expect 485 missing and exit 1. |
| `npm run --silent cli -- test --processor fixed` | [Fixed](fixed.ts) keeps the original operation index. Expect 1,535 matches and exit 0. |
| `node --import tsx examples/run.mjs` | [SDK runner](run.mjs) maps application credits using the [adapter](adapter.ts) and prints JSON. |
| `npm run --silent cli -- test --processor adapter` | Runs the same adapter with the CLI reporting options. |
| `npm run --silent cli -- test --fixture broken` | Truncates the reference in memory. Expect INCONCLUSIVE and exit 2. |
| `npm test -- tests/cli.test.ts tests/cli-extra.test.ts` | Exercises SDK, CLI, reporting and a one-stroop error. |

The two processors independently map raw Horizon operations. Their only SDK imports are types. Neither reads the expected payment list. The [verifier](../src/sdk.ts) loads the reference and passes only raw, prefiltered operations to a trusted local callback.

[Connect your reader](../docs/PROCESSOR-INTEGRATION.md) · [SDK](../docs/SDK.md) · [Import schema](../docs/PAYMENT-SCHEMA.md) · [CLI](../docs/CLI.md) · [CI workflow](../docs/CI-INTEGRATION.md)
