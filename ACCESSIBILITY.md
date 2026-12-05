# Accessibility Compliance Manifest (WCAG 2.2 AA) — MedBridge AI

## 1. Semantic HTML5 Landmark Tree
* `<header aria-label="MedBridge AI application header">` with `<nav aria-label="Main navigation tabs">` and `role="tablist"` / `role="tab"` (`aria-selected`, `aria-controls`).
* Single primary `<main id="main-viewport">` hosting the active `role="tabpanel"`.
* Domain `<section>` landmarks and `<footer aria-label="Application footer">`.
* Skip-to-content link in `index.html` (`#main-viewport`).

## 2. Twin Representation Rule for Visualizations
Every SVG visualization pairs an `aria-hidden="true"` / `role="presentation"` graphic with an adjacent `.sr-only` structured readout:
* `RunwayChart.tsx` -> `<ul className="sr-only" aria-label="Stockout runway forecast description">`
* `ExpiryHeatmap.tsx` -> `<ul className="sr-only" aria-label="Batch expiry risk heatmap description">`
* `NetworkGraphSvg.tsx` -> `<ul className="sr-only" aria-label="Facility redistribution network description">`
* `Sparkline.tsx` -> `<span className="sr-only">` consumption min/max/latest readout

## 3. Keyboard, Forms, Live Regions & RTL
* High-contrast `:focus-visible` green outline (`#10b981`) in `src/index.css`.
* Form inputs grouped in `<fieldset><legend>` with explicit `<label htmlFor="...">` associations (`InventoryEditor.tsx`, `DecisionIntelligence.tsx`).
* `AlertBanner.tsx` uses `role="alert"` + `aria-live="assertive"`.
* `DecisionIntelligence.tsx` uses `aria-live="polite"` + `aria-busy={isLoading}`.
* Status never relies on color alone (`StatusBadge.tsx` combines icon + text + semantic color).
* Automatic RTL (`dir="rtl"`) and `.font-arabic` switching when Arabic (`ar`) is selected.
