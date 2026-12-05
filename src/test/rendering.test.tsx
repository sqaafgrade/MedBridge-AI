// ============================================================
// src/test/rendering.test.tsx
// Tier 3: Component rendering, landmarks, .sr-only twins, & RTL
// ============================================================

import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import App from '@/App';
import { ExpiryHeatmap } from '@/components/Expiry/ExpiryHeatmap';
import { NetworkGraphSvg } from '@/components/Redistribution/NetworkGraphSvg';
import { DecisionIntelligence } from '@/components/Intelligence/DecisionIntelligence';
import { analyzeExpiryRisks, generateTransferProposals, predictAllStockouts } from '@/lib/supplyCompute';
import {
  BENCHMARK_FACILITIES,
  BENCHMARK_INVENTORY,
  BENCHMARK_MEDICINES,
  TRANSPORT_ROUTES,
} from '@/lib/constants';
import { LanguageCode } from '@/types';

describe('Component layout & WCAG 2.2 AA rendering', () => {
  it('renders semantic header, nav tablist, main tabpanel, and footer', () => {
    render(<App />);
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('tablist')).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    expect(screen.getByLabelText(/Stockout runway forecast description/i)).toHaveClass('sr-only');
  });

  it('renders .sr-only twin descriptions for ExpiryHeatmap and NetworkGraphSvg', () => {
    const risks = analyzeExpiryRisks(BENCHMARK_INVENTORY, BENCHMARK_MEDICINES);
    const predictions = predictAllStockouts(BENCHMARK_INVENTORY, BENCHMARK_MEDICINES);
    const proposals = generateTransferProposals(
      BENCHMARK_FACILITIES,
      BENCHMARK_MEDICINES,
      BENCHMARK_INVENTORY,
      predictions,
      TRANSPORT_ROUTES,
    );

    render(
      <>
        <ExpiryHeatmap risks={risks} />
        <NetworkGraphSvg facilities={BENCHMARK_FACILITIES} proposals={proposals} />
      </>,
    );
    expect(screen.getByLabelText(/Batch expiry risk heatmap description/i)).toHaveClass('sr-only');
    expect(screen.getByLabelText(/Facility redistribution network description/i)).toHaveClass('sr-only');
  });

  it('applies dir="rtl" and .font-arabic when Arabic language is active', () => {
    render(
      <DecisionIntelligence
        language={LanguageCode.Arabic}
        insight={null}
        isLoading={false}
        error={null}
        onGenerate={() => {}}
      />,
    );
    const section = screen.getByLabelText(/AI Decision Intelligence/i);
    expect(section).toHaveAttribute('dir', 'rtl');
    expect(section).toHaveClass('font-arabic');
  });

  it('renders populated AI insight cards and error banner in DecisionIntelligence', () => {
    render(
      <DecisionIntelligence
        language={LanguageCode.English}
        insight={{
          summary: 'Critical shortage detected',
          whyShortageOccurs: ['High consumption velocity'],
          affectedFacilities: ['FAC-A'],
          recommendedActions: ['Transfer 24 units from FAC-B'],
          generatedBy: 'heuristic',
          cached: true,
          latencyMs: 2,
        }}
        isLoading={false}
        error="Gateway timeout"
        onGenerate={() => {}}
      />,
    );
    expect(screen.getByText(/Critical shortage detected/i)).toBeInTheDocument();
    expect(screen.getByText(/SHA-256 Cache Hit/i)).toBeInTheDocument();
    expect(screen.getByText(/Gateway timeout/i)).toBeInTheDocument();
  });
});
