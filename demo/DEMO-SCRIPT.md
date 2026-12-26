# Page42 · Demo script

[Watch the demo](DEMO.mp4) · [English subtitles](SUBTITLES.srt) · [Narration](VOICEOVER.txt)

## 00:00–00:18 · Can the totals hide a missing payment?

Show the two counts and matching totals in the home preview. Run Same count, same total.

> Could a payment disappear while every total still matches? Your reader recorded 1,535 payments. The count and every asset total agree. But here, two payments of two lumens went to different recipients. Our demo replaces one record with a copy of the other.

## 00:18–00:35 · Find the duplicate

Open the Playground, verify the same input and expand DUPLICATE PAYMENT.

> In the Playground, look at the unique keys. Run verification. Only 1,533 records match. Open the duplicate. We expected one copy of this operation and found two. The other payment is missing.

## 00:35–00:47 · Inspect the missing transaction

Switch to Missing transaction. Run verification and inspect the first issue.

> Now drop an entire transaction. Three payments vanish together. Operation nine comes from a recorded Stellar Testnet transaction.

## 00:47–00:58 · Reset the sample and test a processor

Restore clean data with Fix scenario. Show the two local example processors in succession.

> Fix scenario restores the pinned demo. The clean export passes. The command line catches a different bug. The corrected processor keeps every payment.

## 00:58–01:08 · Read a Testnet window

Select Live and enter 6456930 as the start and 6456940 as the exclusive end. Run Verify on Testnet.

> Now open Live. Pick ten ledgers on Stellar Testnet. With no login, Page42 reads the ledgers and compares their payments with Horizon.

## 01:08–01:22 · Reproduce an omission locally

Hold on the passing comparison, simulate one missing transaction and expand its issue.

> It scanned 445 transactions. All eighteen classic payments match. Remove one transaction from a local copy. The report flags the missing transaction and its missing payment.

## 01:22–01:30 · Restore and verify

Restore the Horizon rows. Keep the passing report and the ledger range visible.

> Restore the Horizon rows. All eighteen match again. Page42 checks Stellar payments, operation by operation.

