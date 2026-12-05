// ============================================================
// src/components/Dashboard/InventoryEditor.tsx
// Accessible simulation controls to adjust facility stock & demand
// ============================================================

import { memo, useState } from 'react';
import type { Facility, InventoryRecord, Medicine } from '@/types';

interface InventoryEditorProps {
  facilities: Facility[];
  medicines: Medicine[];
  inventory: InventoryRecord[];
  onUpdate: (facilityId: string, medicineId: string, stock: number, dailyRate: number) => void;
}

export const InventoryEditor = memo(function InventoryEditor({
  facilities,
  medicines,
  inventory,
  onUpdate,
}: InventoryEditorProps) {
  const [facilityId, setFacilityId] = useState(facilities[0]?.id ?? 'FAC-A');
  const [medicineId, setMedicineId] = useState(medicines[0]?.id ?? 'MED-X');

  const current = inventory.find((r) => r.facilityId === facilityId && r.medicineId === medicineId);
  const currentStock = current?.currentStock ?? 0;
  const currentRate = current?.dailyConsumptionHistory[current.dailyConsumptionHistory.length - 1] ?? 1;

  return (
    <fieldset className="border border-slate-700/60 rounded-2xl p-5 bg-slate-900/60 flex flex-col gap-4">
      <legend className="text-sm font-bold text-emerald-400 px-2">
        Interactive Supply Simulation Controls
      </legend>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor="sim-facility" className="text-xs text-slate-400 font-medium">Facility</label>
          <select
            id="sim-facility"
            value={facilityId}
            onChange={(e) => setFacilityId(e.target.value)}
            className="bg-slate-800 border border-slate-600/60 rounded-lg px-3 py-1.5 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            {facilities.map((f) => (
              <option key={f.id} value={f.id}>{f.name}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="sim-medicine" className="text-xs text-slate-400 font-medium">Medicine</label>
          <select
            id="sim-medicine"
            value={medicineId}
            onChange={(e) => setMedicineId(e.target.value)}
            className="bg-slate-800 border border-slate-600/60 rounded-lg px-3 py-1.5 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            {medicines.map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="sim-stock" className="text-xs text-slate-400 font-medium">Current Stock (units)</label>
          <input
            id="sim-stock"
            type="number"
            min={0}
            max={5000}
            step={1}
            value={currentStock}
            onChange={(e) => onUpdate(facilityId, medicineId, Math.max(0, Number(e.target.value) || 0), currentRate)}
            className="bg-slate-800 border border-slate-600/60 rounded-lg px-3 py-1.5 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="sim-rate" className="text-xs text-slate-400 font-medium">Daily Demand (units/day)</label>
          <input
            id="sim-rate"
            type="number"
            min={0.5}
            max={500}
            step={0.25}
            value={currentRate}
            onChange={(e) => onUpdate(facilityId, medicineId, currentStock, Math.max(0.5, Number(e.target.value) || 0.5))}
            className="bg-slate-800 border border-slate-600/60 rounded-lg px-3 py-1.5 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
      </div>
    </fieldset>
  );
});
