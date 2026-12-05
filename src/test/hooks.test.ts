// ============================================================
// src/test/hooks.test.ts
// Tier 2: Custom React hook state transition tests (renderHook)
// ============================================================

import { describe, it, expect } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useRedistribution } from '@/hooks/useRedistribution';
import { useSupplyAnalytics } from '@/hooks/useSupplyAnalytics';
import { predictAllStockouts } from '@/lib/supplyCompute';
import {
  BENCHMARK_FACILITIES,
  BENCHMARK_INVENTORY,
  BENCHMARK_MEDICINES,
  TRANSPORT_ROUTES,
} from '@/lib/constants';
import { ProposalStatus } from '@/types';

describe('useRedistribution and useSupplyAnalytics hooks', () => {
  it('updates proposal status via updateProposalStatus and resets cleanly', () => {
    const predictions = predictAllStockouts(BENCHMARK_INVENTORY, BENCHMARK_MEDICINES);
    const { result } = renderHook(() =>
      useRedistribution(
        BENCHMARK_FACILITIES,
        BENCHMARK_MEDICINES,
        BENCHMARK_INVENTORY,
        predictions,
        TRANSPORT_ROUTES,
      ),
    );

    expect(result.current.proposals.length).toBeGreaterThan(0);
    const targetId = result.current.proposals[0].proposalId;

    act(() => {
      result.current.updateProposalStatus(targetId, ProposalStatus.Approved);
    });
    expect(result.current.proposals[0].status).toBe(ProposalStatus.Approved);

    act(() => {
      result.current.resetStatuses();
    });
    expect(result.current.proposals[0].status).toBe(ProposalStatus.Pending);
  });

  it('produces critical alerts and procurement items in useSupplyAnalytics', () => {
    const predictions = predictAllStockouts(BENCHMARK_INVENTORY, BENCHMARK_MEDICINES);
    const { result: redResult } = renderHook(() =>
      useRedistribution(
        BENCHMARK_FACILITIES,
        BENCHMARK_MEDICINES,
        BENCHMARK_INVENTORY,
        predictions,
        TRANSPORT_ROUTES,
      ),
    );
    const { result: analytics } = renderHook(() =>
      useSupplyAnalytics(BENCHMARK_INVENTORY, BENCHMARK_MEDICINES, redResult.current.proposals),
    );

    expect(analytics.current.stockoutPredictions.length).toBe(9);
    expect(analytics.current.alerts.some((a) => a.severity === 'critical')).toBe(true);
    expect(analytics.current.expiryRisks.some((e) => e.atRiskWastageUnits > 0)).toBe(true);
  });
});
