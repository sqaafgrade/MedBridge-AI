# Security and reliability review

## Implemented controls

Google is the only accepted Firebase sign-in provider, checked server-side along with verified email, recent authentication and token revocation. Persistent sessions use HttpOnly, SameSite cookies; production adds Secure and a `__Host-` name. Logout removes local/server state and attempts provider revocation. No public user registration path grants membership, tenant access or coordinator rights. Provisioning uses a verified Firebase UID via an administrative CLI.

Every protected endpoint resolves database membership and facility scope. Tenant predicates apply inside every snapshot subquery; composite foreign keys reject cross-tenant entities. Client role/tenant fields are rejected by strict schemas. Public demo tenants cannot mutate even with an accidental membership. Browser role-play lives only in isolated client memory and cannot authenticate to operational APIs. There is no shipped auth bypass/test login route.

State-changing routes require exact configured origin and a matching CSRF cookie/header, with byte-safe token comparison. Request bodies are limited while streaming. Zod validates inputs; CSV preview enforces identity, scope, row/size limits and revision, and produces an expiring HMAC token bound to user/tenant. Commits and transfer actions use durable idempotency records. CSV exports escape spreadsheet formulas.

Cached mutation replies recheck the caller’s current role/facility authorization; an old idempotency key does not bypass revoked access. Inventory import audit entries are partitioned by facility so one facility’s audit view cannot disclose another’s imported batches. Scoped incoming transfer evidence contains the authorized lot/arrival quantities needed for the receiver forecast, without exposing donor inventory or consumption. Calculation caches include tenant and facility scope and never supply authorization.

SQL is parameterized through Drizzle; dynamic snapshot table identifiers come from a fixed source-code allowlist. Tenant locks and stable batch locks serialize writers. Revision/version checks, nonnegative/reserved constraints, donor reserve checks, route/expiry revalidation and lot-preserving transit prevent double allocation and negative inventory. Two distinct authorized actors approve transfers. Audit records have an immutable database trigger, and application code only appends audit events.

Gemini is a server-only SDK adapter receiving computed scalar evidence and IDs, not imported descriptions or unrestricted user prompts. Schema/ID/numeric-claim validation, an action enum, timeouts, one transient retry and a deterministic fallback bound failure. The model has no write tools, clinical role or authorization authority. Canonical metrics are rendered separately from generated prose. Responses are cached by evidence hash. Model confidence is never represented as forecast accuracy.

CSP, no-sniff, frame denial, referrer restrictions, HSTS and permission restrictions are configured. Fonts are local. Public/auth/AI/import/general endpoints are rate limited, with a persistent PostgreSQL limiter when configured. APIs return safe messages and request IDs, without raw SQL/provider errors or tokens. All client database/Gemini access is indirect through server routes. No patient-identifiable fields exist in the schema or seed.

Public simulation endpoints use a bounded process-local limiter so a database outage cannot disable their isolated fallback. Authenticated endpoints retain the persistent limiter. This matches the specified single-Node-service deployment; deployments with multiple replicas need a shared edge/public limiter. Browser rehearsal generates its current deterministic evidence brief locally and never sends changed browser inventory to Gemini or protected data APIs.

Database connections have connection, server statement and client query timeouts with TCP keepalive. Idle connection errors are handled with a fixed safe event code rather than becoming unhandled process errors or exposing provider details. Latest local readiness returned a safe 503 during the documented connection outage; authenticated data never falls back to public records.

## Verification and scope

Executed tests cover CSRF, cross-tenant/facility policy, viewer denial, mocked Firebase provider/recency/revocation rejection, client role injection, safe errors, malformed CSV and signed-token tampering, concurrent reservations, stale versions, same-key replay, rollback, immutable audit, conservation and Gemini failure/timeout/evidence validation. Refer to TEST_REPORT.md for exact final counts and commands. Dependency audit initially found inherited issues; direct package updates and pinned compatible gRPC/esbuild overrides removed the reported advisories at the recorded audit time. A clean audit is not a penetration test or a guarantee against undisclosed vulnerabilities.

## Production release conditions and limits

- Real Firebase Google OAuth/domain behavior and live Gemini account/model behavior remain unverified without supplied credentials. Test mocks are not provider smoke tests.
- Local isolated Neon verification uses an owner role. Production must provision a separate least-privilege runtime role, retain migration ownership separately, and forbid audit mutation/trigger bypass. The audit trigger protects application DML; a database owner can still administer the schema.
- A strict origin value and HTTPS are required in production. The CSP permits inline script for Next/Firebase compatibility; a per-request nonce policy would further reduce XSS exposure. Imported/AI content is rendered as React text, never injected HTML.
- Public/auth IP rate limits assume a trusted proxy strips user-controlled forwarded-IP headers. Authenticated limits also bind to server-verified UID. Configure provider proxy/header rules before exposing a service.
- Expired reservations release on the next authorized request, rather than a scheduler. Cross-region/free-tier latency and cold starts were observed; warm cached public simulation and bundled-fixture fallback are isolated from operational reads. Operational DB outages fail safely.
- Simulation runs do not mutate inventory; scenario results and all projected impacts are hypothetical. Real medicine shipments, clinical decisions, patient data and regulated operational certification are outside this application’s demonstrated scope.
- There is no post-dispatch cancellation or real-shipment exception resolution UI. That boundary is intentional: all execution here is simulated.

No critical application vulnerability is knowingly left unresolved by the final local review. External identity, hosting, infrastructure hardening, backup/restore drills and independent security assessment remain production rollout responsibilities; do not describe this repository alone as a certified deployed healthcare system.
