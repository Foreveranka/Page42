## After the Full Orbit candidate

First test the adapter during an external reader upgrade. Measure time to diagnose a seeded omission. Next evaluate splitting dense ranges without gaps and add a separate event schema before considering Soroban support. Earlier planning follows.

# Page42 roadmap

These are proposed experiments. Their order reflects the risk of a misleading pass. Each item has a decision point before the scope expands.

## 1. Check the reference independently

Decode selected transactions with an implementation outside the current JavaScript SDK. Include a fee bump, a rolled-back operation, a muxed recipient, issuer-side payments and a transaction containing unrelated operations between payments. Seek an independently sourced checkpoint for the same capture.

**Decision:** Record the source, network, ledger and operation key for each comparison. Investigate every disagreement before adding new reference data. Document any unavailable historical checkpoint as an evidence gap.

## 2. Test real processor integrations

Ask two independent maintainers to run a public sample through their normal reader and export the records their application actually stores. Compare the setup and diagnosis effort with a short multiset comparison using the same prepared reference.

**Decision:** Record time to first diagnosis, adapter changes, lost fields and whether either team repeats the check on a later change. If a small upstream fixture gives the same benefit, contribute that fixture before expanding the package.

## 3. Cover ingestion and recovery

Add a replay harness for paginated responses, retries, interrupted writes and checkpoint restart. Keep acquisition faults separate from mutations made to an already completed export.

**Decision:** Require a clean run and a resumed run to converge on the same operation keys. Show that a deliberately dropped page remains visible after restart. Keep incomplete capture evidence from producing a passing result.

## 4. Measure browser behavior at the input limit

Measure parsing, message copying, verification and report rendering separately on a narrow-screen device and a desktop browser. Check memory use, responsiveness, stale worker responses and network activity during imports.

**Decision:** Use the measurements to decide whether parsing should move into a worker or reports need bounded rendering. Repeat the [privacy check](docs/PRIVACY.md) after changes to hosting or browser dependencies.

## 5. Consider additional profiles

Evaluate a second pinned Testnet interval before supporting arbitrary ranges. Give each capture independent provenance, network identity, protocol version, boundary hashes and positive and negative controls. Consider memo-aware routing or contract transfers only with separate definitions of identity and success.

**Decision:** A new profile must reject the wrong evidence and explain which operations it covers. Existing classic payment results must remain reproducible. Live financial reconciliation, custody and transaction signing are outside this plan.
