# Accessibility Statement — MedBridge AI

MedBridge AI is built with semantic HTML, keyboard navigation, high-contrast focus indicators, live-region announcements, and reduced-motion support across both the public landing site and the interactive supply workspace.

## Implemented Accessibility Practices

- **Skip Navigation & Landmarks:** Both the landing page (`src/components/landing.tsx`) and workspace (`src/components/workspace.tsx`) provide `.skip-link` anchors jumping directly to `<main id="main">` and `<main id="workspace-main">`, alongside `<header>`, `<nav>`, `<main>`, `<section>`, and `<footer>` landmarks.
- **Keyboard & Focus Visibility:** Global `:focus-visible` styling (`3px solid #7954b0` with `4px` offset in `src/app/globals.css`) and interactive tablist arrow-key/Home/End navigation in the landing workflow (`role="tablist"`, `role="tab"`, `role="tabpanel"`).
- **Touch Targets & Responsive Tables:** Buttons, icon buttons, navigation links, and Leaflet map controls enforce a `44px` minimum hit target (`min-height: 44px` / `44px × 44px`). Data tables render explicit `role="table"`, `scope="col"`, and responsive `data-label` attributes for narrow viewports.
- **Status Announcements & Loading States:**
  - Page route transitions render `PageLoader` (`src/components/page-loader.tsx`) with `role="status"`, `aria-live="polite"`, and descriptive `aria-label` text while hiding decorative bouncing-ball elements (`aria-hidden="true"`).
  - Form errors and toast banners use `role="alert"` or `role="status"`, and AI explanation panels use `aria-live="polite"`.
- **Visualizations & Non-Color Indicators:** Charts (`src/components/charts.tsx`) and the network diagram (`src/components/network.tsx`) expose `role="img"` and descriptive labels; risk and priority badges pair semantic color with text labels and icons.
- **Reduced Motion:** Landing animations wrap in `<MotionConfig reducedMotion="user">` (`motion/react`), and `src/app/globals.css` includes `@media (prefers-reduced-motion: reduce)` to neutralize CSS animations and transitions.
