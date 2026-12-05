// ============================================================
// src/test/redistributionCompute.test.ts
// Tier 1b: Expiry, smart redistribution, and procurement tests
// ============================================================

import { describe, it, expect } from 'vitest';
import {
  analyzeExpiryRisks,
  assessBatchExpiry,
  buildProcurementPlan,
  computeRecommendedOrderQty,
  computeReorderPoint,
  generateTransferProposals,
  predictAllStockouts,
} from '@/lib/supplyCompute';
import {
  BENCHMARK_FACILITIES,
  BENCHMARK_INVENTORY,
  BENCHMARK_MEDICINES,
  REGIONAL_FACILITIES,
  REGIONAL_INVENTORY,
  REGIONAL_MEDICINES,
  TRANSPORT_ROUTES,
} from '@/lib/constants';
import { ExpiryAction, ProposalStatus } from '@/types';

describe('expiryEngine & redistributionEngine & procurementEngine', () => {
  it('detects expiring surplus in Facility B Medicine X batch B-X01', () => {
    const risks = analyzeExpiryRisks(BENCHMARK_INVENTORY, BENCHMARK_MEDICINES);
    const bx1 = risks.find((r) => r.batchId === 'B-X01')!;
    expect(bx1.atRiskWastageUnits).toBe(24);
    expect(bx1.recommendedAction).toBe(ExpiryAction.RedistributeSurplus);
  });

  it('flags urgent quarantine review when batch expires within 7 days with surplus', () => {
    const med = BENCHMARK_MEDICINES[0];
    const res = assessBatchExpiry('FAC-B', med, { batchId: 'EXP-7', quantity: 30, daysUntilExpiry: 5 }, 2);
    expect(res.atRiskWastageUnits).toBe(20);
    expect(res.recommendedAction).toBe(ExpiryAction.UrgentQuarantineReview);
    const fefo = assessBatchExpiry('FAC-B', med, { batchId: 'FEFO-20', quantity: 10, daysUntilExpiry: 20 }, 2);
    expect(fefo.atRiskWastageUnits).toBe(0);
    expect(fefo.recommendedAction).toBe(ExpiryAction.PrioritizeFEFO);
  });

  it('generates transfer proposal from Facility B to Facility A for Medicine X', () => {
    const predictions = predictAllStockouts(BENCHMARK_INVENTORY, BENCHMARK_MEDICINES);
    const proposals = generateTransferProposals(
      BENCHMARK_FACILITIES,
      BENCHMARK_MEDICINES,
      BENCHMARK_INVENTORY,
      predictions,
      TRANSPORT_ROUTES,
    );
    const medXTransfer = proposals.find((p) => p.medicineId === 'MED-X' && p.targetFacilityId === 'FAC-A');
    expect(medXTransfer).toBeDefined();
    expect(medXTransfer!.sourceFacilityId).toBe('FAC-B');
    expect(medXTransfer!.wastagePreventedUnits).toBeGreaterThan(0);
    expect(medXTransfer!.status).toBe(ProposalStatus.Pending);
  });

  it('blocks refrigerated transfers to facilities without cold-chain capability', () => {
    const predictions = predictAllStockouts(REGIONAL_INVENTORY, REGIONAL_MEDICINES);
    const proposals = generateTransferProposals(
      REGIONAL_FACILITIES,
      REGIONAL_MEDICINES,
      REGIONAL_INVENTORY,
      predictions,
      TRANSPORT_ROUTES,
    );
    const invalidColdTransfer = proposals.find(
      (p) => p.targetFacilityId === 'FAC-D' && p.medicineId === 'MED-INS',
    );
    expect(invalidColdTransfer).toBeUndefined();
  });

  it('computes reorder point, EOQ, and procurement plan considering transfers', () => {
    expect(computeReorderPoint(2, 5, 5)).toBe(20);
    expect(computeRecommendedOrderQty(2, 5, 10, 21)).toBe(42);
    expect(() => computeReorderPoint(2, 0)).toThrow(RangeError);

    const predictions = predictAllStockouts(REGIONAL_INVENTORY, REGIONAL_MEDICINES);
    const proposals = generateTransferProposals(
      REGIONAL_FACILITIES,
      REGIONAL_MEDICINES,
      REGIONAL_INVENTORY,
      predictions,
      TRANSPORT_ROUTES,
    );
    const plan = buildProcurementPlan(predictions, REGIONAL_MEDICINES, proposals);
    expect(plan.length).toBeGreaterThan(0);
    expect(plan.some((p) => p.facilityId === 'FAC-D' && p.medicineId === 'MED-INS')).toBe(true);
    expect(plan[0].recommendedOrderUnits).toBeGreaterThan(0);
  });
});
