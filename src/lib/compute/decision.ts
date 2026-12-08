import { ALGORITHM_VERSION, type Network } from '../domain';
import type { Forecast } from './stockout';
export interface DecisionBrief {
  summary: string;
  causes: string[];
  evidenceIds: string[];
  recommendedAction: 'review_transfer' | 'review_procurement' | 'monitor' | 'request_history';
  alternatives: string[];
  uncertainty: string;
  limitations: string[];
  algorithmVersion: string;
}
export function decisionBrief(n: Network, r: Forecast): DecisionBrief {
  return {
    summary: `${n.medicines.find((m) => m.id === r.medicineId)?.name || 'Selected medicine'} at ${n.facilities.find((f) => f.id === r.facilityId)?.name || 'selected facility'} requires ${r.demand.daily === null ? 'better demand evidence' : r.shortage ? 'a supply review' : 'continued monitoring'}. The inventory projection uses observed demand, eligible batches, confirmed receipts and expiry.`,
    causes: [
      r.demand.daily === null
        ? 'Demand history is insufficient to assess supply adequacy.'
        : r.shortage
          ? 'Projected demand exceeds usable supply within the planning horizon.'
          : 'Usable supply covers modeled demand within the planning horizon.',
      r.demand.missingDays
        ? 'Missing history reduces forecast reliability.'
        : 'Historical observations support the selected forecasting baseline.',
    ],
    evidenceIds: [r.id, ...r.evidenceIds.slice(0, 5)],
    recommendedAction:
      r.demand.daily === null ? 'request_history' : r.shortage ? 'review_transfer' : 'monitor',
    alternatives: [
      'Review supplier availability and procurement lead times.',
      'Confirm recent demand and receipt dates with facility staff.',
    ],
    uncertainty: `${r.demand.confidence} evidence confidence. ${r.demand.uncertainty.kind}; these are scenarios rather than guaranteed outcomes.`,
    limitations: [
      'Synthetic data and estimated transport conditions.',
      'Donor reserve, medicine identity, storage, route capacity and arrival constraints require revalidation before action.',
      'No clinical advice or real-world ordering or shipment.',
      'The greedy redistribution heuristic is not globally optimal.',
    ],
    algorithmVersion: ALGORITHM_VERSION,
  };
}
