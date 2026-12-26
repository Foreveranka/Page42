# How Page42 establishes an expected payment

**Two modes.** [Live](LIVE-VERIFICATION.md) reads 1–30 recent Testnet ledgers and compares Horizon or a scoped export. Its recorded 10-ledger run is available via `npm run orbit`. Both use the same XDR decoder as the older 770-ledger Playground. All fixed interval references below describe Playground.

## Pinned sample

The reference covers Stellar Testnet ledgers **6,217,200 through 6,217,969 inclusive**, written as `[6217200, 6217970)`. It contains 1,535 successful classic payment operations across 1,050 outer transactions. The candidate cannot narrow that interval by omitting a transaction.

## Reproduce the check

From the checkout root with dependencies installed, use Node 24 as configured in CI.

```sh
node scripts/rebuild.ts
node src/cli.ts verify public/actual.json
node src/cli.ts inspect ce42d220c67babe01950656dc27dc92a50dc1ae7c84f3325bf4ff4a0781cb14e --json
```

1. [Rebuild](../scripts/rebuild.ts) reads the archived bytes, reconstructs the ordered reference, checks its pinned digest and compares it with [public/reference.json](../public/reference.json). It writes no replacement files.
2. [Verify](../src/cli.ts) reads the prepared reference, imports the candidate and compares the records. The unmodified sample should report 1,535 expected, actual and matched.
3. Inspect looks up the outer hash in the archive. This example has a successful payment at position 0 in ledger 6,217,200 for 20,000,000 stroops of native XLM. Inspect searches for the hash in metadata bytes before decoding candidate ledgers. It checks the capture digest, but only the first command performs full semantic replay of every ledger.

## From saved ledgers to payments

[The reader](../src/reference.ts) consumes saved RPC data in 77 gzip files of ten ledgers each. It expects consecutive sequence numbers, including ledgers without qualifying payments. The fixed start and end make a missing first or last batch detectable.

1. Decode each ledger's `LedgerCloseMeta` V2 XDR with the Stellar JavaScript SDK. Require protocol 30, the expected sequence, close time and serialized header. Recompute the header hash and check the previous hash against the running chain, starting at the pinned predecessor. Check the first and last ledger anchors.
2. Check the transaction set's parent, the hash of the transaction set and the hash of the result set reconstructed in processing order. The set's envelope order can differ from the order of execution.
3. Derive each transaction ID from the Testnet signature payload. Index envelopes by outer hash and consume each exactly once using the transaction hash in its result. A missing, repeated or unmatched envelope stops replay.
4. For a fee bump, retain the outer hash for identity. Check the wrapped result, inner hash and success status. Read operations and the default source from the inner transaction.
5. Skip failed transactions entirely. Even a successful operation result within a rolled-back transaction cannot contribute a payment. For a successful transaction, check the number and types of results, then extract only operations with a successful classic `payment` result. Preserve their positions in the original operation list.
6. Check the exclusive end and the digest of the complete compressed capture before returning the reference. The application export plays no role in any of these steps.

### Three distinct integrity checks

|Value|What it covers|Where it lives|
|---|---|---|
|Final ledger hash|The header of ledger 6,217,969, linked to the preceding headers during replay|[Reader](../src/reference.ts) and `Reference.hash`|
|Capture SHA-256|The concatenated bytes of the 77 gzip files in ascending order, including data outside the header commitments|[Reader](../src/reference.ts)|
|Snapshot SHA-256|UTF-8 compact JSON in the order `network, start, end, hash, rows`, with each row projected to the six fields below in order|[Trust anchor](../src/trust.ts)|

Recompressing a batch can change the capture digest even if its JSON is equivalent. Reordering reference rows changes the snapshot digest. A normal comparison recomputes the snapshot digest on every call. It does not reread the compressed capture.

## Candidate contract

|Field|Canonical value|
|---|---|
|`key`|64 lowercase hexadecimal characters of the outer transaction hash, a slash and the zero-based operation index. Use original positions 0–99, including gaps left by other operation types.|
|`ledger`|Ledger sequence as a positive integer.|
|`from`|Full operation source address, falling back to the transaction source. Preserve G or M form.|
|`to`|Full destination address, including any multiplexed ID encoded in an M address.|
|`asset`|Literal `native` or case-sensitive `CODE:issuer` with a G issuer.|
|`amount`|Positive decimal integer string in units of one ten-millionth of the asset. For example, `"2.0000000"` on Horizon becomes `"20000000"`.|

[parseRecords](../src/import.ts) accepts a JSON array of canonical rows, comma-separated text with exactly those six headers or a Horizon object containing `_embedded.records`. A bare array is interpreted as canonical data. For a Horizon page, include only successful classic payments. Links are validated when supplied and never followed. A single page may cover only part of the sample.

Horizon operation IDs must remain strings until conversion to `BigInt`. The importer obtains the ledger from `id >> 32n` and the original operation position from `(id & 4095n) - 1n`. It checks supplied muxed IDs against the M address and checks its base key against the G address. It pads decimal fractions to seven places before integer conversion. Avoid converting amounts or identifiers through floating point.

## Reading the outcome

[The verifier](../src/core.ts) validates the reference before evaluating candidate rows. It compares by key, counts occurrences and checks the other five fields. A match requires exactly one occurrence with every field equal. A duplicate cannot earn a match even if one copy is perfect.

If a whole outer hash is absent, the report groups the loss with a transaction issue and lists each missing payment separately. An unexpected key and a missing key in the same transaction can suggest an index error when the remaining fields pair uniquely. These observations do not establish a root cause.

The [same-total demo](DEMO.md) replaces a 2 XLM record with another 2 XLM record. It preserves the count and total while losing one key and duplicating another. Both keys cease to match, leaving 1,533 matches. For boundaries on this evidence, see [limitations](LIMITATIONS.md).
