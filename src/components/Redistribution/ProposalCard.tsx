// ============================================================
// src/components/Redistribution/ProposalCard.tsx
// Transfer proposal card with authorization and dispatch actions
// ============================================================

import { memo } from 'react';
import { ProposalStatus, type TransferProposal } from '@/types';

interface ProposalCardProps {
  proposal: TransferProposal;
  approveLabel: string;
  declineLabel: string;
  onStatusChange: (proposalId: string, status: ProposalStatus) => void;
}

export const ProposalCard = memo(function ProposalCard({
  proposal,
  approveLabel,
  declineLabel,
  onStatusChange,
}: ProposalCardProps) {
  const isPending = proposal.status === ProposalStatus.Pending;
  const isApproved = proposal.status === ProposalStatus.Approved;

  return (
    <article
      aria-label={`Transfer proposal ${proposal.proposalId}`}
      className="bg-slate-900/70 rounded-2xl border border-slate-700/60 p-4 flex flex-col gap-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-bold text-white">
          {proposal.sourceFacilityId} → {proposal.targetFacilityId} · {proposal.medicineId} ({proposal.transferUnits} units)
        </h4>
        <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-sky-900/50 text-sky-300 border border-sky-500/40">
          Score {proposal.feasibilityScore}/100 · {proposal.status}
        </span>
      </div>

      <p className="text-xs text-slate-300">{proposal.rationale}</p>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs text-slate-400">
        <span>Target Runway: <strong className="text-emerald-400">{proposal.targetDaysRemainingBefore}d → {proposal.targetDaysRemainingAfter}d</strong></span>
        <span>Batch Expiry: <strong className="text-amber-300">{proposal.batchId} ({proposal.batchDaysUntilExpiry}d)</strong></span>
        <span>Transit: <strong className="text-slate-200">{proposal.distanceKm} km / {proposal.transitHours}h</strong></span>
        <span>Wastage Saved: <strong className="text-emerald-300">{proposal.wastagePreventedUnits} units</strong></span>
      </div>

      <div className="flex flex-wrap gap-2 pt-1">
        {isPending && (
          <>
            <button
              type="button"
              onClick={() => onStatusChange(proposal.proposalId, ProposalStatus.Approved)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              {approveLabel}
            </button>
            <button
              type="button"
              onClick={() => onStatusChange(proposal.proposalId, ProposalStatus.Declined)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-700 text-slate-200 hover:bg-slate-600 focus:outline-none focus:ring-2 focus:ring-slate-400"
            >
              {declineLabel}
            </button>
          </>
        )}
        {isApproved && (
          <button
            type="button"
            onClick={() => onStatusChange(proposal.proposalId, ProposalStatus.Dispatched)}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-sky-600 text-white hover:bg-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500"
          >
            Confirm Dispatch &amp; Update Inventory
          </button>
        )}
      </div>
    </article>
  );
});
