# Verification report

Verification was executed on 5–6 December 2026 (Asia/Calcutta). All records are synthetic. This report distinguishes local application evidence from external service and deployment gates.

## Environment and executed results

Windows PowerShell; Node 24.23.0; Next.js 16.5.0/webpack; PostgreSQL 18 on dedicated Neon main/test branches; Vitest 5.1.2; Playwright 1.65.2/Chromium. Docker is not installed.

| Check | Actual result |
|---|---|
| `npm install` | Completed; interrupted dependency downloads were retried successfully |
| `npm run db:generate` | Normalized Drizzle migration generated |
| `npm run db:migrate` | Schema and append-only audit migrations applied on Neon |
| `npm run db:seed` | 6 facilities, 24 SKUs, 8,640 history rows persisted; repeat preserves existing tenant |
| `npm run lint` | Passed, zero warnings |
| `npm run typecheck` | Passed |
| Unit and Firebase adapter verification | **72 passed, zero failed/skipped**, 13.04 seconds; 32 engine + 7 edge cases + 4 scope/cache + 19 security/AI + 9 mocked Firebase + 1 database disconnect resilience |
| Real PostgreSQL transaction verification | Latest rerun: **3 passed, 1 timed out, 6 not completed**; stopped after repeated external transport stalls. Earlier ten-case suites passed. This final rerun is not a pass. |
| Production build | Standalone compilation, TypeScript, static generation and asset packaging succeeded; final source rebuild recorded in `artifacts/build.log` |
| Production start | Built standalone Node service started on port 3000 |
| Browser E2E | **11 passed, zero failed/skipped/retries**, 120.97 seconds on the final production build |
| All-view responsive smoke | **80 checks passed**, zero horizontal overflows/page errors across landing, login and 14 workspace views at five widths |
| `npm run evaluate` | Completed; actual output in `artifacts/evaluation.json` |
| Dependency audit | **0 known vulnerabilities** across all severities |
| Original specification preservation | **10 checked, zero changes** by SHA256 |
| Browser/server secret scan | **0 client JavaScript chunks containing the actual database password**; no server env files packaged into standalone |

The local tests can be reproduced with `npx vitest run tests/unit tests/integration/auth.test.ts`. `npm run test` additionally runs real database tests when an isolated `TEST_DATABASE_URL` is configured. The separate test branch is `medbridge-verification`; no operational or public-demo inventory is changed by those tests. Firebase mocks are confined to test files; no test-login bypass is deployed.

## Mathematical and forecasting evidence

Independent known-input cases verify EWMA `[10,20,30]` at alpha 0.35 equals **19.275**. Five usable Medicine X units at Facility A with selected consumption **1.5/day** yield the first unmet day **2026-12-08**, day four, and **40 unmet units over 30 days**. Ten units expiring after two usable days at two/day leave six wasted units; at unit cost 150 minor currency units the loss is 900. A 31-unit procurement net requirement rounds to a 40-unit pack order; safety demand is included once in the lead + review + safety horizon.

The actual synthetic rolling evaluation covers **143 pairs**. Mean selected-model MAE is **0.3660803482 units/day**; arithmetic mean WAPE among pairs with a positive denominator is **7.5634459817%**. Selection counts: mean28 42, naive 101, mean7/EWMA zero on this deliberately stable dataset. These are internal model-selection holdouts, not independent prospective validation. Zero-demand WAPE remains undefined. Empirical daily residual sensitivity is not represented as a calibrated multi-day confidence interval.

## Same-clock counterfactual comparison

All amounts below are INR, converted from integer paise. Costs are estimates; no orders or transfers are real.

| Scenario | Projected unmet units | Purchase estimate | Transport estimate |
|---|---:|---:|---:|
| No action | 7,165 | 0 | 0 |
| Procurement only | 1,328 | ₹66,667 | 0 |
| Feasible redistribution only | 2,518 | 0 | ₹28,632 |
| Redistribution + residual procurement | 448 | ₹29,024 | ₹28,632 |

The baseline contains **69** stockout pairs and **1,685** expiry-risk units. The greedy feasible redistribution plan models **37 pairs potentially prevented**, **4,647 fewer unmet units**, **773 fewer medicine–facility shortage-days**, **910 fewer expiry-risk units**, **₹8,356.65 avoided expiry acquisition value**, and **5.3681 days average coverage improvement**. Acquisition value, purchase estimates and transport cost are separate measures; they are not additive claims of real savings or lives saved. Lower purchase estimates partly reflect using existing network supply. Residual unmet demand remains visible, including demand that cannot be covered before supplier arrival.

The full-network A/X regression checks both batches despite competing SKUs. The fictional B→A hub capacity is explicitly calibrated to 5,000 units, other routes to their configured constraints. A simple one-batch case enumerates all feasible integer quantities and confirms the greedy choice matches that case's optimum. No full-network optimality claim is made. Property-style sweeps verify nonnegative inventory, donor/transit/receiver conservation and no duplicate allocation.

