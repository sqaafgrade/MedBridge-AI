# Requirement implementation and verification checklist

All original specification documents and the master request were reviewed against these implementation groups. Source abbreviations refer to the original specification filenames. “Verified locally” describes executed checks, not certification or a hosted release. Detailed counts, limitations and provider gates are in TEST_REPORT.md.

| ID | Requirement / source | Implementation destination | Verification | Status |
|---|---|---|---|---|
| R01 | Read every original, preserve sources / EXECUTION | Documentation, source hashes | 10 before/after SHA256 comparisons; zero changes | Verified locally |
| R02 | Strict Next/React/TS, specified UI stack / TECH_STACK | package.json, src/app, components | install, zero-warning lint, typecheck, standalone build | Verified locally |
| R03 | Tenant relational entities, constraints, indexes / DATA | src/db/schema.ts, migrations | Applied migrations; real isolated PostgreSQL constraints | Persistence verified; full rerun blocked by transport |
| R04 | Reproducible 6 facilities, 24 SKUs, 60 days, A/B/C fixture / DATA | src/db/seed | Persisted 8,640 records; seed preservation and calibrated engine tests | Verified locally and on Neon |
| R05 | Google only, popup/redirect, persistent sessions/logout / DATA, DESIGN | lib/auth, login, auth/session | Nine provider-adapter tests; configuration/error browser journey | Implemented; real OAuth credentials/smoke required |
| R06 | Verified cookie, revocation, origin/CSRF, membership, no implicit admin / DATA | auth guards, provisioning script | 401/403, cross-tenant, facility scope, CSRF, scoped cache tests | Verified locally; actual provider gate R05 |
| R07 | Public read-only demo and isolated actor rehearsal / DESIGN, DEMO | /demo, /lab | Public write rejection and full isolated rehearsal E2E | Verified locally |
| R08 | EWMA, mean/naive validation, missing/censored/zero/spike / INTELLIGENCE | compute/stockout.ts | Known sequence and sparse/zero tests; 143-pair rolling evaluation | Verified locally; field accuracy unvalidated |
| R09 | Daily inventory with receipts, expiry, uncertainty, stockout classification / INTELLIGENCE | compute/simulator.ts, stockout.ts | Confirmed/late receipts, boundary, horizon and scoped inbound tests | Verified locally |
| R10 | Batch FEFO, quarantine, last usable expiry day, wastage value / INTELLIGENCE | compute/expiry.ts | Known consumption/waste/value cases and boundary tests | Verified locally |
| R11 | Greedy explainable redistribution, rejected alternatives / INTELLIGENCE | compute/redistribution.ts | Reserve, cold chain, capacity, competition, simple enumeration, full-network fixture | Verified locally; heuristic limitations disclosed |
| R12 | Reservations, distinct approvals, dispatch/transit/receipt lot conservation / DATA | services/transfers.ts, repository | Earlier ten DB cases passed; latest concurrency/replay passed; full browser journey passed | Latest DB rerun timed out; release gate |
| R13 | Residual procurement, lead/MOQ/pack/budget/storage/PO constraints / INTELLIGENCE | compute/procurement.ts | Known 31-unit net need becomes 40-unit pack order; budget/inbound/lead tests | Verified locally |
| R14 | Server Gemini SDK, strict output/evidence validation, timeout/retry/cache/fallback / INTELLIGENCE | lib/ai, compute/decision.ts | Malformed JSON, unknown evidence/numbers, transient failure/timeout and fallback tests | Adapter/fallback verified; live key/model smoke required |
| R15 | All scenario controls; same clock; no inventory mutation / INTELLIGENCE, MASTER | compute/simulation.ts, simulator screen | Reproducibility, immutable inputs, browser controls and current rehearsal explanation | Verified locally |
| R16 | Impact distinguishes projected/observed; combined action comparison / PROBLEM, TESTING | compute/analytics.ts, reports | Executed evaluation with no-action/procurement/combined results | Verified locally; projections only |
| R17 | Premium light landing, nav/hero/network/5 engines/workflow/trust/CTAs / DESIGN | marketing page, globals.css | Actual desktop/mobile renders, navigation and workflow controls | Verified locally |
| R18 | Overview, risk drawer/chart/evidence, expiry, redistribution, procurement, AI / DESIGN | workspace feature screens | Full navigation, evidence drawer, chart fallback and critical journey E2E | Verified locally |
| R19 | Inventory CRUD, CSV preview/commit/errors/revision/export / DESIGN, DATA | inventory services and UI | Valid/invalid imports, signed token, formula escaping, edit/quarantine/export E2E | Verified locally; removal is audited quarantine |
| R20 | Facility map/route table, simulated coordinates/cost/time / DESIGN | network component/Leaflet | Map control, route table and accessible fallback E2E | Verified locally; tile service depends on network |
| R21 | Proposals, notifications, profile/theme/reset/audit/reports / MASTER, DESIGN | workspace screens | Notification state, theme, transfer audit, reset isolation, report export controls | Verified locally |
| R22 | All specified APIs, pagination/filter validation/errors/request IDs/idempotency / DATA | app/api, lib/http | Validation/auth/CSRF/replay tests; health/readiness/401 runtime checks | Verified locally; no hosted endpoint claimed |
| R23 | Zod, parameterization, request/rate limits, safe logs/errors, CSP/secrets / DATA | server helpers/config | Security cases, audit zero known vulnerabilities, client secret scan zero matches | Verified locally; infrastructure gates documented |
| R24 | Purposeful 150–250ms motion, reduced motion, skeletons, errors/empty/dialogs / DESIGN | components/ui, CSS | Reduced-motion/keyboard/empty/error/browser checks and hydration error collection | Verified locally |
| R25 | 360/390/768/1024/1440 responsive, local table scroll, 44px controls / DESIGN | responsive CSS | E2E plus 80 all-view overflow checks; actual PNG inspection | Verified locally |
| R26 | Full connected reproducible 3-minute demo / DEMO | /lab, DEMO_GUIDE.md | Submit, distinct actors, dispatch, receipt, forecasts, audit, reset E2E | Verified workflow; presentation timing is guidance |
| R27 | Unit/integration/E2E, actual backtesting and measured results / TESTING | tests, TEST_REPORT.md | 72 local + 11 browser passed; DB rerun 3 passed, 1 timeout, 6 incomplete; measured evaluation | Reviewed; DB/provider release gates explicit |
| R28 | Standalone, nonroot multi-stage Docker, Render/Azure, health/ready / DEPLOYMENT | Dockerfile, render.yaml, guides | Build/start/health passed; readiness 200 earlier, 503 latest; base image tag verified | DB transport/Docker/hosted release gates |
| R29 | All npm scripts, env/install/migrate/seed/deploy docs / DEPLOYMENT | package.json, .env.example, documentation | Required scripts configured and executed; provisioning needs real identity | Verified applicable commands; external setup documented |
| R30 | Required final docs, deviations, limitations, no false claims / MASTER | Root deliverables | All requested files present; final source and configuration audit | Reviewed; release gates remain explicit |

## Decisions and deviations

1. Mathematical and security constraints override cosmetic preferences.
2. Public demo remains read-only. Explicit browser rehearsal is a disposable synthetic simulation, with simulated actors clearly distinguished from Firebase authentication.
3. Next.js Node on Render/Azure is retained over Sites Cloudflare Worker hosting because the supplied architecture explicitly requires it.
4. The fictional B → A regional-hub route has capacity 5,000 units; other routes remain constrained at 400. Full-network testing showed that the original small hub capacity was exhausted by competing SKUs before the intended A/X demonstration. The deterministic generator and isolated public fixture were calibrated consistently and the change audited; ranking rules were retained. A regression test verifies the entire six-facility A/X workflow is feasible.
5. Proposal review is a transient draft dialog; durable proposals start at pending approval. Quarantine is the safe inventory removal path, preserving lot/audit history. Public database reset is intentionally unavailable; only the disposable browser rehearsal resets.
6. ESLint 9.39.5 is pinned for compatibility with Next's currently declared React/import/accessibility plugin peer ranges. Its upstream deprecation is acknowledged; lint passes and the dependency audit reports no known vulnerability. Upgrade with the plugin peer ranges, rather than forcing ESLint 10's incompatible peers.
