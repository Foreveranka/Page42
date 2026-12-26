## 2026-12-26 · Full Orbit candidate (unpublished)

Added recent Testnet checks, raw provider replay, scoped file comparison, an in-browser worker, adapter CI and supporting evidence. See [contributions](HACKATHON-CONTRIBUTIONS.md).

# Changelog

## Unreleased

The working package identifies itself as `0.1.0` and is marked private. This entry describes the source checkout. It records no package publication or deployment.

### Added

- A frozen Stellar Testnet sample covering 770 ledgers and 1,535 successful classic payments. The [rebuild check](docs/METHODOLOGY.md) reconstructs the reference from archived RPC ledger metadata and compares it with the prepared snapshot.
- A shared TypeScript verifier that checks reference integrity, operation identity, multiplicity, ledger, source, destination, asset and integer amount. Reports distinguish differences, inconclusive evidence, unsupported scope and invalid input.
- A local processor callback API with fixed and intentionally broken Horizon examples. The CLI supports verification, fixture selection, archived transaction inspection and JSON reports.
- Canonical JSON and CSV imports plus successful classic payment records in a Horizon page. The importer preserves duplicates for verification.
- A React playground built with Vite, static Testnet evidence, a verification worker and local JSON downloads. Controlled cases include equal-total substitution, missing transactions, muxed ID loss and reference truncation.
- Vitest coverage for the reader, verifier, imports, CLI and regression cases. A GitHub Actions workflow defines a public-fixture verification job and JSON artifact upload.

### Scope

The current reference is tied to one Testnet capture. Memo routing, live account reconciliation and general Soroban transfers remain outside the [supported scope](docs/LIMITATIONS.md).
