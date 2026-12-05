// ============================================================
// src/test/dom.test.tsx
// Tier 4: User interactions, form updates, and tab transitions
// ============================================================

import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import App from '@/App';
import { InventoryEditor } from '@/components/Dashboard/InventoryEditor';
import { BENCHMARK_FACILITIES, BENCHMARK_INVENTORY, BENCHMARK_MEDICINES } from '@/lib/constants';

describe('User interactions & DOM event flows', () => {
  it('triggers onUpdate callback when stock input changes in InventoryEditor', () => {
    const handleUpdate = vi.fn();
    render(
      <InventoryEditor
        facilities={BENCHMARK_FACILITIES}
        medicines={BENCHMARK_MEDICINES}
        inventory={BENCHMARK_INVENTORY}
        onUpdate={handleUpdate}
      />,
    );

    const stockInput = screen.getByLabelText(/Current Stock \(units\)/i);
    fireEvent.change(stockInput, { target: { value: '25' } });
    expect(handleUpdate).toHaveBeenCalledWith('FAC-A', 'MED-X', 25, 1.25);
  });

  it('navigates tabs and authorizes a transfer proposal in RedistributionHub', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('tab', { name: /Smart Redistribution/i }));
    expect(screen.getByText(/Smart Resource Redistribution & Transfer Proposals/i)).toBeInTheDocument();

    const approveButtons = screen.getAllByRole('button', { name: /Authorize Transfer/i });
    expect(approveButtons.length).toBeGreaterThan(0);
    fireEvent.click(approveButtons[0]);

    const dispatchButtons = screen.getAllByRole('button', { name: /Confirm Dispatch & Update Inventory/i });
    expect(dispatchButtons.length).toBeGreaterThan(0);
    fireEvent.click(dispatchButtons[0]);

    fireEvent.click(screen.getByRole('tab', { name: /Expiry Intelligence/i }));
    expect(screen.getByText(/Batch-Level FEFO Action Ledger/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /Procurement Plan/i }));
    expect(screen.getByText(/Intelligent Procurement Planning/i)).toBeInTheDocument();
  });

  it('switches scenario dataset and resets data cleanly', () => {
    render(<App />);
    const scenarioSelect = screen.getByLabelText(/Dataset Scenario/i);
    fireEvent.change(scenarioSelect, { target: { value: 'regional' } });
    expect(screen.getAllByText(/Metro General Hospital/i).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: /Reset Data/i }));
    expect(screen.getAllByText(/Metro General Hospital/i).length).toBeGreaterThan(0);
  });

  it('switches to Arabic RTL layout when Arabic is selected from header', () => {
    render(<App />);
    const langSelect = screen.getByLabelText(/Interface Language/i);
    fireEvent.change(langSelect, { target: { value: 'ar' } });
    expect(document.querySelector('[dir="rtl"]')).toBeInTheDocument();
  });
});
