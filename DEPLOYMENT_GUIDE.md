# Installation and deployment

## Current infrastructure and remaining setup

A dedicated Neon project named `medbridge-ai` was created for this implementation (`nameless-art-00526711`, AWS us-west-2, PostgreSQL 18; region/version reflect the provider-created defaults). Its default branch contains the isolated synthetic public tenant and applied migrations. A separate `medbridge-verification` branch (`br-fancy-haze-ar07vc6t`) holds integration-test tenants. Existing unrelated projects were not modified. Credentials are stored only in gitignored local environment files. Provider account restrictions prevented changing the suspend interval; defaults were retained.

**There is no verified public application deployment.** Render/Azure account configuration, Firebase Google credentials/authorized domains and an optional Gemini account/model remain external setup. Docker is not installed in this execution environment, so the supplied container definition has not been built or run here. See TEST_REPORT.md for local build/runtime evidence.

The latest verification environment also has intermittent Neon DNS/transport failures: the final live suite stopped after three passes and one timeout, and final readiness returned 503. Earlier persistence/transaction suites passed. Resolve connection reliability and rerun all ten live cases plus readiness before rollout. Locate the application near its database and measure actual target-account latency; public fixture fallback is not evidence that protected database operations are ready.

## Development

Install Node 24 LTS, at least 24.12.0. The local task also downloaded a compatible 24.23.0 runtime under ignored `.local/`; that download is not part of the distributable application.

```sh
npm install
```

Copy `.env.example` to `.env.local`. Required for authenticated operations: pooled `DATABASE_URL`, unpooled `DATABASE_URL_UNPOOLED`, `APP_ORIGIN`, a random `SESSION_SECRET` of at least 32 characters, all listed Firebase public fields and all Firebase Admin fields. Partial Firebase configurations fail startup. Gemini requires both optional `GEMINI_API_KEY` and a supported `GEMINI_MODEL`; absent AI configuration uses the deterministic fallback.

Generate a local signing secret without printing it into shared logs, then store it in your secret manager or ignored environment file. Never put Admin credentials, the database URL or Gemini keys into `NEXT_PUBLIC_*` variables.

```sh
npm run db:migrate
npm run db:seed
npm run dev
```

Seed only an isolated environment: set `ALLOW_SIMULATED_SEED=true` and `DEMO_TENANT_ID=medbridge-public-demo` (public read-only) or a new `sim-*` private tenant. An existing tenant is preserved. The browser rehearsal has its own confirmed reset and no database writes. Do not seed an operational tenant or run a reset against production data.

## Neon

Use TLS (`sslmode=verify-full`). Runtime pooling uses the provider-returned pooled hostname exactly once with `-pooler`; unpooled migration URLs omit it. Keep both URLs separate. Run Drizzle migration generation and commit schema changes:

```sh
npm run db:generate
npm run db:migrate
```

Test schema changes on a separate Neon branch before a release. Back up/snapshot production before destructive migrations; no destructive migration is included here. `0001_append_only_audit.sql` installs the immutable audit trigger. The runtime account should have SELECT/INSERT/UPDATE only on needed application tables, DELETE only on the transient `transit` table, and no schema ownership, DDL, trigger bypass or role-management rights. Grant the runtime account INSERT/SELECT but no UPDATE/DELETE on `audit_event`; keep migrations on a distinct owner credential. Local verification used the new isolated database owner; least-privilege production role provisioning is a release configuration step.

The server serializes writers with tenant row locks and stable batch locks; no external queue is required. Expired reservations release on the next authorized request. Configure a controlled scheduled maintenance job only if your operational SLA requires cleanup without traffic. Retain idempotency records for at least your retry horizon and prune stale rate-limit keys in a controlled maintenance job; neither affects stock conservation.

## Firebase Google only

1. Create/select a Firebase project. Enable **Google only** in Authentication → Sign-in methods. Disable email/password, phone, anonymous and other providers.
2. Configure OAuth consent and authorized localhost/production domains. Match `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` to the real project. For custom redirect domains, follow Firebase hosting/auth-domain configuration rather than inventing a redirect origin.
3. Supply the real public web-app config at build time. Supply Admin project ID, service-account email and private key at runtime through a secret manager. Escaped `\\n` private-key newlines are normalized server-side.
4. Create a new private simulated tenant, if needed, with a fresh `sim-*` ID and the isolated seed flag. Sign in once to synchronize the Google profile; new users remain unassigned.
5. Explicitly provision access using the verified Firebase UID, never a client role or email-only wildcard:

