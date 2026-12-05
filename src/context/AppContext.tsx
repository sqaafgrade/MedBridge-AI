// ============================================================
// src/context/AppContext.tsx
// Global state provider orchestrating scenarios, inventory, and proposals
// ============================================================

import { useCallback, useMemo, useState, type ReactNode } from 'react';
import {
  BENCHMARK_FACILITIES,
  BENCHMARK_INVENTORY,
  BENCHMARK_MEDICINES,
  REGIONAL_FACILITIES,
  REGIONAL_INVENTORY,
  REGIONAL_MEDICINES,
  TRANSPORT_ROUTES,
} from '@/lib/constants';
import { generateTransferProposals, predictAllStockouts } from '@/lib/supplyCompute';
import { clearSavedInventory, loadSavedInventory, saveInventoryState } from '@/services/storageService';
import { useRedistribution } from '@/hooks/useRedistribution';
import { useSupplyAnalytics } from '@/hooks/useSupplyAnalytics';
import { LanguageCode, ProposalStatus, ScenarioId, TabId, type InventoryRecord } from '@/types';
import { AppContext } from './contextRef';

function getScenarioBaseline(scenario: ScenarioId) {
  if (scenario === ScenarioId.RegionalNetwork) {
    return { facilities: REGIONAL_FACILITIES, medicines: REGIONAL_MEDICINES, inventory: REGIONAL_INVENTORY };
  }
  return { facilities: BENCHMARK_FACILITIES, medicines: BENCHMARK_MEDICINES, inventory: BENCHMARK_INVENTORY };
}

function applyApprovedTransfer(
  records: InventoryRecord[],
  sourceId: string,
  targetId: string,
  medicineId: string,
  units: number,
): InventoryRecord[] {
  return records.map((rec) => {
    if (rec.medicineId !== medicineId) return rec;
    if (rec.facilityId === sourceId) {
      return { ...rec, currentStock: Math.max(0, rec.currentStock - units) };
    }
    if (rec.facilityId === targetId) {
      return {
        ...rec,
        currentStock: rec.currentStock + units,
        batches: [...rec.batches, { batchId: `XFER-${sourceId}`, quantity: units, daysUntilExpiry: 18 }],
      };
    }
    return rec;
  });
}

export function AppContextProvider({ children }: { children: ReactNode }) {
  const [activeTab, setActiveTab] = useState<TabId>(TabId.Overview);
  const [language, setLanguage] = useState<LanguageCode>(LanguageCode.English);
  const [scenario, setScenarioState] = useState<ScenarioId>(ScenarioId.Benchmark);
  const [inventory, setInventory] = useState<InventoryRecord[]>(() =>
    loadSavedInventory(ScenarioId.Benchmark, BENCHMARK_INVENTORY),
  );

  const baseline = useMemo(() => getScenarioBaseline(scenario), [scenario]);
  const rawPredictions = useMemo(
    () => predictAllStockouts(inventory, baseline.medicines),
    [inventory, baseline.medicines],
  );
  const { proposals, updateProposalStatus, resetStatuses } = useRedistribution(
    baseline.facilities,
    baseline.medicines,
    inventory,
    rawPredictions,
    TRANSPORT_ROUTES,
  );
  const analytics = useSupplyAnalytics(inventory, baseline.medicines, proposals);

  const setScenario = useCallback(
    (next: ScenarioId) => {
      const nextBase = getScenarioBaseline(next);
      setScenarioState(next);
      setInventory(loadSavedInventory(next, nextBase.inventory));
      resetStatuses();
    },
    [resetStatuses],
  );

  const updateInventoryRecord = useCallback(
    (facilityId: string, medicineId: string, stock: number, dailyRate: number) => {
      setInventory((prev) => {
        const next = prev.map((rec) => {
          if (rec.facilityId !== facilityId || rec.medicineId !== medicineId) return rec;
          const nextHistory = Array.from({ length: 7 }, () => dailyRate);
          const nextBatches = rec.batches.map((b, idx) => (idx === 0 ? { ...b, quantity: stock } : b));
          return { ...rec, currentStock: stock, dailyConsumptionHistory: nextHistory, batches: nextBatches };
        });
        saveInventoryState(scenario, next);
        return next;
      });
    },
    [scenario],
  );

  const handleProposalStatus = useCallback(
    (proposalId: string, status: ProposalStatus) => {
      updateProposalStatus(proposalId, status);
      if (status === ProposalStatus.Dispatched) {
        const computed = generateTransferProposals(
          baseline.facilities,
          baseline.medicines,
          inventory,
          rawPredictions,
          TRANSPORT_ROUTES,
        );
        const match = computed.find((p) => p.proposalId === proposalId);
        if (match) {
          setInventory((prev) => {
            const next = applyApprovedTransfer(prev, match.sourceFacilityId, match.targetFacilityId, match.medicineId, match.transferUnits);
            saveInventoryState(scenario, next);
            return next;
          });
        }
      }
    },
    [updateProposalStatus, baseline, inventory, rawPredictions, scenario],
  );

  const resetScenario = useCallback(() => {
    clearSavedInventory(scenario);
    setInventory(getScenarioBaseline(scenario).inventory);
    resetStatuses();
  }, [scenario, resetStatuses]);

  const value = useMemo(
    () => ({
      activeTab, setActiveTab, language, setLanguage, scenario, setScenario,
      facilities: baseline.facilities, medicines: baseline.medicines, inventory,
      routes: TRANSPORT_ROUTES, ...analytics, proposals,
      updateInventoryRecord, updateProposalStatus: handleProposalStatus, resetScenario,
    }),
    [activeTab, language, scenario, setScenario, baseline, inventory, analytics, proposals, updateInventoryRecord, handleProposalStatus, resetScenario],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
