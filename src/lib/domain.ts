export type Storage = 'ambient' | 'cold';
export type Role = 'coordinator' | 'manager' | 'viewer';
export interface Facility {
  id: string;
  tenantId: string;
  name: string;
  code: string;
  lat: number;
  lng: number;
  storageCapacity: number;
  coldStorage: boolean;
  kind: string;
}
export interface Medicine {
  id: string;
  tenantId: string;
  sku: string;
  name: string;
  strength: string;
  form: string;
  unit: string;
  storageClass: Storage;
}
export interface Batch {
  id: string;
  tenantId: string;
  facilityId: string;
  medicineId: string;
  lot: string;
  expiryDate: string;
  onHand: number;
  reserved: number;
  unitCost: number;
  status: 'usable' | 'quarantined';
}
export interface Consumption {
  id: string;
  tenantId: string;
  facilityId: string;
  medicineId: string;
  date: string;
  units: number | null;
  qualityFlag: 'valid' | 'missing' | 'censored';
}
export interface Supplier {
  id: string;
  tenantId: string;
  name: string;
}
export interface SupplierOffer {
  id: string;
  tenantId: string;
  supplierId: string;
  medicineId: string;
  leadDays: number;
  packSize: number;
  minOrder: number;
  unitCost: number;
  availableUnits: number;
}
export interface Route {
  id: string;
  tenantId: string;
  fromFacility: string;
  toFacility: string;
  durationHours: number;
  distanceKm: number;
  cost: number;
  capacity: number;
  storageClass: Storage;
  available: boolean;
}
export interface Receipt {
  id: string;
  tenantId: string;
  facilityId: string;
  medicineId: string;
  quantity: number;
  expectedAt: string;
  expiryDate: string;
  lot: string;
  unitCost: number;
  status: 'confirmed' | 'delayed' | 'received';
  source: 'purchase' | 'transfer';
}
export interface ProposalLine {
  batchId: string;
  quantity: number;
}
export interface Approval {
  actor: string;
  side: 'donor' | 'receiver';
  decision: 'approved';
  at: string;
}
export interface Proposal {
  id: string;
  tenantId: string;
  donor: string;
  receiver: string;
  medicineId: string;
  routeId: string;
  status: 'pending' | 'approved' | 'in_transit' | 'received' | 'rejected' | 'cancelled';
  version: number;
  evidenceHash: string;
  lines: ProposalLine[];
  approvals: Approval[];
  createdAt: string;
  reservationExpiresAt: string;
  dispatchedAt?: string;
  receivedAt?: string;
  transit: {
    batchId: string;
    lot: string;
    expiryDate: string;
    quantity: number;
    unitCost: number;
  }[];
}
export interface AuditEvent {
  id: string;
  tenantId: string;
  actor: string;
  action: string;
  entityId: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}
export interface Notification {
  id: string;
  tenantId: string;
  facilityId: string | null;
  title: string;
  message: string;
  readBy: string[];
  createdAt: string;
}
export interface Network {
  tenantId: string;
  name: string;
  asOf: string;
  revision: number;
  simulated: boolean;
  facilities: Facility[];
  medicines: Medicine[];
  batches: Batch[];
  consumption: Consumption[];
  suppliers: Supplier[];
  offers: SupplierOffer[];
  routes: Route[];
  receipts: Receipt[];
  proposals: Proposal[];
  audit: AuditEvent[];
  notifications: Notification[];
}
export interface Actor {
  uid: string;
  tenantId: string;
  role: Role;
  facilityIds: string[];
  displayName: string;
  email: string;
}
export const ALGORITHM_VERSION = 'mb-fefo-1.0.0';
export const DEFAULTS = {
  horizon: 30,
  reserveDays: 7,
  reviewDays: 14,
  minimumShelfDays: 2,
  budget: 25000000,
};
const dateAddCache = new Map<string, string>();
export const dateAdd = (date: string, days: number) => {
  const key = date.slice(0, 10) + ':' + days;
  let value = dateAddCache.get(key);
  if (!value) {
    value = new Date(new Date(date.slice(0, 10) + 'T00:00:00Z').getTime() + days * 86400000)
      .toISOString()
      .slice(0, 10);
    if (dateAddCache.size > 4096) dateAddCache.clear();
    dateAddCache.set(key, value);
  }
  return value;
};
export const dayDiff = (a: string, b: string) =>
  Math.round((new Date(a.slice(0, 10)).getTime() - new Date(b.slice(0, 10)).getTime()) / 86400000);
export const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
export const pairId = (f: string, m: string) => `${f}:${m}`;
export function assertInvariant(network: Network) {
  for (const b of network.batches)
    if (
      !Number.isInteger(b.onHand) ||
      !Number.isInteger(b.reserved) ||
      b.onHand < 0 ||
      b.reserved < 0 ||
      b.reserved > b.onHand
    )
      throw new Error('Inventory invariant violated');
}
