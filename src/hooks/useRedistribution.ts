// ============================================================
// src/hooks/useRedistribution.ts
// Hook managing transfer proposal generation, approval, and dispatch
// ============================================================

import { useCallback, useMemo, useState } from 'react';
import { generateTransferProposals } from '@/lib/supplyCompute';
import {
  ProposalStatus,
  type Facility,
  type InventoryRecord,
  type Medicine,
  type StockoutPrediction,
  type TransferProposal,
  type TransportRoute,
} from '@/types';

export function useRedistribution(
  facilities: Facility[],
  medicines: Medicine[],
  inventory: InventoryRecord[],
  predictions: StockoutPrediction[],
  routes: TransportRoute[],
): {
  proposals: TransferProposal[];
  updateProposalStatus: (proposalId: string, status: ProposalStatus) => void;
  resetStatuses: () => void;
} {
  const [statusOverrides, setStatusOverrides] = useState<Record<string, ProposalStatus>>({});

  const baseProposals = useMemo(
    () => generateTransferProposals(facilities, medicines, inventory, predictions, routes),
    [facilities, medicines, inventory, predictions, routes],
  );

  const proposals = useMemo(
    () =>
      baseProposals.map((p) => ({
        ...p,
        status: statusOverrides[p.proposalId] ?? p.status,
      })),
    [baseProposals, statusOverrides],
  );

  const updateProposalStatus = useCallback((proposalId: string, status: ProposalStatus) => {
    setStatusOverrides((prev) => ({ ...prev, [proposalId]: status }));
  }, []);

  const resetStatuses = useCallback(() => {
    setStatusOverrides({});
  }, []);

  return { proposals, updateProposalStatus, resetStatuses };
}
