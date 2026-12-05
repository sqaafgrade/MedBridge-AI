# Problem Statement Alignment — MedBridge AI

## 1. Problem Definition
Healthcare facilities frequently experience preventable shortages of essential medicines alongside silent expiry wastage at neighboring facilities due to fragmented inventory visibility, reactive procurement, and manual redistribution workflows. MedBridge AI delivers proactive, AI-assisted supply intelligence using digital inventory, historical consumption, batch expiry, and transport constraints.

## 2. Feature-to-Requirement Mapping

### §1.1 Predictive Stockout Intelligence
* **Challenge:** Unexpected shortages of essential medicines without early warning.
* **Alignment:** `stockoutEngine.ts` computes exponentially weighted daily consumption (`alpha = 0.35`) and `daysUntilStockout` against supplier lead time. In the benchmark scenario, `FAC-A` holding 5 units of `MED-X` at `1.25/day` is flagged as `Critical` with an exact `4d` runway inside `OverviewDashboard.tsx` and `RunwayChart.tsx`.

### §1.2 Medicine Expiry Intelligence
* **Challenge:** Expiry of medicines due to poor demand planning.
* **Alignment:** `expiryEngine.ts` performs batch-ordered FEFO consumption simulation, identifying `24` expiring units in `FAC-B` batch `B-X01` (60 units, 18d expiry at 2.0/day) and surfacing financial loss and FEFO actions in `ExpiryIntelligence.tsx` and `ExpiryHeatmap.tsx`.

### §1.3 Smart Resource Redistribution
* **Challenge:** Inefficient distribution and poor cross-facility visibility.
* **Alignment:** `redistributionEngine.ts` matches surplus donors to at-risk recipients while validating cold-chain compatibility, remaining batch shelf life, courier transit hours, and route capacity, generating authorized `TransferProposal` workflows in `RedistributionHub.tsx` and `ProposalCard.tsx`.

### §1.4 Intelligent Procurement Planning
* **Challenge:** Delayed procurement and replenishment.
* **Alignment:** `procurementEngine.ts` calculates post-transfer stock, safety buffer Reorder Points (`ROP`), supplier lead times, and 21-day target EOQ order quantities in `ProcurementPlanner.tsx`.

### §1.5 AI Decision Intelligence
* **Challenge:** Explaining why shortages occur, which facilities are impacted, and which actions reduce risk.
* **Alignment:** `server/aiService.ts` + `server/heuristicEngine.ts` generate localized (`en`, `es`, `ar` RTL, `hi`) explanations (`whyShortageOccurs`, `affectedFacilities`, `recommendedActions`) behind a zero-trust Express 5 gateway in `DecisionIntelligence.tsx`.
