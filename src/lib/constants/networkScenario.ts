// ============================================================
// src/lib/constants/networkScenario.ts
// Extended 4-facility regional healthcare network dataset
// ============================================================

import { ColdChainTier, type Facility, type InventoryRecord, type Medicine } from '@/types';

export const REGIONAL_FACILITIES: Facility[] = [
  { id: 'FAC-A', name: 'Metro General Hospital', shortCode: 'METRO', region: 'Central', x: 95, y: 125, hasColdChain: true },
  { id: 'FAC-B', name: 'Northside Trauma Hub', shortCode: 'NORTH', region: 'North', x: 240, y: 50, hasColdChain: true },
  { id: 'FAC-C', name: 'Eastview Community Care', shortCode: 'EAST', region: 'East', x: 390, y: 120, hasColdChain: true },
  { id: 'FAC-D', name: 'Harbor Rural Pharmacy', shortCode: 'HARBOR', region: 'South', x: 245, y: 195, hasColdChain: false },
];

export const REGIONAL_MEDICINES: Medicine[] = [
  {
    id: 'MED-CEF',
    name: 'Ceftriaxone 1g',
    genericLabel: 'Broad-Spectrum Antibiotic',
    category: 'Infectious Disease',
    unitLabel: 'vials',
    coldChain: ColdChainTier.Ambient,
    leadTimeDays: 5,
    unitCostUsd: 18,
    criticalityWeight: 1.5,
  },
  {
    id: 'MED-INS',
    name: 'Insulin Glargine',
    genericLabel: 'Long-Acting Insulin',
    category: 'Endocrinology',
    unitLabel: 'pens',
    coldChain: ColdChainTier.Refrigerated,
    leadTimeDays: 7,
    unitCostUsd: 44,
    criticalityWeight: 1.7,
  },
  {
    id: 'MED-EPI',
    name: 'Epinephrine 1mg/mL',
    genericLabel: 'Anaphylaxis & Cardiac',
    category: 'Emergency',
    unitLabel: 'ampoules',
    coldChain: ColdChainTier.Ambient,
    leadTimeDays: 4,
    unitCostUsd: 26,
    criticalityWeight: 1.9,
  },
];

export const REGIONAL_INVENTORY: InventoryRecord[] = [
  {
    facilityId: 'FAC-A',
    medicineId: 'MED-CEF',
    currentStock: 12,
    dailyConsumptionHistory: [3.5, 4.0, 4.0, 4.2, 4.0, 4.1, 4.0],
    batches: [{ batchId: 'M-CEF-1', quantity: 12, daysUntilExpiry: 50 }],
  },
  {
    facilityId: 'FAC-B',
    medicineId: 'MED-CEF',
    currentStock: 140,
    dailyConsumptionHistory: [3.0, 3.0, 3.0, 3.0, 3.0, 3.0, 3.0],
    batches: [
      { batchId: 'N-CEF-1', quantity: 80, daysUntilExpiry: 16 },
      { batchId: 'N-CEF-2', quantity: 60, daysUntilExpiry: 100 },
    ],
  },
  {
    facilityId: 'FAC-C',
    medicineId: 'MED-CEF',
    currentStock: 45,
    dailyConsumptionHistory: [2.5, 2.5, 2.5, 2.5, 2.5, 2.5, 2.5],
    batches: [{ batchId: 'E-CEF-1', quantity: 45, daysUntilExpiry: 75 }],
  },
  {
    facilityId: 'FAC-D',
    medicineId: 'MED-CEF',
    currentStock: 8,
    dailyConsumptionHistory: [2.0, 2.0, 2.2, 2.0, 2.0, 2.0, 2.0],
    batches: [{ batchId: 'H-CEF-1', quantity: 8, daysUntilExpiry: 45 }],
  },
  {
    facilityId: 'FAC-A',
    medicineId: 'MED-INS',
    currentStock: 95,
    dailyConsumptionHistory: [2.0, 2.0, 2.0, 2.0, 2.0, 2.0, 2.0],
    batches: [
      { batchId: 'M-INS-1', quantity: 55, daysUntilExpiry: 19 },
      { batchId: 'M-INS-2', quantity: 40, daysUntilExpiry: 90 },
    ],
  },
  {
    facilityId: 'FAC-B',
    medicineId: 'MED-INS',
    currentStock: 9,
    dailyConsumptionHistory: [3.0, 3.0, 3.0, 3.0, 3.0, 3.0, 3.0],
    batches: [{ batchId: 'N-INS-1', quantity: 9, daysUntilExpiry: 35 }],
  },
  {
    facilityId: 'FAC-C',
    medicineId: 'MED-INS',
    currentStock: 60,
    dailyConsumptionHistory: [2.0, 2.0, 2.0, 2.0, 2.0, 2.0, 2.0],
    batches: [{ batchId: 'E-INS-1', quantity: 60, daysUntilExpiry: 85 }],
  },
  {
    facilityId: 'FAC-D',
    medicineId: 'MED-INS',
    currentStock: 10,
    dailyConsumptionHistory: [1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5],
    batches: [{ batchId: 'H-INS-1', quantity: 10, daysUntilExpiry: 25 }],
  },
  {
    facilityId: 'FAC-A',
    medicineId: 'MED-EPI',
    currentStock: 24,
    dailyConsumptionHistory: [2.0, 2.0, 2.0, 2.0, 2.0, 2.0, 2.0],
    batches: [{ batchId: 'M-EPI-1', quantity: 24, daysUntilExpiry: 60 }],
  },
  {
    facilityId: 'FAC-B',
    medicineId: 'MED-EPI',
    currentStock: 18,
    dailyConsumptionHistory: [2.5, 2.5, 2.5, 2.5, 2.5, 2.5, 2.5],
    batches: [{ batchId: 'N-EPI-1', quantity: 18, daysUntilExpiry: 50 }],
  },
  {
    facilityId: 'FAC-C',
    medicineId: 'MED-EPI',
    currentStock: 110,
    dailyConsumptionHistory: [2.0, 2.0, 2.0, 2.0, 2.0, 2.0, 2.0],
    batches: [
      { batchId: 'E-EPI-1', quantity: 65, daysUntilExpiry: 21 },
      { batchId: 'E-EPI-2', quantity: 45, daysUntilExpiry: 130 },
    ],
  },
  {
    facilityId: 'FAC-D',
    medicineId: 'MED-EPI',
    currentStock: 6,
    dailyConsumptionHistory: [2.0, 2.0, 2.0, 2.0, 2.0, 2.0, 2.0],
    batches: [{ batchId: 'H-EPI-1', quantity: 6, daysUntilExpiry: 40 }],
  },
];
