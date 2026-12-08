# Security Policy — MedBridge AI

## Reporting a Vulnerability

Please do **not** open a public GitHub issue for suspected security vulnerabilities or credential leaks. Report issues privately to the repository maintainers (`sqaafgrade`) with steps to reproduce and affected components.

Never commit `.env`, `.env.local`, `.env.test.local`, or Firebase Admin service-account JSON keys (`*-firebase-adminsdk-*.json`). All sensitive files are excluded in `.gitignore` and `.dockerignore`.

## Implemented Security Controls

- **Server-Only Secrets & AI Isolation:** `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `SESSION_SECRET`, `FIREBASE_PRIVATE_KEY`, and `GEMINI_API_KEY` are read exclusively on the server. Gemini (`src/lib/ai/explain.ts`) receives only computed scalar supply evidence and validated entity IDs, with Zod schema validation and a deterministic fallback.
- **Google-Only Firebase Auth & Sessions:** `POST /api/auth/session` (`src/app/api/auth/session/route.ts`) enforces Google provider verification, verified email, recent interactive login (`auth_time`), and token revocation checks before issuing `HttpOnly`, `SameSite=lax` cookies (`__Host-medbridge-session` in production).
- **CSRF & Origin Validation:** State-changing requests verify `Origin` against `APP_ORIGIN` (falling back to `RENDER_EXTERNAL_URL` on Render) and require a matching double-submit `mb-csrf` cookie and `x-csrf-token` header using `timingSafeEqual` (`src/lib/http.ts`).
- **Tenant & Facility Authorization:** Every operational request resolves server-side membership (`src/lib/auth/session.ts`) and scopes data via `scopeNetwork` and `authorize` (`src/lib/auth/policy.ts`). Public demo tenants (`medbridge-public-demo`) reject all database mutations.
- **Database Integrity & Audit Trail:** Drizzle ORM parameterized queries, advisory/row locks, optimistic revision checks, idempotency records, and an append-only PostgreSQL audit trigger (`src/db/migrations/0001_append_only_audit.sql`).
- **HTTP Security Headers & Rate Limiting:** CSP, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Cross-Origin-Opener-Policy: same-origin-allow-popups`, `Referrer-Policy`, `Permissions-Policy`, and `Strict-Transport-Security` are configured in `next.config.ts`, with bounded public and PostgreSQL-backed authenticated rate limits.

For the detailed verification notes and production hardening checklist, see [SECURITY_REPORT.md](SECURITY_REPORT.md) and [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md).
