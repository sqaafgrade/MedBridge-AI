# API contract

All JSON errors use `{code,message,requestId}` and the `x-request-id` header. Expected statuses: 401 unauthenticated/expired, 403 unauthorized/CSRF, 404 missing record, 409 stale version/revision/idempotency conflict, 413 oversized payload, 422 invalid schema, 429 rate limit, 503 unavailable/configuration failure. Error messages never contain provider tokens, SQL or connection strings.

## Sessions

| Method / path | Contract |
|---|---|
| GET `/api/auth/session` | Returns `{actor,csrf}`; actor is null if not assigned/authenticated. Sets same-site CSRF cookie. |
| POST `/api/auth/session` | `{idToken}`. Requires exact `APP_ORIGIN`, matching `x-csrf-token`, a recently authenticated, verified Google Firebase ID token, server revocation checks. Syncs profile and sets HttpOnly session cookie; never grants membership. |
| DELETE `/api/auth/session` | Requires CSRF/origin. Revokes refresh tokens when possible and removes the session cookie, including expired cookies. Client also signs out Firebase. |

All protected routes verify the Firebase session with revocation checks, then resolve membership/facility scope from the database. Session lifespan is five days. No email/password, OTP, arbitrary bearer token, or test-login endpoint exists.

## Read endpoints

`GET /api/overview`, `/risks`, `/expiry`, `/facilities`, `/inventory`, `/audit`, `/proposals`, `/notifications` are protected. Lists return `{items,total,page,limit}`. Filters: `page` positive integer, `limit` 1–100, `facility`, `medicine`, `search` (up to 100 characters), and `risk` in `critical|high|monitor|stable|unknown`. Unknown query keys fail validation. A facility outside scope returns 403. Not every filter applies to every entity; entity-specific filtering is implemented for inventory/expiry/risks. Audit includes events whose recorded facility is in scope; coordinators see network history.

`GET /api/workspace` returns the authorized network snapshot, canonical engine outputs, recommendations, source and actor. The UI performs additional sorting/search/pagination within that scoped seed-size snapshot.

Public endpoints:

- `GET /api/demo`: read-only synthetic workspace, server-selected public tenant or clearly labeled bundled fallback.
- `GET /api/demo-explanation?facility=fac-a&medicine=med-x`: evidence-based explanation of the public fixture only; rate limited. Browser rehearsal changes never become server explanation evidence.
- `GET /api/health`: `{status:"ok"}`; no secrets/infrastructure detail.
- `GET /api/ready`: `{status:"ready"}` when a DB query succeeds, otherwise safe 503.

## Validated actions

All protected POST/PATCH actions require exact origin and double-submit CSRF. Durable mutations also require an `idempotency-key` of 8–100 alphanumeric/underscore/hyphen characters. The UI generates UUIDs.

| Method / path | Body / behavior |
|---|---|
| POST `/api/proposals` | `{donor,receiver,medicineId,batchId,routeId,quantity,revision,evidenceHash}`. Coordinator only. Server recomputes feasibility and derives its evidence hash; client quantities/roles are never authoritative. Reserves batch transactionally. |
| POST `/api/proposals/:id/approve` | `{version,side:"donor"|"receiver"}`; authorized facility actor, distinct from other side. |
| POST `/api/proposals/:id/reject` | `{version}`; authorized donor or receiver actor, releases reservation. |
| POST `/api/proposals/:id/cancel` | `{version}`; coordinator/donor authorization, before dispatch only. |
| POST `/api/proposals/:id/dispatch` | `{version}`; two approvals, donor authorization, stock/expiry/route revalidation; atomic donor-to-transit move. |
| POST `/api/proposals/:id/receive` | `{version}`; receiver authorization, capacity revalidation, preserve lot; transit-to-receiver move. All execution simulated. |
| POST `/api/inventory/save` | `{revision,batch:{id,facilityId,medicineId,lot,expiryDate,onHand,unitCost,status}}`; manager/coordinator scope. Existing identity fixed; reservations preserved. Quarantine provides the safe removal path instead of deleting lot history. |
| POST `/api/inventory/import/preview` | `{csv}`; max 250 KiB / 500 rows, canonical columns below. Returns row errors, validated rows, revision and an expiring HMAC token. |
| POST `/api/inventory/import/commit` | `{token}`; signed user/tenant-bound preview, same revision, idempotent atomic commit. |
| POST `/api/notifications/read` | `{id}`; scoped user read state. |
| POST `/api/redistribution/recommend` | `{}`; returns selected and rejected candidates with evidence/constraints; no inventory mutation. |
| POST `/api/procurement/recommend` | `{budget?}` in integer INR minor units; no real order creation. |
| POST `/api/simulations` | Scenario object below; saves only simulation config, revision and result delta, never inventory. |
| POST `/api/ai/explain` | `{facilityId,medicineId}`; server-computed scoped evidence only. No free-text prompt accepted. |

CSV columns (case sensitive): `id,facilityId,medicineId,lot,expiryDate,onHand,unitCost,status`. Dates are ISO `YYYY-MM-DD`; quantities/cost are whole nonnegative units/paise; status is `usable|quarantined`. Export prefixes formula-leading cells and quotes/escapes every field. Maximum streamed JSON body is 512 KiB.

Scenario fields: `demandMultiplier` 0–5, `outbreakMultiplier` 1–3, `supplierDelayDays` integer 0–60, `transportDelayHours` 0–240, `blockedRoutes` up to 30 IDs, `closedFacilities` up to 6 IDs, `budgetPercent` and `inventoryLossPercent` 0–100. Defaults are a no-change scenario. Every result includes as-of clock, data revision, before/after metrics and assumptions.

The public demo rejects all write requests. Browser rehearsal does not use these durable mutation endpoints. No API performs a real purchase, dispatch or medicine transfer.
