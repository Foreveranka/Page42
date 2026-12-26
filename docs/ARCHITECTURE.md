# Page42 architecture

**Two modes.** [Live](LIVE-VERIFICATION.md) reads 1–30 recent Testnet ledgers and compares Horizon or a scoped export. Its recorded 10-ledger run is available via `npm run orbit`. Both use the same XDR decoder as the older 770-ledger Playground. All fixed interval references below describe Playground.

## Pinned sample

Page42 answers one question about a frozen Stellar Testnet sample. Did the candidate record each successful classic payment exactly once with the right fields? A Node process can rebuild the expected records from archived ledger data. The CLI, SDK and browser can compare records using the same prepared snapshot.

## 1. System architecture

The repository is a single TypeScript package. The browser and Node entry points share [the synchronous verifier](../src/core.ts), [types](../src/types.ts) and [reference check](../src/trust.ts). Filesystem access and full XDR replay stay on the Node side.

```mermaid
flowchart TB
  subgraph Node
    CLI["CLI"] --> SDK["Local SDK"]
    CLI --> Reader["XDR reader"]
    Replay["Rebuild script"] --> Reader
    Reader --> Archive["Local gzip archive"]
  end
  subgraph Browser
    UI["React app built with Vite"] --> Worker["Web Worker"]
  end
  SDK --> Core["verifyPayments"]
  CLI --> Core
  Worker --> Core
  Core --> Trust["trusted snapshot check"]
  Replay --> Trust
  Core --> Report["Report"]
```

## 2. Data flow

Expected and candidate records follow separate paths. The expected path never takes its transaction list from the candidate. A scenario may deliberately corrupt a copy of either input. Every comparison still checks the reference.

```mermaid
flowchart LR
  RPC["Archived RPC ledger data"] --> XDR["Rebuild expected rows"]
  XDR --> Check["Check against pinned snapshot"]
  Ref["public/reference.json"] --> Check
  Ref --> Verify["Verify"]
  H["fixtures/horizon.json"] --> P["Processor"]
  P --> Verify
  A["public/actual.json"] --> S["Scenario"]
  S --> Verify
  F["JSON, CSV or Horizon page"] --> I["parseRecords"]
  I --> Verify
  Verify --> R["Status, counts and issues"]
```

The [rebuild script](../scripts/rebuild.ts) checks equality without overwriting the snapshot. The ordinary comparison reads that snapshot directly. Display metadata and example envelopes do not establish the verdict.

## 3. Reference generation

This is the full [rebuildReference](../src/reference.ts) path. Each failed check aborts replay. No partial reference is returned.

```mermaid
flowchart TD
  G["77 ordered gzip batches"] --> B["Require 10 ledgers per batch"]
  B --> H["Decode V2 metadata and check protocol 30"]
  H --> C["Check sequence, parent, header and set hashes"]
  C --> M["Map Testnet outer hashes to envelopes"]
  M --> J["Consume results in application order"]
  J --> U["Validate fee bump wrapper and inner result"]
  U --> D{"Transaction outcome"}
  D -->|Success| O["Check operation results and extract payments"]
  D -->|Failed| Skip["Emit no payments"]
  D -->|Unexpected| Stop["Abort"]
  O --> N{"More ledgers?"}
  Skip --> N
  N -->|Yes| H
  N -->|No| Pin["Check end, last hash and capture digest"]
  Pin --> Out["Ordered Reference"]
```

The reader uses the operation source when present and the inner transaction source otherwise. The diagram groups per-batch checks. The reader rechecks batch size on every read. For the precise identity and hashing rules see [methodology](METHODOLOGY.md).

## 4. Payment processor integration

[verifyProcessor](../src/sdk.ts) loads fresh fixture data for each invocation. The callback receives the prefiltered Horizon records and runs with the caller's privileges. It can return an array immediately or resolve a promise.

```mermaid
sequenceDiagram
  participant App as Local test
  participant SDK as Page42 SDK
  participant FS as Fixture files
  participant P as Trusted processor
  participant V as Verifier
  App->>SDK: verifyProcessor with callback
  SDK->>FS: Read reference and Horizon records
  FS-->>SDK: Fresh inputs
  SDK->>SDK: Check fixture shape
  SDK->>P: Pass Horizon records
  alt Callback returns payment array
    P-->>SDK: Candidate rows
    SDK->>V: verifyPayments with reference and rows
    V-->>SDK: Report
    SDK-->>App: Resolve report
  else Callback fails or returns another shape
    SDK-->>App: Reject promise
  end
```

