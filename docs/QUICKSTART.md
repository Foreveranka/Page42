# Catch a missing payment

A transaction can contain several payments. A processor that saves only the first one loses 485 payments in this [frozen Testnet sample](../fixtures/README.md). Reproduce the bug locally with Node.js 24+ and npm from the repository root.

## Install and check the sample

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run --silent cli -- doctor
```

Installation needs a registry connection or a populated npm cache. The verification commands use local files. A healthy sample reports `PASS` and 1,535 matches. If setup fails, see [troubleshooting](TROUBLESHOOTING.md).

## Reproduce the bug

```sh
npm run --silent cli -- demo
```

Expect exit **1**. The [broken processor](../examples/broken.ts) records 1,050 payments. Look at the example ending in `/24`. The transfer is present in the reference but absent from the processor output. To inspect the archived transaction, copy the hash before the slash.

```sh
npm run --silent cli -- inspect 9a9f99fa09f6c1b833f47ee1ac9e10f47d794de2a0624da685ad0f63045f4992
```

## Check the fix

```sh
npm run --silent cli -- test --processor fixed
npm run --silent cli -- test --processor adapter
```

Both should return **0**. The [fixed reader](../examples/fixed.ts) keeps the original operation index alongside the transaction hash. The [adapter](../examples/adapter.ts) maps application credits into six comparable fields.

[Connect your processor](PROCESSOR-INTEGRATION.md) · [Verify an export](CLI.md) · [Gate a change in CI](CI-INTEGRATION.md)

## Local timing sample

On 2026-12-26 a fresh directory on macOS arm64 with Node 24.13.0 and npm 11.6.2 took 13.55 s for `npm ci --offline --ignore-scripts --no-audit --no-fund` using an existing npm cache. In sequence, the fixed CLI check took 2.41 s, the failing demo 0.99 s, doctor 2.26 s and `node --import tsx examples/run.mjs` 1.29 s. These are single wall-clock measurements of the commands. Download time, user comprehension and time to connect an external application were unmeasured.
