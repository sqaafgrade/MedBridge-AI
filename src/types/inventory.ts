// ============================================================
// src/types/inventory.ts
// Core domain types for facilities, medicines, batches, and transport
// ============================================================

export enum RiskLevel {
  Healthy = 'Healthy',
  Watch = 'Watch',
  Warning = 'Warning',
  Critical = 'Critical',
}

export enum ColdChainTier {
  Ambient = 'Ambient',
  Refrigerated = 'Refrigerated',
}

export interface Facility {
  id: string;
  name: string;
  shortCode: string;
  region: string;
  x: number;
  y: number;
  hasColdChain: boolean;
}

export interface Medicine {
  id: string;
  name: string;
  genericLabel: string;
  category: string;
  unitLabel: string;
  coldChain: ColdChainTier;
  leadTimeDays: number;
  unitCostUsd: number;
  criticalityWeight: number;
}

export interface MedicineBatch {
  batchId: string;
  quantity: number;
  daysUntilExpiry: number;
}

export interface InventoryRecord {
  facilityId: string;
  medicineId: string;
  currentStock: number;
  dailyConsumptionHistory: number[];
  batches: MedicineBatch[];
}

export interface TransportRoute {
  fromFacilityId: string;
  toFacilityId: string;
  distanceKm: number;
  transitHours: number;
  maxCapacityUnits: number;
  supportsColdChain: boolean;
  transferCostUsd: number;
}
