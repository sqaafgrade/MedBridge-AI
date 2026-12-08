# Design system and screen specification
## Visual language
Enterprise healthcare, restrained and confident. Light landing page, dark-first workspace with optional light theme. Midnight #080F1D, navy #101C30, teal #14B8A6, indigo #6366F1, critical #F43F5E, amber #F59E0B, light #F8FAFC. Use accessible contrast, Inter or Geist, 8px spacing grid, 12–16px card radius, thin borders, minimal shadows. Avoid excessive gradients, glass effects and decorative charts. Use Lucide icons with labels for ambiguous actions.

## Landing page
Sticky navigation: logo, Platform, How it works, Impact, Sign in. Hero: “Essential medicines. Available when they matter.” Subheading explains forecasting and redistribution. Primary CTA Continue with Google; secondary Explore demo opens read-only synthetic workspace without write access. Hero visual is a live-style dashboard preview using actual seeded data, clearly labeled simulation. Follow with problem/solution narrative, five capabilities, interactive three-step shortage-to-transfer walkthrough, methodology/trust section, final CTA and footer. No fabricated testimonials, partners or real-world impact metrics. Mobile hero stacks, nav collapses.

## Authentication
Single Google sign-in button, Firebase popup with redirect fallback; loading, cancelled, denied, expired session and offline states. After authentication resolve membership; unassigned accounts get a read-only demo or access-request screen. Sign-out clears local session and server cookie.

## Workspace shell
Desktop 248px sidebar, top bar with facility filter, date/as-of label, notifications, avatar and theme. Tablet collapsible rail; mobile bottom navigation Overview, Risks, Transfers, More. Filters in a sheet; tables become cards or horizontally scroll within their own container. No page-level overflow. Breadcrumbs and persistent simulation label.

## Screens
- Overview: KPI row (critical SKUs, projected stockouts, expiry value, pending proposals), risk timeline, facility network, prioritized action queue, recent activity. Clicking KPI drills into filtered detail.
- Stockout intelligence: sortable risk table with SKU, facility, on-hand, daily demand, stockout date, lead time, confidence. Detail drawer: history and forecast band, inbound timeline, assumptions, recommended actions.
- Expiry center: batch timeline, at-risk units/value, FEFO consumption projection, transfer eligibility, quarantine status.
- Redistribution: donor/receiver comparison, map and route constraints, quantity and cost breakdown, reserve after transfer, alternatives and proposal review. Map routes simulated and labeled, with table fallback.
- Procurement: residual shortages, recommended pack quantities, arrival dates, supplier options, budget constraints and unmet demand.
- AI decision center: evidence-linked explanation, scenario comparison and suggested next steps. Never allow model to approve actions.
- Inventory: batch CRUD for authorized managers, CSV import preview with row errors, search, filters, pagination, export.
- Facilities: network list, capacity, storage compatibility, route matrix and facility detail.
- Audit: immutable event timeline, actor, timestamp, before/after state, proposal ID.
- Settings: profile, theme, role, simulation reset (authorized and confirmed).

## Interaction rules
150–250ms transitions, subtle stagger on initial load, chart reveal once, reduced-motion support. Skeletons match layout; empty states explain next action; errors offer retry. Confirm mutations and show server result, never fake success. Keyboard focus visible, semantic headings, accessible dialogs, chart data tables, WCAG AA target, 44px touch targets. Test 360/390/768/1024/1440px.
