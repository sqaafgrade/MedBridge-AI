# Testing & QA Verification Manifest — MedBridge AI

## 1. Multi-Tier Vitest + JSDOM Architecture
Tests are split by domain inside `src/test/` (every file <= 99 lines):

| Suite | Tier | Purpose | Tests | Status |
|---|---|---|---|---|
| `stockoutCompute.test.ts` | Tier 1a | EMA consumption, 4-day stockout benchmark, `RangeError` boundaries | 6 | Passing |
| `redistributionCompute.test.ts` | Tier 1b | Batch expiry wastage, FEFO, cold-chain constraint matching, ROP/EOQ | 5 | Passing |
| `hooks.test.ts` | Tier 2 | `useRedistribution` & `useSupplyAnalytics` state transitions | 2 | Passing |
| `rendering.test.tsx` | Tier 3 | Landmarks, `.sr-only` SVG twins, RTL `dir="rtl"`, insight cards | 4 | Passing |
| `dom.test.tsx` | Tier 4 | Stock simulation edits, proposal approval/dispatch, tab/RTL switches | 4 | Passing |
| `api.test.ts` | Tier 5 | Live Express 5 HTTP `/api/health`, `/api/supply-insights`, 400 checks, LRU cache | 5 | Passing |
| **TOTAL** | **All** | **Full Verification Suite** | **26 / 26** | **100% Passing** |

## 2. Coverage Highlights (`npm run test:coverage`)
* `src/lib/compute/`: **100% Statements, 100% Functions, 100% Lines**
* `src/lib/constants/` & `src/types/`: **100% Statements, 100% Branches, 100% Functions**
* `src/components/`: **99.28% Statements, 100% Functions**
* Overall repository coverage: **89.14% Statements / Lines**

## 3. Execution Commands
```bash
npm run lint
npm run build
npm run test:run
npm run test:coverage
```
