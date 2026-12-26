## Full Orbit film

[90-second English demo](../demo/DEMO.mp4) · [Subtitles](../demo/SUBTITLES.srt) · [Capture guide](../demo/RECORDING-GUIDE.md). The voice is synthetic. The film combines captured app states with animated illustrations and condenses the provider wait. Use `npm run orbit` to reproduce the live section offline. The earlier walkthrough follows.

# Page42 demo

A live terminal walkthrough and a recording script. The payment data comes from a frozen Stellar Testnet capture. The faults are injected locally. No wallet, signature or live network request is needed for the replay.

## Prepare the screen

Use a checkout with dependencies installed. Run commands individually from the project root. Leave the output visible even when the exit status is nonzero. Use only public fixtures on screen. Open [the fault definitions](../src/scenarios.ts), [broken processor](../examples/broken.ts) and [fixed processor](../examples/fixed.ts) beside the terminal. Preload commands in separate tabs and execute them on cue.

```sh
npm run cli -- test --fixture clean
npm run cli -- test --fixture same-total --verbose
npm run cli -- test --fixture transaction
npm run cli -- test --fixture muxed --verbose
npm run cli -- test --fixture broken
npm run cli -- test --processor broken
npm run cli -- test --processor fixed
```

## 90-second live run

|Time|Action and evidence|Say|
|---|---|---|
|00–10|Show the clean run and 1,535 matches.|“Your reader recorded 1,535 payments. If the totals still match, can one recipient's payment be missing?”|
|10–25|Show `same-total`. The first row, `ce42d220…/0`, is replaced by a copy of `5ac015e8…/0`. Each is 20,000,000 stroops of native XLM. The destinations differ.|“I’ll replace one two-lumen payment with a second copy of another. Same count, same totals in every asset.”|
|25–40|Run it. Highlight `DUPLICATE_PAYMENT` and `MISSING_PAYMENT`. The transaction alert groups the same loss.|“This key appears twice. That key disappeared. Both lists have 1,535 rows, but only 1,533 match exactly.”|
|40–55|Run `transaction`. Show 1,532 rows, one missing transaction and three missing payments.|“If I ask only about hashes my app saved, I never ask about this transaction. The ledger sample still has all three payments.”|
|55–65|Run `muxed`. Show the expected M address and actual G account.|“The underlying account is right. The subaccount identifier is gone.”|
|65–75|Run `--fixture broken`. Show `INCONCLUSIVE` and `INVALID_REFERENCE`.|“Now I removed a row from the reference. Page42 stops before judging the processor.”|
|75–85|Run the two `--processor` commands. Show 1,050 versus 1,535 rows.|“This separate bug keeps only one payment per transaction. Preserve each operation and all 1,535 match.”|
|85–90|Hold the passing report and Testnet label.|“Run this sample before shipping a change to your Stellar payment reader.”|

The broken reference scenario truncates a copy of the normalized rows. The [archive reader](../src/reference.ts) checks missing ledgers separately. The fast comparison checks a [pinned digest](../src/trust.ts) of the prepared reference. Restoring demo inputs leaves external data untouched.

### Optional close-up for the missing transaction

Run this in the project root to show the blind spot in a candidate-derived count. The first count deliberately discards unseen hashes. The last count keeps the full reference.

```sh
node --input-type=module <<'JS'
import { readFileSync } from 'node:fs'
const read = name => JSON.parse(readFileSync('public/' + name + '.json', 'utf8'))
const { rows } = read('reference')
const actual = read('actual').filter(r => !r.key.startsWith(
  '9a9f99fa09f6c1b833f47ee1ac9e10f47d794de2a0624da685ad0f63045f4992/'
))
const hash = row => row.key.split('/')[0]
const known = new Set(actual.map(hash))
console.table({
  expectedFromKnownHashes: rows.filter(r => known.has(hash(r))).length,
  recorded: actual.length,
  expectedFromLedgerRange: rows.length
})
JS
```

The counts are 1,532, 1,532 and 1,535. The first two agreeing says nothing about completeness.

## Video narration · target 2–4 minutes

**Open on the clean report.**

Imagine you’re migrating a wallet’s Stellar payment reader. You run the new version against a familiar sample. It records fifteen hundred and thirty-five payments. The count matches. Totals match for every asset. What would convince you that the right records survived?

**Show the two operations and run the substitution.**

Here are two real Testnet payments. They move two lumens each in opposite directions. I’ll introduce a mistake in a copy of the export. I’ll remove the first payment and write the second one twice.

Watch the totals. Nothing changes. Now look at the report. This operation appears twice, and the other operation is missing. We can take the exact transaction hash and operation position back to our reader and investigate.

**Show the ledger range and remove a transaction.**

Where does the expected list come from? If our application drops a whole transaction, its own list of hashes will leave that transaction out of the investigation. Here that gives us fifteen hundred and thirty-two records on both sides.

Page42 starts with a fixed range of seven hundred and seventy Stellar Testnet ledgers. We can rebuild the reference from saved RPC data using the Stellar SDK. The reader checks the ledger chain, pairs transaction envelopes with their results and keeps successful classic payment operations. For fee bumps, we keep the outer hash and read the operations inside. That gives us three missing payments under one transaction.

**Show the address and integrity checks.**

Now the base account looks correct, but this reader discarded the identifier inside a muxed address. That detail can distinguish two customers sharing one account.

What if the expected data itself changes? I’ll remove a reference row. Its digest no longer matches the one pinned in the code. The result is inconclusive. We need to restore the sample before we can judge the reader.

**Switch to the processor code and rerun.**

Here’s a different mistake you can reproduce in a few lines. This processor keeps only the first payment in each transaction. That drops four hundred and eighty-five operations. The corrected processor preserves each operation’s original position and the full recipient address. Run it again. All fifteen hundred and thirty-five match.

That pass covers the recorded fields in this Testnet sample. It can’t tell us whether a customer’s account was credited or whether memo routing works. The next time you change your reader, run your own processor against the same inputs and inspect the first operation that changed.
