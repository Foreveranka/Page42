# Connect an application reader

Use a trusted local copy of the reader and a disposable store. Page42 runs the callback in the current Node process. Keep external writes and network clients disabled.

## Exercise the adapter

```sh
node --import tsx examples/run.mjs
npm run --silent cli -- test --processor adapter
```

Both use [adaptReader](../examples/adapter.ts). The [runner](../examples/run.mjs) prints the SDK report as JSON. The CLI also supports [CI summaries](CI-INTEGRATION.md). The supplied in-memory reader should match 1,535 operations.

1. Replace `exampleReader` in `examples/adapter.ts` with a callback that feeds the supplied operations to your application and reads its resulting credits. Start from empty state on each run. Wait for all writes before returning.
2. Change `Credit` and the mapping in `adaptReader` to match your store. Produce one [Payment](PAYMENT-SCHEMA.md) for every recorded credit, including retries. Return the actual stored recipient, asset, amount and identity. Filling missing fields from the reference would hide errors.
3. Within Testnet, key each payment by the outer transaction hash and the zero-based position in the original transaction. The input is already filtered, so array position cannot recover this index. Keep muxed addresses intact and convert integer amounts without floating point.
4. Run the CLI again. Check `status` first. A field mismatch includes the operation key, field, expected and received values and a suggested fix. Reproduce against the same snapshot after correcting the reader.

## Prove the adapter detects drift

```sh
npm test -- tests/cli-extra.test.ts
```

The [adapter test](../tests/cli-extra.test.ts) increases the first credit from `20000000` to `20000001` stroops. It expects a single `INCORRECT_AMOUNT` issue even though row counts are unchanged.

The [SDK](SDK.md) supplies only successful classic payment records. This exercise skips fetching, pagination and failed-transaction filtering. To check an existing export from another language, use `verify` with the full range of Testnet ledgers 6217200 through 6217969 inclusive.
