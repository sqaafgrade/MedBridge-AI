# Code Quality Manifest — MedBridge AI

## 1. Strict Layer Segregation
* `src/types/` — Centralized domain TypeScript enums and interfaces (`zero any`).
* `src/lib/compute/` — Pure deterministic mathematical engines (zero DOM/React imports), re-exported via `src/lib/supplyCompute.ts`.
* `src/lib/constants/` — Modular scenario baselines & localization dictionaries, re-exported via `src/lib/constants.ts`.
* `src/services/` — Resilient I/O (`safeParse`) and REST API wrappers.
* `src/context/` & `src/hooks/` — Memoized state management (`useMemo`, `useCallback`).
* `src/components/` — `React.memo`-wrapped presentation views decomposed into focused sub-components.
* `server/` & `server.ts` — Modular Express 5 gateway (`cache.ts`, `validators.ts`, `middleware.ts`, `heuristicEngine.ts`, `aiService.ts`, `app.ts`).

## 2. Compiler & Linter Discipline
* **TypeScript:** `strict: true`, `noImplicitAny: true`, `strictNullChecks: true`, `noUnusedLocals: true`, `noUnusedParameters: true`, `"exclude": ["src/test"]`, `src/vite-env.d.ts` present.
* **Oxlint:** `.oxlintrc.json` enforces `react/rules-of-hooks` and `react/only-export-components`. Command `npm run lint` passes with **0 warnings and 0 errors**.
* **Module Line Limits:** 100% of source and test modules are **<= 153 lines** (well below the 200-line cap).

## 3. Repository Governance
Includes `.github/workflows/ci.yml`, `.editorconfig`, `.pre-commit-config.yaml`, `LICENSE`, `docs/DECISIONS.md`, `docs/PLAN.md`, and `docs/CODE_QUALITY_REPORT.md`.
