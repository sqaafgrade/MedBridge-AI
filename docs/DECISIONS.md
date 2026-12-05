# Architecture Decision Records (ADRs) — MedBridge AI

## ADR-001: Decoupled React 19 + Express 5 Gateway Architecture
* **Status:** Accepted
* **Context:** Healthcare supply platforms must never expose AI API credentials in client bundles.
* **Decision:** Segregate the React 19 + Vite frontend (`src/`) from an Express 5 backend (`server.ts`, `server/`), routing all GenAI requests through `POST /api/supply-insights`.
* **Consequence:** Zero client-side API keys, centralized rate limiting, and clean SPA static serving via Express 5 `*splat`.

## ADR-002: Pure Deterministic Supply Compute Layer (`src/lib/compute/`)
* **Status:** Accepted
* **Context:** Stockout forecasting, expiry wastage, redistribution matching, and EOQ procurement must be verifiable without React/DOM dependencies.
* **Decision:** Isolate all mathematical and constraint-matching algorithms into pure functions in `src/lib/compute/` re-exported via `src/lib/supplyCompute.ts`.
* **Consequence:** Achieved 100% statement and function coverage in `src/lib/compute/` with deterministic `RangeError` validation.

## ADR-003: Strict Module (<= 200 Lines) & Function (<= 30 Lines) Limits
* **Status:** Accepted
* **Context:** Monolithic files inflate cyclomatic complexity and degrade maintainability.
* **Decision:** Decompose constants (`src/lib/constants/`), compute (`src/lib/compute/`), server (`server/`), and UI sub-components (`RunwayChart`, `ExpiryHeatmap`, `NetworkGraphSvg`, `ProposalCard`, `KpiStrip`) with barrel facades.
* **Consequence:** Every file in the repository is <= 153 lines.

## ADR-004: Zero-Trust Security & CWE-209 Mitigation
* **Status:** Accepted
* **Context:** Healthcare telemetry APIs face injection, oversized payload, and information leakage risks.
* **Decision:** Enforce Helmet CSP, dynamic CORS allowlist, 15 KB JSON limit, 30 req/min rate limit, strict numeric type guards, dynamic control-char sanitization, generic 500 error responses, and scoped `firestore.rules`.

## ADR-005: In-Memory SHA-256 LRU Caching & Heuristic Fallback
* **Status:** Accepted
* **Context:** Identical supply snapshots should not incur repeated LLM latency or fail when offline/unkeyed.
* **Decision:** Hash validated payloads with SHA-256 (16-char digest) in a 100-entry LRU cache (`server/cache.ts`) and fall back to `generateHeuristicDecisionBrief` in <10ms.

## ADR-006: Native SVG Visualization Engine with WCAG 2.2 AA Twin Representation
* **Status:** Accepted
* **Context:** Third-party charting libraries bloat bundles and often fail screen reader accessibility.
* **Decision:** Render all sparklines, runway bars, expiry heatmaps, and network topologies as lightweight native SVGs paired with adjacent `.sr-only` structured lists and automatic Arabic RTL (`dir="rtl"`) support.
