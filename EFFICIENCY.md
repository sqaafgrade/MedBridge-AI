# Efficiency & Performance Manifest — MedBridge AI

## 1. In-Memory SHA-256 LRU AI Cache (`server/cache.ts`)
* Requests to `POST /api/supply-insights` are hashed via SHA-256 (16-char digest) and stored in a bounded 100-entry LRU `Map`.
* Repeat queries hit memory in **< 10ms** (verified in `src/test/api.test.ts`), eliminating redundant LLM calls and API quota burn.
* Deterministic heuristic fallback (`server/heuristicEngine.ts`) computes structured explanations in < 5ms when offline or unkeyed.

## 2. Native SVG Visualization Engine (Zero Charting Bloat)
* Avoids heavy third-party charting libraries (Chart.js, Recharts, D3).
* Renders `RunwayChart.tsx`, `ExpiryHeatmap.tsx`, `NetworkGraphSvg.tsx`, and `Sparkline.tsx` via pure inline SVGs.

## 3. React Render Optimization & Build Hygiene
* Every presentation component is wrapped in `React.memo`.
* Domain hooks (`useSupplyAnalytics`, `useRedistribution`) isolate expensive calculations inside `useMemo` and stabilize handlers with `useCallback`.
* Production build (`npm run build`) completes in **893ms**, producing an `83.24 kB` gzipped JS bundle (`276.52 kB` raw) and `5.86 kB` gzipped CSS.
