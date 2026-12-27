# Full Orbit work · 26–27 December 2026

Review [the baseline](BEFORE-HACKATHON.md) separately. The new deliverable turns a recent Testnet observation into a repeatable regression test.

1. [Live reader](src/live.ts) and [shared decoder](src/ledger.ts) reconstruct a selected interval from RPC and check Horizon boundaries, then compare against paginated Horizon operations or a scoped local file.
2. [Live web interface](web/Live.tsx) and [worker](web/liveWorker.ts) add filters, evidence inspection, in-memory omission, restoration and report export. No ledger writes.
3. [Record and replay](src/tape.ts) persist provider data for a repeatable [CLI check](docs/LIVE-VERIFICATION.md) after history expires. [Evidence](docs/STELLAR-EVIDENCE.md) includes the new pinned sample.
4. Added an adapter gate, doctor, Markdown CI summaries, bounded issue details for the SDK, additional tests, browser checks, documentation and a [narrated demo](demo/DEMO.mp4).
5. [Browser demo](https://page42.vercel.app/#Replay) now verifies the 37-payment recording, tests an account reader using two Stellar SDKs and runs Horizonless on the existing muxed example. [Evidence and limits](docs/WALLET.md).
6. [CI](docs/CI-INTEGRATION.md) checks a deliberately broken reader and its correction against the same snapshot, with separate artifacts and a workflow summary.

No contract was deployed or transaction submitted. Public transactions observed by this tool belong to their original participants. AI assistance was used for research, engineering, tests, documentation and synthetic narration.