## Coverage and corrected issues

Engine cases cover missing/censored/zero demand, spikes, delayed/confirmed receipts, FEFO boundaries, quarantine, cold storage/transport, donor reserves, route/destination capacity, competing recipients, pack/MOQ/budget/shared availability, existing inbound, planning beyond the displayed horizon, and immutable scenarios.

Real database cases cover persistence/checks/FKs, concurrent reservation, same-key replay and revoked-role denial, stale revision/version, cancellation, distinct scoped approval, duplicate dispatch/receipt, lot conservation, cross-tenant/viewer denial, route-change rollback, reservation expiry and immutable audit. Browser cases cover all workspace navigation, risk evidence, chart fallback, map/table fallback, valid and invalid CSV, batch editing/quarantine/export, notifications, scenario controls, current-inventory explanations, themes, full simulated transfer/audit/reset and unauthorized APIs.

Responsive browser checks run at **360, 390, 768, 1024 and 1440px**, checking overflow, keyboard focus and reduced motion. `node scripts/verify-responsive.mjs` additionally visited landing, login and all 14 workspace views at each width: **80 checks, zero overflows, zero page errors**. Actual PNGs are in `artifacts/`; desktop, 360px overview, decision and simulator renders were visually inspected. Final desktop captures allow counters/charts to settle before capture.

Verification exposed and corrected: dependency advisories; snapshot connection fan-out; empty-array seeding; stale reservations; early-click hydration; reduced-motion SSR mismatch; allocation discoverability; main-thread rehearsal computation; procurement safety double counting; full-network route calibration; scoped incoming-supply omission; tenant/scope cache isolation; idempotency replay after role revocation; stale rehearsal AI context; public fallback's dependence on a database limiter; idle database disconnect handling. Decision explanations now display verified safety/lead-time constraints and projected plan impact alongside generated prose.

Exploratory live-database reruns encountered **DNS/connection setup failures and test-budget timeouts**. These failures are not reported as passes. Earlier real ten-case suites and the targeted replay-revocation case passed. The latest rerun passed persistence, concurrent reservation and idempotency/revoked-role denial, then cancellation/stale-version verification exceeded its 300-second budget (313,661ms observed). It was stopped; six remaining database cases did not complete. Native database inspection showed client waits rather than blocked locks. A separate read-only transport probe measured 9,106ms for a one-byte result, 2,560ms for 5 KB and a 15,010ms timeout for 150 KB. This supports a transport limitation; it does not establish that an uncompleted test passed. Evidence: `artifacts/database-verification.json` and `artifacts/database-transport.json`. Rerun all ten on a stable connection before release.

## Measured local production runtime

On the final production build, `/demo` reached its visible chart in **820, 484 and 459ms** on three warm loads. `/api/health` returned 200 in **40ms**, protected `/api/inventory` returned 401 in **6ms**, and `/api/ready` returned a safe **503 after 15,018ms** because the database connection timed out. An earlier readiness probe returned 200 in 5,281ms; readiness is therefore intermittent in this execution environment. No browser page errors or database-password matches were found in client chunks. Evidence: `artifacts/runtime-verification.json`.

The warm public-demo target was met in this local measurement. The complete cold synthetic computation took **7,419ms**; an earlier concurrent cold load also delayed health/readiness. Public demo can use a clearly labeled fixture fallback during database outages. Private workspaces fail safely and never use shared fallback data. These measurements are not hosted performance guarantees; production latency must be measured in the intended region/account.

## External release gates

- Actual Google OAuth popup/redirect/authorized-domain and multiple-account verification: Firebase credentials were not provided.
- Actual Gemini account/key/model/region request: credentials were not provided; deterministic fallback and failure paths are verified.
- Hosted HTTPS application, release/rollback smoke test: hosting account configuration is absent; no public deployment is claimed.
- Docker image build/run: host Docker is unavailable; the base image tag was checked, but no container execution is claimed.
- Production least-privilege database role, proxy header rules, monitoring, backup/restore drill and independent security/accessibility assessment remain rollout requirements.
- Field forecasting validation and regulated healthcare operational certification are not established by synthetic tests.

## Final verification record

Local implementation, build, static checks, 72 unit/adapter tests, 11 production browser tests and 80 responsive checks are verified. The current full live-database rerun and readiness are **blocked by the observed transport failures**, and must be rerun successfully before production release. Firebase, live Gemini, Docker and hosted rollout remain unverified as listed above. No aggregate all-tests-passed or deployed-production claim is made.

Saved evidence: `artifacts/local-test-results.json`, `artifacts/browser-summary.json`, `artifacts/browser-verification.log`, `artifacts/responsive-verification.json`, `artifacts/database-verification.json`, `artifacts/database-transport.json`, `artifacts/runtime-verification.json`, `artifacts/evaluation.json`, `artifacts/dependency-audit.json`, `artifacts/spec-preservation.json` and `artifacts/build.log`. JSON runtime artifacts and reports may be regenerated; environment files remain ignored.
