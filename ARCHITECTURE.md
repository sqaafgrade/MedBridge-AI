# Architecture

## Request and trust boundaries

```mermaid
flowchart LR
  B[Browser] --> N[Next.js Node routes]
  N --> A[Firebase session verification]
  A --> P[Membership and facility policy]
  P --> S[Domain services and validation]
  S --> D[(Neon PostgreSQL / Drizzle)]
  S --> C[Deterministic FEFO engines]
  C --> G[Server Gemini adapter]
  B --> W[Isolated rehearsal Web Worker]
```

The public demo only reads a server-selected `public_demo` tenant. Its cache and bundled-fixture fallback contain synthetic records only. `/lab` receives the public fixture, then uses disposable browser memory and the same pure transfer policy/transition code. It cannot write to protected database APIs. Firebase users cannot select a tenant or role in a request; the server resolves the first explicitly provisioned membership, ordered by tenant ID. Multi-organization switching is not exposed by this version.

Next server routes own authoritative operational calculations. React renders canonical outputs and handles filters, accessible dialogs, charts, maps and exports. Client chart uncertainty paths and browser rehearsal are explicitly modeled views, not authorizations. Leaflet is loaded client-side; the route table is always available. Inter is bundled locally. Radix-backed, shadcn-style UI primitives use Tailwind/CVA, with Motion and reduced-motion CSS.

Private analytics are cached by tenant, inventory revision, simulation clock, facility/medicine scope and algorithm version. Current notification/profile/network records are attached fresh; a cached calculation cannot restore stale read state or widen facility access. Authorized approved/in-transit supply is materialized as scoped incoming evidence, with donor inventory and history still hidden. The shared supply adapter deduplicates and revalidates that evidence when routes or scenarios change. Managers can view configured inbound/outbound routes attached to their own facilities, while inventory/history remain restricted to assigned facilities.

## Domain and persistence

`src/lib/domain.ts` defines canonical integer dispensing units, integer INR minor currency units, typed records, actor scope and the fixed simulation clock. SQL schema and Drizzle migrations are in `src/db/`. Composite tenant/entity keys prevent cross-tenant foreign-key references. Nonnegative quantities, `reserved <= onHand`, unique SKU/date keys and distinct approver indexes are database constraints.

`loadNetwork` uses one parameterized SQL statement with tenant predicates in every subquery. This provides one consistent database snapshot and avoids per-table connection fan-out. JSON row keys are mapped to the typed domain at the repository boundary. The seed size is small enough for in-process computation; large operational deployments would need historical aggregation/windowing rather than loading all history on every mutation.

Every inventory mutation first locks its tenant row, then batches in stable order. The service loads current state within the transaction, checks revision/version and authorization, applies a pure command, persists changed rows and appends audit/idempotency records before committing. Audit updates and deletes are rejected by a database trigger. The tenant lock intentionally favors reliable serialization over high-throughput parallel writes.

## Transfer state machine

```mermaid
stateDiagram-v2
  [*] --> Pending: validate and reserve
  Pending --> Approved: donor + receiver / distinct actors
  Pending --> Rejected: release reservation
  Pending --> Cancelled: release reservation
  Approved --> Cancelled: release reservation
  Approved --> InTransit: revalidate / decrement donor
  InTransit --> Received: credit same lot / close transit
```

Approval/dispatch revalidate routes, demand, shelf life, quantity and competing commitments. Pending inbound is planning context for matching, never confirmed supply in stockout/procurement baselines. Feasible approved/in-transit inbound is modeled separately from on-hand stock. Dispatch maintains donor + transit + receiver conservation. Receipt preserves lot, expiry and acquisition cost. Simulation mode compresses transport waiting; actual routes and dates remain labeled estimates. There is no cancellation after dispatch; no operational exception resolution workflow is exposed because real shipments are outside scope.

Expired reservations are released and audited on authorized workspace reads and mutations; there is no background scheduler. With no active traffic, cleanup occurs on the next authorized request. Idempotency records bind actor, tenant, key and request hash. Same-key retries return the committed result; mismatched replays conflict.

## Intelligence

- `stockout.ts`: valid 90-day maximum historical window; calendar 7/28-day means, naive and alpha-0.35 EWMA; last 14 valid observations for rolling model selection, with MAE/WAPE. Missing/censored observations are excluded and counted. This selection score is internal validation, not independent future accuracy.
- `simulator.ts`: daily receipt arrival, expired-stock removal, FEFO allocation, unmet demand and lot-level waste. The expiry date is the last usable day. Integer daily demand is the difference of cumulative rounded expectations.
- `expiry.ts`: remaining batch quantity at expiry and acquisition value, quarantined/expired exceptions and outside-horizon labeling. Unknown demand yields conservative at-risk estimates rather than a safety claim.
- `redistribution.ts`: deterministic greedy ranking by incremental shortage avoidance, expiry reduction, route cost, then ID. It is not globally optimal. Binary search finds donor-feasible quantity; receiver use before expiry and incremental shortage reduction cap the allocation. Active commitments constrain stock, route and destination capacity.
- `procurement.ts`: forecast net usable demand through supplier lead time + review period + safety period. Safety is counted once inside that horizon, not added again as ending reserve. Confirmed inbound/feasible approved transfers, shared supplier availability, pack-rounded MOQ, storage and budget constrain orders. Earlier unmet demand remains visible when orders arrive too late. The procurement horizon can differ from the 30-day stockout display horizon and is exposed on each recommendation.
- `simulation.ts`: immutable demand/outbreak, supplier/route delay, closure, budget and loss scenarios. Same clock and baseline assumptions permit a counterfactual comparison.
- `ai/explain.ts`: sanitized numeric evidence and known IDs only; structured schema, unknown-ID/numeric-claim rejection, timeout, one transient retry, evidence-hash cache and deterministic fallback. No tool or mutation access.

The decision view places canonical safety stock, supplier lead time, selected-plan shortage/expiry impact, route cost and operational feasibility checks beside generated prose. These values come from the current engine payload, not model text. Rehearsal explanations use current browser state and a locally generated evidence hash, with an explicit deterministic label.

Simulation defaults are configurable demonstration assumptions, not clinical safety standards. Average coverage is censored at the 30-day horizon. Shortage-days sum medicine–facility days, not patient days. Financial metrics distinguish acquisition value potentially wasted, purchase estimates and route cost; they are not lives saved or measured real-world savings.

## Operations

Single Next standalone Node service, Neon pooled runtime URL, unpooled migration URL, Firebase Admin server credentials, public Firebase client config at build time, optional Gemini server key/model. `/api/health` is liveness; `/api/ready` checks database connectivity. Render/Azure host secrets at runtime. A separate Docker migration target supports controlled release migrations; the final runtime image is non-root.
