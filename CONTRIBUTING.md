Run `npm run orbit` and follow [the contributor checks](AGENTS.md) before changing the decoder.

# Contributing to Page42

Start with a payment that illustrates the behavior you want to change. A useful report includes the public fixture name, operation key, expected outcome and actual result. For sensitive issues, follow [SECURITY.md](SECURITY.md).

## Local development

Use Node 24 to match [CI](.github/workflows/page42.yml) and npm with the committed lockfile. Run these from the repository root in a development checkout. Installation requires access to the dependency registry unless your cache is populated.

```sh
npm ci
npm run typecheck
npm run lint
npm test
npm run build
```

Use `npm run dev` for the Vite app. Keep the development server local. The CLI works from source with installed dependencies.

```sh
npm run cli -- fixtures
npm run cli -- test --processor fixed
npm run cli -- test --fixture same-total --verbose
```

The last command deliberately exits 1. Look for both a missing operation and a duplicate. Run it separately from any script that stops on failure.

## Choose the right change

|Area|Entry point|Regression test|
|---|---|---|
|Ledger decoding and transaction results|[Reference reader](src/reference.ts)|[Archive corruption tests](tests/reference.test.ts)|
|Payment identity, matching and diagnostics|[Core](src/core.ts) and [contract](src/types.ts)|[Core](tests/core.test.ts) and [regressions](tests/regression.test.ts)|
|JSON, CSV and Horizon input|[Importer](src/import.ts)|[Import tests](tests/import.test.ts)|
|Processor integration and command output|[SDK](src/sdk.ts), [examples](examples) and [CLI](src/cli.ts)|[CLI tests](tests/cli.test.ts)|
|Playground and worker|[Interface](web/main.tsx) and [worker](web/worker.ts)|Compare the same public case with the CLI and follow the [network check](docs/PRIVACY.md)|

Use strict TypeScript, ESNext modules, bundler resolution and explicit `.ts` or `.tsx` extensions on local source imports. Keep filesystem access out of browser modules. Keep matching logic in the shared verifier so the CLI and worker agree.

## Protect the evidence

- Add a failing test for the defect and a clean control. Mutate copies in memory. Preserve independent expected and candidate inputs.
- Keep the Testnet interval end exclusive. Retain the outer hash, original zero-based operation position, complete M addresses, issuer and exact integer amount. See [methodology](docs/METHODOLOGY.md).
- For a new fixture or a changed anchor, explain provenance, coverage, redistribution rights and the independent checks used. Include a before-and-after record count and justify every digest change. Run `node scripts/rebuild.ts`. Never update a digest solely to make a failing check pass.
- Distinguish a failure to import, an unsupported scope, an untrusted reference and an actual discrepancy. Avoid claiming an inferred cause as established fact.
- Keep public assets and workflow artifacts free of private exports. Use synthetic inputs or the bundled public Testnet records. Preserve upstream attribution and license notices.

## Pull request notes

Describe the user-visible change, the smallest reproduction and the commands you actually ran. List untested paths and any dependency or trust changes. For UI changes, include desktop and narrow-screen evidence using public data and check keyboard access. Update the relevant [architecture](docs/ARCHITECTURE.md), [limitations](docs/LIMITATIONS.md) and [unreleased changes](CHANGELOG.md). Keep unrelated formatting and generated reports out of the patch.
