# Page42 SDK

2026-12-26

Use the [Node.js SDK](../src/sdk.ts) to check a payment processor offline against the bundled Stellar Testnet snapshot. A pass covers only the payments in that snapshot.

## Run the example

From the repository root with dependencies installed and Node.js 24+, run `node --import tsx --input-type=module` with the following TypeScript on standard input. It uses syntax that also runs as JavaScript.

```ts
import { verifyProcessor } from './src/sdk.ts'
import { fixed } from './examples/fixed.ts'
const report = await verifyProcessor({ processor: fixed })
console.log(report.status, report.matched, report.expected, report.actual)
for (const issue of report.issues) console.log(issue.key, issue.message, issue.fix)
```

The snippet prints `PASS 1535 1535 1535`. The [example processor](../examples/fixed.ts) derives the operation index from the Horizon ID, preserves muxed addresses and converts amounts to integer strings in units of 10⁻⁷. See [Processor integration](./PROCESSOR-INTEGRATION.md) to adapt your own processor.

## Inputs and errors

`verifyProcessor({ processor })` passes a fresh array of successful classic Horizon payments to a trusted local callback. The callback runs without a sandbox and returns `Payment[]` or `Promise<Payment[]>`.

The promise rejects if the callback is missing or invalid, throws or rejects, or returns a non-array. File read errors, JSON parse errors and invalid Horizon fixtures also reject it. Invalid payment rows in a returned array produce a report.

For already normalized payments, call `verifyPayments(loadFixture(), payments)` synchronously. `loadFixture()` reads a fresh reference. The [verifier](../src/core.ts) checks its integrity before comparison. For text exports, first call `parseRecords(text)` from [src/import.ts](../src/import.ts). This parser enforces the [import schema](PAYMENT-SCHEMA.md) and throws on malformed input.

To limit detail, pass a nonnegative integer as in `verifyPayments(loadFixture(), payments, { maxIssues: 10 })`. When details are omitted, check `truncated` and `totalIssues`. Even an empty issue list can accompany a failed check if the limit is zero.

## Read the report

Check [Report](../src/types.ts) status first. Equal row counts alone cannot establish a match.

| Status | Meaning |
| --- | --- |
| PASS | All payments match exactly once. |
| FAIL | Comparison found missing, extra, duplicate or mismatched payments. |
| INCONCLUSIVE | The reference is empty, invalid or unverifiable. |
| UNSUPPORTED | The network or operation is outside the supported scope. |
| ERROR | Input validation failed before comparison. |

`expected` and `actual` count reference and submitted rows. `matched` counts reference keys with exactly one correct occurrence. Inspect `issues` for the affected key, explanation and suggested fix.

## Large diagnostic reports

The source-level `verifyPayments` function in `src/core.ts` accepts an optional third argument `{ maxIssues: 100 }`. This bounds retained details, not the number of comparisons. Inspect the status and counts even when details are omitted. The default preserves every issue. This does not limit the size of incoming data or convert the verifier to streaming.
