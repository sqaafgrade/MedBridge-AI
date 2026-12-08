# Reproducible demonstration

All facilities, demand, acquisition costs and travel estimates are synthetic. The fixed clock is 2026-12-05 UTC. The public demo is read-only. The browser rehearsal is a clearly labeled role-play using disposable browser memory, not Firebase identities. Real Google accounts require explicit provisioned memberships for the protected workflow.

## Three-minute sequence

1. **0:00–0:25** — Open `/`. Explain that a network can have a shortage and surplus at the same time. The hero preview and impact figures come from engine outputs, not marketing constants. Open **Explore demo**.
2. **0:25–0:55** — Open **Stockout intelligence**. Filter Facility A, search Medicine X, open its evidence drawer. Five usable units and a selected 1.5-unit/day calendar mean yield first unmet demand on **8 December**, the fourth simulated day. Show consumption history, FEFO projection, empirical daily-residual sensitivity, model validation and delayed receipt excluded from confirmed supply.
3. **0:55–1:20** — Open **Expiry intelligence**, Facility B, Medicine X. Initial B stock is 100 units split between near and later expiry. Explain FEFO residual wastage and the donor’s seven-day reserve assumption. These are demonstration policy settings, not clinical standards.
4. **1:20–1:55** — Open `/lab/redistribution`. Search **Medicine X**. Inspect a B → A allocation: same SKU/form/strength/unit, arrival on/before shortage, destination use before expiry, route/storage capacity and donor ending stock/reserve. Review rejected alternatives. Submit using the simulated **Network coordinator**.
5. **1:55–2:20** — Open **Transfer proposals**. Select simulated **Donor facility manager**, approve donor. Switch to **Receiver facility manager**, approve receiver. Switch back to donor, **Simulate dispatch**; receiver, **Simulate receipt**. One actor cannot approve both sides. Transport waiting is compressed in this explicitly synthetic rehearsal; no real shipment occurs.
6. **2:20–2:45** — Open audit: show submit, two approvals, dispatch and receipt. Inspect lot conservation. Reopen risk evidence to show the recomputed on-hand/forecast. Open procurement for residual demand and supplier timing. In **AI decision center**, browser rehearsal uses a labeled deterministic explanation of its current synthetic inventory. Public and authenticated workspaces can request schema-validated Gemini explanations when configured and use the same deterministic evidence brief as fallback.
7. **2:45–3:00** — Use **What-if simulator** to block a route or delay suppliers, then compare the same-clock baseline with the disruption. Finish with **Reports & analytics**: projected unmet units, shortage-days, expiry units/value, purchase estimates and transport cost. Say “potentially avoided in this model,” not “lives saved” or “real transfers completed.”

## Reset and alternate paths

Settings → **Reset browser rehearsal** → confirm **Reset rehearsal** restores the original browser fixture. Reloading also discards the rehearsal. It never resets Neon or a protected workspace. Public demo has no write/reset controls. Proposals can be rejected or cancelled before dispatch; reservations release. After dispatch, cancellation fails. No real-shipment exception workflow is claimed.

To demonstrate production authorization, configure Firebase and provision a coordinator plus two distinct scoped Google managers in a private `sim-*` tenant as described in DEPLOYMENT_GUIDE.md. Use separate browser profiles/accounts. Do not use the simulated actor selector as evidence of real Firebase OAuth verification.

The initial database seed starts with no transfer proposals so every committed unit and approval comes from the demonstrated workflow. The seed includes shortage/surplus X/Y/Z cases, zero demand, missing/censored history, expired/quarantined stock, blocked/late routes, cold-chain incompatibility, late receipts and constrained supplier availability. Budget reductions and inventory loss can be exercised in the simulator.

The complete A/X plan uses two batches: a single allocation can reduce the shortage without eliminating it. Inspect the displayed before/after quantities rather than claiming one batch resolves every gap. For a full prevention walkthrough, return to coordinator mode, submit the remaining feasible A/X allocation and repeat the separate approvals. The fictional B → A hub capacity was calibrated to 5,000 units so competing SKUs do not exhaust that demonstration route; other routes remain constrained.

For repeatable judging evidence, run `npm run evaluate` and inspect `artifacts/evaluation.json`. See TEST_REPORT.md for actual metrics, checks and limitations. Fixture evaluations are internal historical validation on synthetic data, not a promise of future field performance.