An application that already exports canonical records can call `verifyPayments(ref, actual)` directly. Prefer [parseRecords](../src/import.ts) for text received from outside the process.

## 5. Verification lifecycle

Only one exact occurrence counts as a match. Two identical payments at different operation positions have different keys. Candidate order is immaterial. The reference order is pinned.

```mermaid
flowchart TD
  Start["Reference and candidate"] --> Scope["Validate network, interval and reference rows"]
  Scope --> Index["Index unique reference keys"]
  Index --> Digest["Recompute pinned digest"]
  Digest --> Input["Validate candidate rows"]
  Input --> Scan["Count occurrences and compare fields"]
  Scan --> Missing["Find missing payments and absent transactions"]
  Missing --> Pair["Correlate unambiguous index differences"]
  Pair --> Issues{"Any issues?"}
  Issues -->|Yes| Fail["FAIL"]
  Issues -->|No| Pass["PASS"]
```

This diagram follows valid inputs. The maps and sets grow with the number of rows. The report also grows with the number of findings. A transaction summary can cover several operation findings.

## 6. Failure handling

The [CLI](../src/cli.ts) translates outcomes into process exit codes. A thrown exception and a returned report take different paths. Only exit zero from a verification command accepts a candidate.

```mermaid
flowchart LR
  Run["CLI verification"] --> Result{"Outcome"}
  Result -->|Exact match| OK["PASS · 0"]
  Result -->|Differences| Diff["FAIL · 1"]
  Result -->|Untrusted reference| Unknown["INCONCLUSIVE · 2"]
  Result -->|Unsupported scope| Scope["UNSUPPORTED · 3"]
  Result -->|Invalid candidate or arguments| Bad["ERROR · 4"]
  Result -->|Unexpected exception| Error["Internal error · 5"]
```

A missing file can fail before the verifier runs. A malformed import can also stop before there is a report. See [limitations](LIMITATIONS.md) for how to interpret these cases.

## 7. CI/CD pipeline

The [workflow](../.github/workflows/page42.yml) defines a verification job. Pull requests select the fixed processor. Manual runs can select the broken one to exercise failure. There is no deployment step.

```mermaid
flowchart TD
  PR["Pull request"] --> Job["Checkout and set up Node 24"]
  Manual["Manual dispatch"] --> Job
  Job --> CI["npm ci"]
  CI --> Types["Type check"]
  Types --> Tests["Vitest"]
  Tests --> Build["Vite build"]
  Build --> Gate["Run selected processor on public fixture"]
  Gate -->|Exit zero| Green["Verification succeeds"]
  Gate -->|Nonzero exit| Red["Job fails"]
  Gate -.-> Artifact["Attempt JSON artifact upload even on failure"]
```

The upload step uses `always()`. An earlier failure can leave no report to upload. The workflow requests seven days of retention. This describes the configuration, without asserting a hosted run succeeded.

## 8. Browser privacy boundaries

Static files travel from the host to the browser. The worker receives structured data through a browser message. Its [message handler](../web/worker.ts) returns a report, sequence number and elapsed verification time.

```mermaid
flowchart LR
  Host["Static host or local Vite server"]
  subgraph Device["Browser on the user's device"]
    UI["React interface"]
    Import["Local file or pasted text"] --> Parse["parseRecords on UI thread"]
    Parse --> Rows["Candidate payment rows"]
    Worker["Verification worker"]
    Panel["Report view"]
    Rows --> UI
    UI -->|Reference, rows and sequence| Worker
    Worker -->|Report, sequence and timing| UI
    UI --> Panel
  end
  Host -->|App, worker and public assets| UI
```

The UI ignores replies whose sequence no longer matches the selected input. A worker keeps comparison work off the UI thread. It shares the trust placed in the application code. Static hosting can expose request metadata. See [privacy](PRIVACY.md) for network checks and report handling.
