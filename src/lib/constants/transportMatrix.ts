// ============================================================
// src/lib/constants/transportMatrix.ts
// Inter-facility courier routes, transit times, and cold-chain limits
// ============================================================

import type { TransportRoute } from '@/types';

export const TRANSPORT_ROUTES: TransportRoute[] = [
  { fromFacilityId: 'FAC-B', toFacilityId: 'FAC-A', distanceKm: 14, transitHours: 0.6, maxCapacityUnits: 80, supportsColdChain: true, transferCostUsd: 35 },
  { fromFacilityId: 'FAC-A', toFacilityId: 'FAC-B', distanceKm: 14, transitHours: 0.6, maxCapacityUnits: 80, supportsColdChain: true, transferCostUsd: 35 },
  { fromFacilityId: 'FAC-C', toFacilityId: 'FAC-A', distanceKm: 22, transitHours: 0.9, maxCapacityUnits: 70, supportsColdChain: true, transferCostUsd: 48 },
  { fromFacilityId: 'FAC-A', toFacilityId: 'FAC-C', distanceKm: 22, transitHours: 0.9, maxCapacityUnits: 70, supportsColdChain: true, transferCostUsd: 48 },
  { fromFacilityId: 'FAC-C', toFacilityId: 'FAC-B', distanceKm: 19, transitHours: 0.8, maxCapacityUnits: 75, supportsColdChain: true, transferCostUsd: 42 },
  { fromFacilityId: 'FAC-B', toFacilityId: 'FAC-C', distanceKm: 19, transitHours: 0.8, maxCapacityUnits: 75, supportsColdChain: true, transferCostUsd: 42 },
  { fromFacilityId: 'FAC-B', toFacilityId: 'FAC-D', distanceKm: 34, transitHours: 1.4, maxCapacityUnits: 50, supportsColdChain: false, transferCostUsd: 65 },
  { fromFacilityId: 'FAC-A', toFacilityId: 'FAC-D', distanceKm: 26, transitHours: 1.1, maxCapacityUnits: 60, supportsColdChain: false, transferCostUsd: 52 },
  { fromFacilityId: 'FAC-C', toFacilityId: 'FAC-D', distanceKm: 28, transitHours: 1.2, maxCapacityUnits: 60, supportsColdChain: false, transferCostUsd: 55 },
];