```sh
npm run user:provision -- VERIFIED_FIREBASE_UID user@example.com sim-your-network coordinator
npm run user:provision -- VERIFIED_DONOR_UID donor@example.com sim-your-network manager fac-b
npm run user:provision -- VERIFIED_RECEIVER_UID receiver@example.com sim-your-network manager fac-a
```

Use separate real Google accounts for donor and receiver approval. Viewer grants also require explicit membership/facility assignment. No administrator is automatically assigned. Google sign-in alone never authorizes operational data. The public demo tenant rejects all mutations even if a membership were accidentally added.

Verify popup, blocked-popup redirect fallback, cancellation, offline state, unassigned access, session persistence, logout, expiration and revocation on the **actual deployed domain**. Automated tests mock the provider only inside test files; real OAuth is still a manual release gate.

## Gemini

Configure a key and model available to the actual provider account/region. Do not bypass regional restrictions. The adapter uses the official Google GenAI server SDK, JSON schema, canonical evidence IDs and bounded generation. It times out, retries once for transient failure, then returns a labeled deterministic explanation. Core analytics never depend on Gemini. Check that a smoke explanation reports `source: gemini` before claiming the provider was verified; a fallback response is not a successful Gemini smoke test.

## Render Node service

The supplied `render.yaml` is a blueprint for a Render **Free** Node web service in Oregon. Because Render Free plans do not support `preDeployCommand`, run database migrations (`npm run db:migrate`) and any isolated demo seed (`npm run db:seed`) from your local environment using `DATABASE_URL_UNPOOLED` before or after deploying. Configure all `sync: false` secrets in Render (`DATABASE_URL`, `DATABASE_URL_UNPOOLED`, Firebase keys, and optional `GEMINI_API_KEY`/`GEMINI_MODEL`). `APP_ORIGIN` falls back automatically to Render's injected `RENDER_EXTERNAL_URL` when unset; set `APP_ORIGIN` explicitly (HTTPS URL, no trailing path) if you attach a custom domain. Leave `ALLOW_SIMULATED_SEED` `false` in the running production service.

Build: `npm ci --include=dev && npm run build`. Start: `npm run start`. Standalone assets are packaged by the build script. The service listens on `0.0.0.0` and provider `PORT`. Use `/api/health` for liveness and `/api/ready` for DB readiness. No server secrets are supplied as image build arguments.

## Azure App Service

Use Linux App Service with Node 24 LTS or the Docker runtime below. Set application settings from `.env.example`; do not upload local environment files. Run the same install/build and controlled migration commands in CI/release, then start with `npm run start`. Set `PORT` to the provider port (or container port 3000 and `WEBSITES_PORT=3000` for a custom container), enable HTTPS-only, and set `APP_ORIGIN`/Firebase authorized domains to the resulting domain. Verify actual provider Node support and port settings in your account before release.

## Docker fallback

```sh
docker build -t medbridge-ai .
docker run --rm --env-file .env.production -p 3000:3000 medbridge-ai
```

Supply real `NEXT_PUBLIC_FIREBASE_*` values using corresponding `--build-arg` flags when building for authentication. These fields are public; **server secrets must not be build args**. The multi-stage runtime is non-root. Its health check uses provider `PORT`.

For a controlled migration image:

```sh
docker build --target migrate -t medbridge-ai-migrate .
docker run --rm --env-file .env.production medbridge-ai-migrate
```

Do not run migrations or seeds automatically on every HTTP startup. The migration image contains release tooling; the final runner contains standalone runtime files only. `.dockerignore` excludes all real environment files and local artifacts.

## Release verification and operations

Run lint, typecheck, all tests and build. Install Playwright Chromium for E2E. Use an isolated `TEST_DATABASE_URL`, never the operational runtime URL. On the hosted instance verify HTTPS, health/readiness, public read-only demo, Google OAuth, explicit role/facility scope, CSRF/unauthorized API rejection, reservation/approval/dispatch/receipt, audit, Gemini fallback, real Gemini if configured, and mobile layouts.

Retain structured request IDs and safe application errors; do not log tokens or bodies. Configure provider error monitoring, DB backup retention, compute/API budget alerts and connection limits. Behind a reverse proxy, sanitize forwarded IP headers before relying on IP-based public/auth rate limits. Use a prior verified image/commit for rollback and avoid rolling back across incompatible schema changes. Test restore on an isolated branch. Document cold starts and provider quotas from measurements in the target account.

OpenStreetMap tile requests are made only when the user opens the geographic map. Keep attribution visible and comply with the tile provider’s usage policy; for production traffic, configure an appropriate tile service. The configured route table remains available when tiles fail.
