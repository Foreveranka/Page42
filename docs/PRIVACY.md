# Privacy and local verification

Use the public Testnet sample or a sanitized export of that same interval. **Never enter a private key, recovery phrase, customer identifier or production payment history.** Page42 requires no wallet connection, signature or account login.

## Live mode

Choosing Verify or running npm run live contacts soroban-testnet.stellar.org and horizon-testnet.stellar.org. The services see IP and request metadata, network queries, ledger ranges and cursors. Local filters and candidate files stay on the device. Opening a transaction link discloses the public hash to Horizon. Saved reports include rows and filter values. CLI input paths may appear in local shell history. Use sanitized exports only.

## Playground and fixed CLI

|Action|Data path|What can persist|
|---|---|---|
|Open the web app|The browser requests HTML, JavaScript, styles, bundled fonts, images and the worker from the static host. It loads `/reference.json`, `/actual.json`, `/meta.json` and `/envelopes.json` from the same origin.|The host may log the IP address, paths, request headers and times. Browser caches may retain public assets.|
|Select a file or paste text|The import dialog reads the file with the browser File API or takes text from the input. The UI calls the [parser](../src/import.ts) locally after scope confirmation. No upload endpoint is involved.|The dialog can retain the text while open. The browser or operating system may remember file selections.|
|Compare candidate rows|The [React app](../web/main.tsx) sends the reference, candidate rows and sequence number to a [Web Worker](../web/worker.ts) on the device. The worker returns the report, sequence number and elapsed time.|Row and report copies can remain in browser memory. Switching views may keep the current sample.|
|Download or copy|The app creates a local JSON download using a Blob URL. Copy controls use the clipboard or a manual copy prompt.|Downloads, clipboard history, synced folders and backups may retain copies after the tab closes.|
|Run the CLI|The bundled commands read local files. Normal verification prints counts. Detailed output can contain addresses, hashes, amounts and expected or actual values.|Terminal scrollback, redirected output, shell history, file paths and saved JSON may persist.|
|Run the supplied GitHub workflow|A remote runner checks out the repository and tests the bundled public data. The workflow attempts to upload a JSON report even on failure.|CI logs and artifacts are remote. The workflow requests seven days of artifact retention.|

The application has no analytics or session replay integration. Playground and the archived CLI demo need no live Stellar RPC request. The importer checks supplied Horizon links as strings and does not follow them. Static asset requests are separate from processing payment records. Vite's development server may also maintain a connection for hot reload.

## Before using a file

1. Export only the public fields required by the [payment contract](METHODOLOGY.md). Remove unrelated columns at the source. An issuer or account address can still link activity to an individual.
2. Review the checkout and use a trusted local build. A worker runs application code with browser capabilities. A modified host, extension or dependency could change the behavior described here.
3. Treat the importer's Stellar secret pattern check as a warning mechanism. It cannot recognize every credential, encoding or recovery phrase. Avoid pasting secrets even to test the warning.
4. Keep reports out of issues, shared terminals and synced directories. Close the tab when finished and remove unwanted downloads or clipboard entries. Closing a tab offers no secure erasure guarantee.

For local file verification, avoid `--json` and `--verbose` when a summary is sufficient. The CLI creates a new file for `--output` with exclusive creation and requests mode `0600`. Check actual filesystem permissions. `--quiet` suppresses normal output, but errors may still appear. The SDK runs callbacks with Node process privileges. The CLI's `--offline` flag cannot restrict arbitrary callback code or disable networking at the operating-system level.

## Check a build yourself

Use a clean browser profile and public data. Follow this procedure on the specific build you intend to use.

1. Open Developer Tools → Network, preserve the log and reload. Identify the static assets, worker and four JSON requests. Inspect destinations, request methods and payloads.
2. Clear the log without reloading. Run a scenario, change a public candidate amount and rerun. Inspect any new requests, including URLs, WebSocket frames and request bodies. Candidate fields should never appear in outbound traffic.
3. After the assets and worker have loaded, select offline mode and rerun a failed and a clean case. Compare the verdicts with the online run. An offline rerun in an open tab does not guarantee a cold start or reload without a server.
4. Stop if an unexpected destination receives records. Record a sanitized description and follow [security reporting](../SECURITY.md). Avoid sharing an unredacted network archive.

This is a verification procedure. It does not certify a particular deployment, hosting configuration or browser extension.
