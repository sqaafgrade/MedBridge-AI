// ============================================================
// src/components/Redistribution/RedistributionHub.tsx
// Smart redistribution topology map and authorized transfer proposals
// ============================================================

import { memo } from 'react';
import { UI_TRANSLATIONS } from '@/lib/constants';
import { LanguageCode, ProposalStatus, type Facility, type TransferProposal } from '@/types';
import { NetworkGraphSvg } from './NetworkGraphSvg';
import { ProposalCard } from './ProposalCard';

interface RedistributionHubProps {
  facilities: Facility[];
  proposals: TransferProposal[];
  language: LanguageCode;
  onUpdateStatus: (proposalId: string, status: ProposalStatus) => void;
}

export const RedistributionHub = memo(function RedistributionHub({
  facilities,
  proposals,
  language,
  onUpdateStatus,
}: RedistributionHubProps) {
  const copy = UI_TRANSLATIONS[language];

  return (
    <section aria-label="Smart Resource Redistribution" className="flex flex-col gap-5 fade-in">
      <div className="glass-card p-5">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <span aria-hidden="true">🚚</span> Smart Resource Redistribution &amp; Transfer Proposals
        </h2>
        <p className="text-xs text-slate-400 mt-1">
          Matches surplus &amp; expiring inventory to acute deficits while checking cold-chain compatibility, transit hours, and route capacity.
        </p>
      </div>

      <NetworkGraphSvg facilities={facilities} proposals={proposals} />

      <div className="flex flex-col gap-3">
        {proposals.length === 0 ? (
          <div className="text-center py-8 text-slate-400 bg-slate-900/40 rounded-2xl border border-slate-800">
            <p>All monitored facilities currently maintain sufficient safety buffer stock.</p>
          </div>
        ) : (
          proposals.map((prop) => (
            <ProposalCard
              key={prop.proposalId}
              proposal={prop}
              approveLabel={copy.approveTransfer}
              declineLabel={copy.declineTransfer}
              onStatusChange={onUpdateStatus}
            />
          ))
        )}
      </div>
    </section>
  );
});
