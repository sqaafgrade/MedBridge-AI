// ============================================================
// src/lib/constants/benchmarkScenario.ts
// Exact problem-statement scenario: Facilities A, B, C & Medicines X, Y, Z
// ============================================================

import { ColdChainTier, type Facility, type InventoryRecord, type Medicine } from '@/types';

export const BENCHMARK_FACILITIES: Facility[] = [
  { id: 'FAC-A', name: 'Facility A (Metro General)', shortCode: 'FAC-A', region: 'Central District', x: 110, y: 130, hasColdChain: true },
  { id: 'FAC-B', name: 'Facility B (Northside Medical)', shortCode: 'FAC-B', region: 'North Corridor', x: 250, y: 55, hasColdChain: true },
  { id: 'FAC-C', name: 'Facility C (Eastview Clinic)', shortCode: 'FAC-C', region: 'East Sector', x: 380, y: 155, hasColdChain: true },
];

export const BENCHMARK_MEDICINES: Medicine[] = [
  {
    id: 'MED-X',
    name: 'Medicine X',
    genericLabel: 'Essential Antibiotic (IV)',
    category: 'Critical Care',
    unitLabel: 'units',
    coldChain: ColdChainTier.Refrigerated,
    leadTimeDays: 6,
    unitCostUsd: 28,
    criticalityWeight: 1.5,
  },
  {
    id: 'MED-Y',
    name: 'Medicine Y',
    genericLabel: 'Glycemic Regulator',
    category: 'Endocrinology',
    unitLabel: 'units',
    coldChain: ColdChainTier.Refrigerated,
    leadTimeDays: 5,
    unitCostUsd: 35,
    criticalityWeight: 1.3,
  },
  {
    id: 'MED-Z',
    name: 'Medicine Z',
    genericLabel: 'Emergency Vasopressor',
    category: 'Emergency Trauma',
    unitLabel: 'units',
    coldChain: ColdChainTier.Ambient,
    leadTimeDays: 7,
    unitCostUsd: 42,
    criticalityWeight: 1.6,
  },
];

export const BENCHMARK_INVENTORY: InventoryRecord[] = [
  {
    facilityId: 'FAC-A',
    medicineId: 'MED-X',
    currentStock: 5,
    dailyConsumptionHistory: [1.2, 1.3, 1.2, 1.3, 1.25, 1.25, 1.25],
    batches: [{ batchId: 'A-X01', quantity: 5, daysUntilExpiry: 45 }],
  },
  {
    facilityId: 'FAC-B',
    medicineId: 'MED-X',
    currentStock: 100,
    dailyConsumptionHistory: [2.0, 2.0, 2.0, 2.0, 2.0, 2.0, 2.0],
    batches: [
      { batchId: 'B-X01', quantity: 60, daysUntilExpiry: 18 },
      { batchId: 'B-X02', quantity: 40, daysUntilExpiry: 95 },
    ],
  },
  {
    facilityId: 'FAC-C',
    medicineId: 'MED-X',
    currentStock: 20,
    dailyConsumptionHistory: [1.4, 1.5, 1.6, 1.5, 1.5, 1.5, 1.5],
    batches: [{ batchId: 'C-X01', quantity: 20, daysUntilExpiry: 60 }],
  },
  {
    facilityId: 'FAC-A',
    medicineId: 'MED-Y',
    currentStock: 80,
    dailyConsumptionHistory: [1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5],
    batches: [
      { batchId: 'A-Y01', quantity: 50, daysUntilExpiry: 20 },
      { batchId: 'A-Y02', quantity: 30, daysUntilExpiry: 110 },
    ],
  },
  {
    facilityId: 'FAC-B',
    medicineId: 'MED-Y',
    currentStock: 10,
    dailyConsumptionHistory: [2.5, 2.5, 2.5, 2.5, 2.5, 2.5, 2.5],
    batches: [{ batchId: 'B-Y01', quantity: 10, daysUntilExpiry: 40 }],
  },
  {
    facilityId: 'FAC-C',
    medicineId: 'MED-Y',
    currentStock: 15,
    dailyConsumptionHistory: [2.4, 2.5, 2.6, 2.5, 2.5, 2.5, 2.5],
    batches: [{ batchId: 'C-Y01', quantity: 15, daysUntilExpiry: 55 }],
  },
  {
    facilityId: 'FAC-A',
    medicineId: 'MED-Z',
    currentStock: 20,
    dailyConsumptionHistory: [2.0, 2.0, 2.0, 2.0, 2.0, 2.0, 2.0],
    batches: [{ batchId: 'A-Z01', quantity: 20, daysUntilExpiry: 70 }],
  },
  {
    facilityId: 'FAC-B',
    medicineId: 'MED-Z',
    currentStock: 15,
    dailyConsumptionHistory: [3.0, 3.0, 3.0, 3.0, 3.0, 3.0, 3.0],
    batches: [{ batchId: 'B-Z01', quantity: 15, daysUntilExpiry: 65 }],
  },
  {
    facilityId: 'FAC-C',
    medicineId: 'MED-Z',
    currentStock: 120,
    dailyConsumptionHistory: [2.0, 2.0, 2.0, 2.0, 2.0, 2.0, 2.0],
    batches: [
      { batchId: 'C-Z01', quantity: 70, daysUntilExpiry: 22 },
      { batchId: 'C-Z02', quantity: 50, daysUntilExpiry: 120 },
    ],
  },
];
