# Problem statement and product requirements
Healthcare facilities may experience shortages while nearby facilities hold surplus stock that may expire. Fragmented visibility, delayed procurement and reactive planning cause avoidable waste and supply disruption. Build a simulated network decision-support platform that anticipates shortages and proposes feasible interventions.

## Users and boundaries
Network coordinator: view network, propose transfers and procurement. Facility manager: inspect assigned inventory and approve authorized inbound/outbound proposals. Viewer: read-only. No patient records, prescribing, dispensing, real orders or real shipments. Google login alone does not confer authorization.

## Core requirements
1. Stockout: forecast consumption, projected stock, days to shortage, confidence and risk before lead time expires.
2. Expiry: batch-level FEFO simulation, at-risk quantity and estimated inventory value; expired stock never counts as available.
3. Redistribution: match identical medicine SKU/form/strength/unit, donor reserve, receiver demand, expiry, route time, capacity and storage compatibility; propose rather than execute.
4. Procurement: calculate residual demand after feasible confirmed inbound transfers, account for supplier lead time, pack size and budget; show unfilled demand.
5. Decision intelligence: explain evidence, constraints, alternatives, uncertainty and recommended next action using computed facts.

## End-to-end workflow
Seed or import validated data → compute risks → rank actions → inspect evidence → propose transfer → authorized donor and receiver approval → simulate dispatch and receipt → recompute risks → audit. Reject/cancel paths release reservations. Procurement remains a simulated recommendation.

## Acceptance criteria
Every core feature works on a reproducible dataset; each recommendation traces to source records and formula version; no negative inventory or double allocation; unauthorized actions fail server-side; mobile layout works at 360px; AI outage does not disable analytics. Report modeled outcomes, not real patient impact. Distinguish projected shortage-days avoided, at-risk units potentially saved, transfer cost and procurement cost from observed outcomes.
