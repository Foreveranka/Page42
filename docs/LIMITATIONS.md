# What a Page42 result means

**Two modes.** [Live](LIVE-VERIFICATION.md) reads 1–30 recent Testnet ledgers and compares Horizon or a scoped export. Its recorded 10-ledger run is available via `npm run orbit`. Both use the same XDR decoder as the older 770-ledger Playground. All fixed interval references below describe Playground.

## Pinned sample

**PASS means the candidate reproduces the six payment fields for the pinned Testnet sample, exactly once per operation.** It cannot establish that a wallet credited a customer, a database committed a write or an application would recover correctly after a crash.

## Scope

|Boundary|Consequence|
|---|---|
|One archived Testnet interval, `[6217200, 6217970)`|A single account, asset subset, different network or different date range cannot be compared as if it were the whole sample. Arbitrary replacement snapshots are rejected.|
|Protocol 30, V2 close metadata, supported envelopes|The full reader stops on incompatible data, including legacy V0 transaction envelopes. Historical coverage and future protocol compatibility remain untested.|
|Successful classic `payment` operations|Path payments, account creation, account merges, claimable balances, Soroban token transfers and custom events are outside the reference. A transaction containing both payment and other operations contributes only the qualifying ones.|
|Operation-level identity|An export that loses the outer hash or original index cannot be reconstructed reliably from amount, time and recipient. Two legitimate operations may share those values.|
|Six fields|Memo type and value, customer mapping, balances, fees, settlement, timestamps, local record IDs and accounting entries receive no verdict. An intact M address alone cannot establish correct customer routing.|
|Prefiltered processor input|The SDK feeds successful Horizon payments to the callback. This bypasses upstream retrieval, pagination, failure filtering and checkpoint recovery. Simulated omissions exercise the resulting row differences.|
|In-memory comparison|The CLI accepts regular files up to 16 MiB for `verify`. The browser checks file size at 16 MiB and text length at 16,777,216 UTF-16 code units. Parsing occurs on the UI thread. Parsing, worker message copies, issue arrays and JSON serialization need additional memory. A Web Worker does not remove these costs.|

## Interpret the result before acting

|Report or CLI outcome|Meaning|Next check|
|---|---|---|
|`PASS` · 0|Every expected key appeared once with matching fields and no extras.|Confirm the candidate came from the actual code path being evaluated.|
|`FAIL` · 1|Valid comparison found discrepancies.|Check network, interval, filters and export completeness before diagnosing the processor.|
|`INCONCLUSIVE` · 2|The reference could not establish the expected set.|Restore the pinned files and run the [full rebuild](METHODOLOGY.md).|
|`UNSUPPORTED` · 3|The verifier encountered unsupported scope such as another network.|Use the supported profile. Some formats reject incompatible data earlier during import.|
|`ERROR` · 4|Invalid candidate, CLI usage, file or import error.|Check the format, values, file path and permissions.|
|Internal error · 5|Unexpected exception outside a normal verification result.|Check the checkout and dependencies. Preserve a sanitized reproduction.|

Use exit zero as an acceptance gate only for `test` and `verify`. Listing fixtures or inspecting a transaction can succeed without verifying a candidate. A rejected SDK promise also gives no passing verdict.

## Ways to misread the evidence

- **A common error can survive.** The reference and candidate may depend on shared infrastructure or SDK behavior. A callback can also return the published answer without exercising the real processor. Review the source of both inputs.
- **A digest has a trust boundary.** The pins detect changes relative to the checked-out code. Anyone who controls the code and all fixtures can replace both. Replay does not independently validate consensus, transaction signatures or the source provider.
- **A candidate can lose context.** Canonical rows carry no network field. A Testnet label or link on a Horizon page can contradict the expected network, but a matching label cannot authenticate provenance. Ensure the export covers the full interval.
- **Issue counts can overlap.** One absent transaction containing three payments produces a transaction finding and three payment findings. An incorrect index can also produce missing and extra keys. Do not sum issues as lost payments or monetary loss.
- **Import and SDK checks differ.** The text importer enforces a strict schema, checksums and positive amounts. Direct callers supply typed records to the comparator. For example, a processor returning zero stroops can trigger a mismatch while a text import rejects that amount.
- **A demo mutation is controlled evidence.** The [test notes](TESTING.md) describe the exercised cases. Injected failures, synthetic scale tests and local timings do not estimate production incident rates, throughput or user adoption.
