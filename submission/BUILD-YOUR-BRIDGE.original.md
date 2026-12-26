# Page42 at Build Your Bridge

**Proposed track** · Build your Bridge → Open / Builder Tools  
**Project** · Page42  
**Status** · Submission draft for the December 2026 event

## What does it do?

A wallet team changes its payment reader. The old and new exports both contain 1,535 payments and the totals agree. Could one recipient's record have replaced another's? Page42 tests a processor against a fixed Stellar Testnet sample. It shows the missing operation and the duplicate, so a developer can reproduce the error locally and turn the example into a regression test.

## How does it use Stellar?

Page42 derives expected payments from archived [Stellar RPC ledger metadata](https://developers.stellar.org/docs/data/apis/rpc/api-reference/methods/getLedgers). The [reader](../src/reference.ts) uses the Stellar JavaScript SDK to decode XDR, check ledger continuity and pair envelopes with results. It reads operations inside fee bumps while retaining the outer transaction hash. A separate [Horizon processor](../examples/fixed.ts) supplies candidate records. The comparison preserves full muxed addresses, asset issuers and exact integer amounts.

The sample covers 770 Testnet ledgers from 6,217,200 through 6,217,969 inclusive. Only successful classic `payment` operations qualify. A pass covers the six recorded fields for this sample. Memo allocation, path payments, Soroban transfers, production balances and actual customer credits remain outside the check.

## Try it locally

From a checkout with dependencies installed, run each command separately. The first two deliberately exit with failure.

```sh
npm run cli -- test --fixture same-total --verbose
npm run cli -- test --processor broken
npm run cli -- test --processor fixed
```

The first case exchanges two records of equal value by copying one over the other. The next two runs compare transaction-level deduplication with an operation-level export. See the [demo script](DEMO.md) for the evidence and the limits of each example.

## Submission checklist

Checked 13 December 2026 against [Rise In](https://www.risein.com/programs/build-your-bridge-hackathon) and the [Passport event schema](https://demo.stellarpassport.xyz/api/hackathons/build-your-bridge-hackathon).

- [ ] Confirm registration on [Stellar Passport](https://demo.stellarpassport.xyz/hackathons/build-your-bridge-hackathon). The description gives December 7 for registration, while the Rise In card shows December 21. Eligibility for late registration remains unresolved.
- [ ] Check every member of the 1–5 person team has an individual Builder Profile connected to GitHub. A missing profile disqualifies the team.
- [ ] Confirm repository visibility and link the public repository on Passport before December 20. Review licensing, fixture provenance and the README on a clean checkout.
- [ ] Supply the project name, repository URL, summary, Stellar usage, Builder Profile URL and GitHub profile URL. Add a live demo or a 2–4 minute video only when available. Both URL fields are optional.
- [ ] Disclose earlier research, reused code and AI assistance. Confirm any additional organizer restrictions and acceptance of read-only Testnet tooling. No sponsor integration or ecosystem bonus is claimed.
- [ ] Aim to finish December 19 in Istanbul. The published deadline is December 20. Passport's timestamp corresponds to December 21 at 05:59 in Istanbul. Check the signed-in form before relying on any later cutoff.
