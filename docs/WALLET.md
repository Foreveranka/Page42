# Test a Stellar payment reader

[Run the three examples](https://page42.vercel.app/#Replay) in a browser. No keys, signup or installs. The demo replays public Testnet observations. [Live](https://page42.vercel.app/#Live) contacts Stellar RPC and Horizon for a new window. No transaction is submitted.

## Does an account export include every page?

A wallet can show a convincing list of successful payments even when it stops after the first page. [Page42's probe](../scripts/wallet-scan.mjs) uses two real clients on the same public Testnet account.

- [TypeScript Wallet SDK](https://github.com/stellar/typescript-wallet-sdk) 6.0.0 via `Wallet.TestNet().stellar().account().getHistory()`
- [Stellar JS SDK](https://github.com/stellar/js-stellar-sdk) 17.5.0 via `Horizon.Server.operations().forAccount()`

The probe requests successful operations in ascending order, advances the cursor by operation ID and selects classic payments in the fixed interval. The clients both use Horizon. The independent comparison comes from decoding the RPC ledger XDR, which may share infrastructure with Horizon.

On 27 December 2026 both clients returned the same projected payment fields on four pages of five. The test deliberately stops the consuming application after page one. Neither SDK failed. Filtering the ledger reference by the predetermined G address yields 20 payments. Page one matches 5. Reading all pages matches 20.

## Can a duplicate hide a missing payment?

[Replay the equal-total example](https://page42.vercel.app/#Replay/Totals). The unrestricted interval contains 37 successful classic payments. In a copy of the export, replace one payment of 0.0000001 XLM with a different payment of the same amount to a different recipient. All per-asset totals and the row count remain unchanged. Only 35 operations match exactly. A missing transaction and a missing payment refer to the same omission. The third finding identifies the duplicate. Restoring the captured input matches 37.

## Does the recipient survive conversion?

[Run Horizonless in the browser](https://page42.vercel.app/#Replay/Horizonless). This separate test runs the actual [Horizonless](https://github.com/horizonless-labs/horizonless) 0.1.0 converter on a [single saved RPC transaction](../fixtures/differential/muxed.json) at ledger 6,217,919. It returns the correct base account, but the full M address contains an additional ID. A crediting system that relies on that ID needs the full destination. The [Page42 adapter](../src/horizonless.ts) decodes the original operation, checks the transaction hash and operation identity, and retains the full destination. It only handles this one supported single-payment case. No upstream library or on-chain outcome changes.

This is an interoperability test against released code. It does not establish a production incident, partnership or external adoption.

## Run locally

```sh
npm ci --ignore-scripts
npm run wallet
npm run case37
node scripts/differential.mjs --example
npm test
```

The first two scripts and their browser views call [the same verifier](../src/case37.ts). It checks both SHA-256 pins, replays the recorded requests without network fallback and rebuilds the reference from XDR. The 37-payment case uses the entire interval. The 20-payment case uses one account within that same interval. The two counts overlap.

| Public evidence | Identity |
| --- | --- |
| [Compressed RPC and Horizon responses](../public/evidence/stellar-6463816.bin) | 2026-12-27 03:40:24 UTC, ledgers 6,463,816 through 6,463,825 inclusive |
| [Projected payment pages](../public/evidence/wallet.json) | `GCZC3VUBR5SJSBTC5LNOBCL6YXEHORPVN3NWYT4MSBTJJ25VYM2X66YU` |
| [Pinned digests and operation keys](../src/case37.ts) | The committed inputs are never updated by the probe |

### Recheck the network while the history is retained

Use Node 24 for both probes. The legacy SDK is deprecated and installed separately. Neither the site nor the automated test suite needs it.

```sh
npm run --silent wallet:live > /tmp/page42-js-sdk.json
npm ci --prefix integrations/stellar-wallet --ignore-scripts
npm run --silent wallet:legacy > /tmp/page42-wallet-sdk.json
cmp /tmp/page42-js-sdk.json /tmp/page42-wallet-sdk.json
```

Each command checks the retrieved rows against the archived RPC reference and the captured page digest. A Testnet reset, retention gap or provider failure can break these optional reads. Keep the original pins and use offline replay when this happens. Public Testnet records are untrusted network data, outside the project's MIT code license.

### Browser checks

After installing Chrome and running `npm run build`, start `npm run preview` in a separate terminal. Run `node scripts/smoke.mjs` to test all three replays at five widths. To include fresh public network reads on production, run `node scripts/smoke.mjs https://page42.vercel.app/ --testnet`.
