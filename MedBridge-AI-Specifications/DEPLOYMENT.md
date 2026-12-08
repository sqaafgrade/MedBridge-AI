# Deployment and operational readiness
Target a single Next.js Node service on Render or Azure App Service, Neon managed Postgres and Firebase Authentication. Docker is the portable fallback. No deployment has been performed by this specification.

## Environment contract
```
DATABASE_URL=
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
FIREBASE_PROJECT_ID=
FIREBASE_CLIENT_EMAIL=
FIREBASE_PRIVATE_KEY=
GEMINI_API_KEY=
GEMINI_MODEL=
APP_ORIGIN=
SESSION_SECRET=
```
Add any required Firebase public config fields from actual project. Normalize escaped private-key newlines on server. Use provider secret manager; never commit real env. Validate server configuration at startup. AI key optional for deterministic fallback; select a model supported by actual deployment region/account and verify with smoke request. Do not bypass provider regional restrictions.

## Release steps
1. Create Firebase project, enable Google only, configure OAuth consent and authorized production/localhost domains as needed.
2. Create Neon database, use pooled runtime connection and direct migration connection if required; configure TLS.
3. Implement scripts: npm ci, npm run lint, npm run typecheck, npm run test, npm run build, npm run db:migrate, npm run db:seed, npm start. Run seed only for isolated demo environment; never overwrite production.
4. Use Next standalone output and multi-stage Dockerfile, non-root runtime, copy standalone/static/public, listen on 0.0.0.0 and provider PORT. For NEXT_PUBLIC variables provide build-time configuration. Keep server secrets out of build args and image layers.
5. Run migrations as controlled release step; backup before destructive schema changes. Deploy service, configure HTTPS and APP_ORIGIN, verify Google login on actual domain.
6. GET /api/health returns minimal liveness; /api/ready checks DB readiness without leaking secrets. Smoke test public demo, login, role scope, proposal flow, AI fallback and mobile layout.
7. Configure error logs, request IDs, DB backup/restore, budget limits and rollback to prior image. Document cold starts and provider quotas. Verify maps attribution and tile provider usage terms; use route table if map unavailable.

## Deliverables
Working repository, lockfile, env example, migrations, seed, Dockerfile, deployment guide, test report, screenshots, demo credentials/access instructions without secrets, known limitations. Actual public URL only after verified deployment. Never fabricate test results or deployment success.
