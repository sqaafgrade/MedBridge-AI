// ============================================================
// src/types/analytics.ts
// Output types for stockout, expiry, redistribution, and procurement
// ============================================================

import { RiskLevel } from './inventory';

export interface StockoutPrediction {
  facilityId: string;
  medicineId: string;
  currentStock: number;
  avgDailyConsumption: number;
  weightedDailyConsumption: number;
  daysUntilStockout: number;
  riskLevel: RiskLevel;
  safetyBufferDays: number;
  isAtRisk: boolean;
}

export enum ExpiryAction {
  NormalRotation = 'Normal Rotation',
  PrioritizeFEFO = 'Prioritize FEFO Dispensing',
  RedistributeSurplus = 'Redistribute Before Expiry',
  UrgentQuarantineReview = 'Urgent Expiry Intervention',
}

export interface ExpiryRiskAssessment {
  facilityId: string;
  medicineId: string;
  batchId: string;
  batchQuantity: number;
  daysUntilExpiry: number;
  projectedConsumptionBeforeExpiry: number;
  atRiskWastageUnits: number;
  estimatedLossUsd: number;
  recommendedAction: ExpiryAction;
  riskLevel: RiskLevel;
}

export enum ProposalStatus {
  Pending = 'Pending Authorization',
  Approved = 'Approved',
  Dispatched = 'Dispatched',
  Declined = 'Declined',
}

export interface TransferProposal {
  proposalId: string;
  sourceFacilityId: string;
  targetFacilityId: string;
  medicineId: string;
  batchId: string;
  transferUnits: number;
  sourceDaysRemainingBefore: number;
  sourceDaysRemainingAfter: number;
  targetDaysRemainingBefore: number;
  targetDaysRemainingAfter: number;
  batchDaysUntilExpiry: number;
  transitHours: number;
  distanceKm: number;
  transferCostUsd: number;
  wastagePreventedUnits: number;
  feasibilityScore: number;
  status: ProposalStatus;
  rationale: string;
}

export interface ProcurementRecommendation {
  facilityId: string;
  medicineId: string;
  currentStock: number;
  projectedPostTransferStock: number;
  reorderPointUnits: number;
  recommendedOrderUnits: number;
  leadTimeDays: number;
  orderByDays: number;
  estimatedOrderCostUsd: number;
  urgency: RiskLevel;
  reason: string;
}
