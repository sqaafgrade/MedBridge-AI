# MedBridge AI

**Predict Shortages. Prevent Waste. Protect Lives.**

An implemented healthcare supply intelligence application with a light public landing page, dark/light workspace, five deterministic/evidence-driven engines, tenant-scoped PostgreSQL persistence, Google-only Firebase session integration, validated Gemini explanations, and an isolated interactive rehearsal.

All operational records and supply actions are simulated. This is supply-chain decision support, not diagnosis, prescribing, dispensing, real procurement or medicine shipment. No patient records are collected.

## Run locally

Use Node **24.12 or newer within the 24 LTS line**. Development here was verified with **24.23.0**. Install with:

```sh
npm install
```

This workspace also contains an ignored portable runtime. To use it from PowerShell in this folder:

```powershell
$env:Path = "$PWD\.local\node-v24.23.0-win-x64;$env:Path"
```

Copy `.env.example` to `.env.local` and configure the services you intend to use. A gitignored local configuration was created for the new isolated Neon project in this workspace; do not publish it. Firebase and Gemini credentials are not supplied.

```sh
npm run db:migrate
npm run db:seed
npm run dev
```

Seed requires `ALLOW_SIMULATED_SEED=true` and an isolated tenant ID. It never overwrites an existing tenant. The fixed synthetic clock is **2026-12-05 UTC**.

Open `http://localhost:3000`:

| Route | Experience |
|---|---|
| `/` | Public landing, calculated preview and interactive workflow |
| `/demo` | Read-only synthetic network; reads the public demo tenant when available |
| `/lab` | Disposable browser rehearsal with clearly simulated actors and no operational access |
| `/login` | Google-only Firebase sign-in |
| `/workspace` | Protected workspace; requires explicit database membership |

Without a database, the public demo uses the reproducible bundled fixture and labels its source in Settings. If the public demo database is temporarily unavailable, only this public simulation can use that fixture/cached fallback. Protected workspaces fail safely and never fall back to shared data. Browser rehearsal resets on reload and has an explicit confirmed reset control. Computation runs in a Web Worker so longer scenarios do not block controls.

## Commands

```sh
npm run dev
npm run lint
npm run typecheck
npm run test
npx playwright install chromium
npm run test:e2e
npm run evaluate
npm run build
npm run start
```

`npm run test` runs unit, security and Firebase adapter tests. It also runs real PostgreSQL integration tests when `TEST_DATABASE_URL` is set in `.env.test.local` or the environment. Those tests create uniquely named `sim-verification-*` tenants **only on an isolated test branch**. The Firebase adapter is mocked inside tests; no test authentication bypass is shipped in application routes. External OAuth requires a manual smoke test with a real configured project.

Webpack is explicitly selected for development and production builds after Turbopack showed long filesystem-settling stalls on this Windows workspace. The framework remains Next.js App Router. Exact dependencies and security overrides are locked in `package-lock.json`.

## Implementation

The seed generator creates six fictional facilities, 24 canonical SKUs, 8,640 daily history records, multiple batches, two fictional suppliers, route constraints, purchase receipts, notifications and an initial audit event. Proposal, approval and transit records are created by the connected workflow rather than pre-approved in the seed. Real Firebase users and grants are deliberately provisioned separately.

Forecasts select a documented baseline using historical rolling validation, then run daily FEFO simulation. Redistribution is an explainable greedy heuristic with donor reserves, destination consumption, expiry, cold chain, routes and commitments checked. Procurement covers residual demand and safety stock, with pack/MOQ, availability, storage and budget constraints. Gemini only explains server-computed evidence; absent/invalid/slow AI responses use a labeled deterministic fallback.

See [ARCHITECTURE.md](ARCHITECTURE.md), [API_DOCUMENTATION.md](API_DOCUMENTATION.md), [SECURITY.md](SECURITY.md), [SECURITY_REPORT.md](SECURITY_REPORT.md), [ACCESSIBILITY.md](ACCESSIBILITY.md), [TEST_REPORT.md](TEST_REPORT.md), [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md), [DEMO_GUIDE.md](DEMO_GUIDE.md), [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md), [REQUIREMENTS_TRACEABILITY.md](REQUIREMENTS_TRACEABILITY.md), and [LICENSE](LICENSE).

## Render Deployment

A Render Free-tier Node blueprint is included in [render.yaml](render.yaml) (alongside [.node-version](.node-version) and [Dockerfile](Dockerfile)):

1. Connect this repository in Render via **New → Blueprint**.
2. Set the `sync: false` environment variables (`DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `NEXT_PUBLIC_FIREBASE_*`, optional `FIREBASE_PROJECT_ID`/`FIREBASE_CLIENT_EMAIL`/`FIREBASE_PRIVATE_KEY`, and optional `GEMINI_API_KEY`/`GEMINI_MODEL`).
3. Run `npm run db:migrate` (and optionally `npm run db:seed` for demo data) against `DATABASE_URL_UNPOOLED`. See [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md) for details.

## Release status

Deployment configuration is provided for Render, Azure App Service and Docker. **No public deployment is claimed.** Firebase Google OAuth, a live Gemini model/account smoke request, hosted HTTPS and the container image require external configuration/verification. The exact executed local checks and limitations are recorded in the test report. Original project specifications remain separate and unmodified in `MedBridge-AI-Specifications/`.

Final local verification: **72 unit/provider-adapter tests**, **11 production browser tests**, **80 responsive checks**, lint, typecheck and production build pass; dependency audit reports **zero known vulnerabilities**. Neon migrations and seed were applied. The latest live database rerun passed three cases, then timed out on cancellation, leaving six incomplete; readiness also timed out. Earlier database suites passed, but a stable connection and a fresh complete live suite are required before release. The read-only demo and isolated rehearsal remain available through their clearly labeled synthetic fallback.
