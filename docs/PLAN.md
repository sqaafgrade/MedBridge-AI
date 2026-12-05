# System Engineering Plan & Requirements Traceability Matrix — MedBridge AI

## 1. Domain Summary & Personas
* **Vertical:** Healthcare Supply-Chain Intelligence & Inter-Facility Medicine Redistribution.
* **Personas:** Hospital Pharmacists, Regional Supply Coordinators, Procurement Officers, Authorized Approvers.
* **Objective:** Prevent medicine shortages and expiry wastage proactively using digital inventory, historical consumption, batch expiry, and transport constraints.

## 2. Requirements Traceability Matrix (RTM)

| Req ID | Requirement Description | Priority | Target User | Implementation File | Verification Method | Status |
|---|---|---|---|---|---|---|
| **REQ-01** | Predictive stockout engine computing EMA velocity & days remaining | `Must` | Pharmacists | `src/lib/compute/stockoutEngine.ts`, `OverviewDashboard.tsx` | `src/test/stockoutCompute.test.ts` | Verified |
| **REQ-02** | Batch-level expiry intelligence & FEFO wastage calculation | `Must` | Pharmacists | `src/lib/compute/expiryEngine.ts`, `ExpiryIntelligence.tsx` | `src/test/redistributionCompute.test.ts` | Verified |
| **REQ-03** | Constraint-aware surplus-shortage matching (expiry, cold-chain, transit) | `Must` | Coordinators | `src/lib/compute/redistributionEngine.ts`, `RedistributionHub.tsx` | `src/test/redistributionCompute.test.ts` | Verified |
| **REQ-04** | Authorized personnel transfer proposal approval & inventory dispatch | `Must` | Approvers | `src/hooks/useRedistribution.ts`, `ProposalCard.tsx` | `src/test/dom.test.tsx`, `src/test/hooks.test.ts` | Verified |
| **REQ-05** | Intelligent procurement planning (ROP, lead time, EOQ order qty) | `Must` | Procurement | `src/lib/compute/procurementEngine.ts`, `ProcurementPlanner.tsx` | `src/test/redistributionCompute.test.ts` | Verified |
| **REQ-06** | Server-side AI decision intelligence explaining why/who/action | `Must` | All Leads | `server/aiService.ts`, `server/heuristicEngine.ts`, `DecisionIntelligence.tsx` | `src/test/api.test.ts` | Verified |
| **REQ-07** | Exact problem-statement benchmark (Facilities A,B,C; Med X,Y,Z) | `Must` | Evaluators | `src/lib/constants/benchmarkScenario.ts` | `src/test/stockoutCompute.test.ts`, `redistributionCompute.test.ts` | Verified |
| **REQ-08** | WCAG 2.2 AA accessibility, `.sr-only` SVG twins, & RTL Arabic | `Must` | All Users | `index.html`, `src/index.css`, all `src/components/*` | `src/test/rendering.test.tsx`, `src/test/dom.test.tsx` | Verified |
| **REQ-09** | Offline-first storage resilience & scoped cloud database rules | `Should` | Staff | `src/services/storageService.ts`, `firestore.rules` | Build & Architecture Audit | Verified |
