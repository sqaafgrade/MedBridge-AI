import {
  pgTable,
  text,
  integer,
  boolean,
  doublePrecision,
  jsonb,
  timestamp,
  primaryKey,
  foreignKey,
  uniqueIndex,
  index,
  check,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import type { Storage } from '@/lib/domain';
export const tenants = pgTable('tenant', {
  id: text().primaryKey(),
  name: text().notNull(),
  asOf: text('as_of').notNull(),
  revision: integer().notNull().default(1),
  simulated: boolean().notNull().default(true),
  publicDemo: boolean('public_demo').notNull().default(false),
});
export const users = pgTable('app_user', {
  uid: text().primaryKey(),
  email: text().notNull(),
  displayName: text('display_name').notNull(),
});
export const memberships = pgTable(
  'membership',
  {
    tenantId: text('tenant_id')
      .notNull()
      .references(() => tenants.id),
    userId: text('user_id')
      .notNull()
      .references(() => users.uid),
    role: text().$type<'coordinator' | 'manager' | 'viewer'>().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.tenantId, t.userId] }),
    check('membership_role', sql`${t.role} in ('coordinator','manager','viewer')`),
  ],
);
const tenantId = () =>
  text('tenant_id')
    .notNull()
    .references(() => tenants.id);
export const facilities = pgTable(
  'facility',
  {
    id: text().notNull(),
    tenantId: tenantId(),
    name: text().notNull(),
    code: text().notNull(),
    lat: doublePrecision().notNull(),
    lng: doublePrecision().notNull(),
    storageCapacity: integer('storage_capacity').notNull(),
    coldStorage: boolean('cold_storage').notNull(),
    kind: text().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.tenantId, t.id] }),
    check('facility_capacity', sql`${t.storageCapacity}>=0`),
  ],
);
export const facilityAccess = pgTable(
  'facility_access',
  {
    tenantId: tenantId(),
    userId: text('user_id')
      .notNull()
      .references(() => users.uid),
    facilityId: text('facility_id').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.tenantId, t.userId, t.facilityId] }),
    foreignKey({
      columns: [t.tenantId, t.facilityId],
      foreignColumns: [facilities.tenantId, facilities.id],
    }),
    foreignKey({
      columns: [t.tenantId, t.userId],
      foreignColumns: [memberships.tenantId, memberships.userId],
    }),
  ],
);
export const medicines = pgTable(
  'medicine',
  {
    id: text().notNull(),
    tenantId: tenantId(),
    sku: text().notNull(),
    name: text().notNull(),
    strength: text().notNull(),
    form: text().notNull(),
    unit: text().notNull(),
    storageClass: text('storage_class').$type<Storage>().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.tenantId, t.id] }),
    uniqueIndex('medicine_sku').on(t.tenantId, t.sku),
    check('medicine_storage', sql`${t.storageClass} in ('ambient','cold')`),
  ],
);
export const batches = pgTable(
  'batch',
  {
    id: text().notNull(),
    tenantId: tenantId(),
    facilityId: text('facility_id').notNull(),
    medicineId: text('medicine_id').notNull(),
    lot: text().notNull(),
    expiryDate: text('expiry_date').notNull(),
    onHand: integer('on_hand').notNull(),
    reserved: integer().notNull().default(0),
    unitCost: integer('unit_cost').notNull(),
    status: text().$type<'usable' | 'quarantined'>().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.tenantId, t.id] }),
    foreignKey({
      columns: [t.tenantId, t.facilityId],
      foreignColumns: [facilities.tenantId, facilities.id],
    }),
    foreignKey({
      columns: [t.tenantId, t.medicineId],
      foreignColumns: [medicines.tenantId, medicines.id],
    }),
    check(
      'batch_nonnegative',
      sql`${t.onHand}>=0 and ${t.reserved}>=0 and ${t.reserved}<=${t.onHand} and ${t.unitCost}>=0`,
    ),
    check('batch_status', sql`${t.status} in ('usable','quarantined')`),
    index('batch_scope_expiry').on(t.tenantId, t.facilityId, t.medicineId, t.expiryDate),
  ],
);
export const consumption = pgTable(
  'consumption',
  {
    id: text().notNull(),
    tenantId: tenantId(),
    facilityId: text('facility_id').notNull(),
    medicineId: text('medicine_id').notNull(),
    date: text().notNull(),
    units: doublePrecision(),
    qualityFlag: text('quality_flag').$type<'valid' | 'missing' | 'censored'>().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.tenantId, t.id] }),
    foreignKey({
      columns: [t.tenantId, t.facilityId],
      foreignColumns: [facilities.tenantId, facilities.id],
    }),
    foreignKey({
      columns: [t.tenantId, t.medicineId],
      foreignColumns: [medicines.tenantId, medicines.id],
    }),
    uniqueIndex('consumption_daily').on(t.tenantId, t.facilityId, t.medicineId, t.date),
    check('consumption_positive', sql`${t.units} is null or ${t.units}>=0`),
  ],
);
export const suppliers = pgTable(
  'supplier',
  { id: text().notNull(), tenantId: tenantId(), name: text().notNull() },
  (t) => [primaryKey({ columns: [t.tenantId, t.id] })],
);
export const offers = pgTable(
  'supplier_offer',
  {
    id: text().notNull(),
    tenantId: tenantId(),
    supplierId: text('supplier_id').notNull(),
    medicineId: text('medicine_id').notNull(),
    leadDays: integer('lead_days').notNull(),
    packSize: integer('pack_size').notNull(),
    minOrder: integer('min_order').notNull(),
    unitCost: integer('unit_cost').notNull(),
    availableUnits: integer('available_units').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.tenantId, t.id] }),
    foreignKey({
      columns: [t.tenantId, t.supplierId],
      foreignColumns: [suppliers.tenantId, suppliers.id],
    }),
    foreignKey({
      columns: [t.tenantId, t.medicineId],
      foreignColumns: [medicines.tenantId, medicines.id],
    }),
    check(
      'offer_positive',
      sql`${t.leadDays}>=0 and ${t.packSize}>0 and ${t.minOrder}>0 and ${t.unitCost}>0 and ${t.availableUnits}>=0`,
    ),
  ],
);
export const routes = pgTable(
  'route',
  {
    id: text().notNull(),
    tenantId: tenantId(),
    fromFacility: text('from_facility').notNull(),
    toFacility: text('to_facility').notNull(),
    durationHours: doublePrecision('duration_hours').notNull(),
    distanceKm: doublePrecision('distance_km').notNull(),
    cost: integer().notNull(),
    capacity: integer().notNull(),
    storageClass: text('storage_class').$type<Storage>().notNull(),
    available: boolean().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.tenantId, t.id] }),
    foreignKey({
      columns: [t.tenantId, t.fromFacility],
      foreignColumns: [facilities.tenantId, facilities.id],
    }),
    foreignKey({
      columns: [t.tenantId, t.toFacility],
      foreignColumns: [facilities.tenantId, facilities.id],
    }),
    check(
      'route_positive',
      sql`${t.durationHours}>=0 and ${t.distanceKm}>=0 and ${t.cost}>=0 and ${t.capacity}>=0`,
    ),
  ],
);
export const receipts = pgTable(
  'receipt',
  {
    id: text().notNull(),
    tenantId: tenantId(),
    facilityId: text('facility_id').notNull(),
    medicineId: text('medicine_id').notNull(),
    quantity: integer().notNull(),
    expectedAt: text('expected_at').notNull(),
    expiryDate: text('expiry_date').notNull(),
    lot: text().notNull(),
    unitCost: integer('unit_cost').notNull(),
    status: text().$type<'confirmed' | 'delayed' | 'received'>().notNull(),
    source: text().$type<'purchase' | 'transfer'>().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.tenantId, t.id] }),
    foreignKey({
      columns: [t.tenantId, t.facilityId],
      foreignColumns: [facilities.tenantId, facilities.id],
    }),
    foreignKey({
      columns: [t.tenantId, t.medicineId],
      foreignColumns: [medicines.tenantId, medicines.id],
    }),
    check('receipt_positive', sql`${t.quantity}>0 and ${t.unitCost}>=0`),
  ],
);
export const proposals = pgTable(
  'proposal',
  {
    id: text().notNull(),
    tenantId: tenantId(),
    donor: text().notNull(),
    receiver: text().notNull(),
    medicineId: text('medicine_id').notNull(),
    routeId: text('route_id').notNull(),
    status: text()
      .$type<'pending' | 'approved' | 'in_transit' | 'received' | 'rejected' | 'cancelled'>()
      .notNull(),
    version: integer().notNull(),
    evidenceHash: text('evidence_hash').notNull(),
    createdAt: text('created_at').notNull(),
    reservationExpiresAt: text('reservation_expires_at').notNull(),
    dispatchedAt: text('dispatched_at'),
    receivedAt: text('received_at'),
  },
  (t) => [
    primaryKey({ columns: [t.tenantId, t.id] }),
    foreignKey({
      columns: [t.tenantId, t.donor],
      foreignColumns: [facilities.tenantId, facilities.id],
    }),
    foreignKey({
      columns: [t.tenantId, t.receiver],
      foreignColumns: [facilities.tenantId, facilities.id],
    }),
    foreignKey({
      columns: [t.tenantId, t.medicineId],
      foreignColumns: [medicines.tenantId, medicines.id],
    }),
    foreignKey({ columns: [t.tenantId, t.routeId], foreignColumns: [routes.tenantId, routes.id] }),
    check('different_facilities', sql`${t.donor}<>${t.receiver}`),
    index('proposal_status').on(t.tenantId, t.status),
  ],
);
export const proposalLines = pgTable(
  'proposal_line',
  {
    tenantId: tenantId(),
    proposalId: text('proposal_id').notNull(),
    batchId: text('batch_id').notNull(),
    quantity: integer().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.tenantId, t.proposalId, t.batchId] }),
    foreignKey({
      columns: [t.tenantId, t.proposalId],
      foreignColumns: [proposals.tenantId, proposals.id],
    }),
    foreignKey({
      columns: [t.tenantId, t.batchId],
      foreignColumns: [batches.tenantId, batches.id],
    }),
    check('line_positive', sql`${t.quantity}>0`),
  ],
);
export const approvals = pgTable(
  'approval',
  {
    tenantId: tenantId(),
    proposalId: text('proposal_id').notNull(),
    actor: text().notNull(),
    side: text().$type<'donor' | 'receiver'>().notNull(),
    decision: text().$type<'approved'>().notNull(),
    at: text().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.tenantId, t.proposalId, t.side] }),
    uniqueIndex('distinct_approvers').on(t.tenantId, t.proposalId, t.actor),
    foreignKey({
      columns: [t.tenantId, t.proposalId],
      foreignColumns: [proposals.tenantId, proposals.id],
    }),
  ],
);
export const transit = pgTable(
  'transit',
  {
    tenantId: tenantId(),
    proposalId: text('proposal_id').notNull(),
    batchId: text('batch_id').notNull(),
    lot: text().notNull(),
    expiryDate: text('expiry_date').notNull(),
    quantity: integer().notNull(),
    unitCost: integer('unit_cost').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.tenantId, t.proposalId, t.batchId] }),
    foreignKey({
      columns: [t.tenantId, t.proposalId],
      foreignColumns: [proposals.tenantId, proposals.id],
    }),
    check('transit_positive', sql`${t.quantity}>0`),
  ],
);
export const audit = pgTable(
  'audit_event',
  {
    id: text().notNull(),
    tenantId: tenantId(),
    actor: text().notNull(),
    action: text().notNull(),
    entityId: text('entity_id').notNull(),
    metadata: jsonb().$type<Record<string, unknown>>().notNull(),
    createdAt: text('created_at').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.tenantId, t.id] }),
    index('audit_tenant_time').on(t.tenantId, t.createdAt),
  ],
);
export const notifications = pgTable(
  'notification',
  {
    id: text().notNull(),
    tenantId: tenantId(),
    facilityId: text('facility_id'),
    title: text().notNull(),
    message: text().notNull(),
    readBy: jsonb('read_by').$type<string[]>().notNull().default([]),
    createdAt: text('created_at').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.tenantId, t.id] }),
    foreignKey({
      columns: [t.tenantId, t.facilityId],
      foreignColumns: [facilities.tenantId, facilities.id],
    }),
  ],
);
export const simulationRuns = pgTable('simulation_run', {
  id: text().primaryKey(),
  tenantId: tenantId(),
  asOf: text('as_of').notNull(),
  config: jsonb().notNull(),
  dataRevision: integer('data_revision').notNull(),
  result: jsonb().notNull(),
});
export const idempotency = pgTable(
  'idempotency',
  {
    tenantId: tenantId(),
    actor: text().notNull(),
    key: text().notNull(),
    requestHash: text('request_hash').notNull(),
    response: jsonb().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.tenantId, t.actor, t.key] })],
);
export const rateLimits = pgTable('rate_limit', {
  key: text().primaryKey(),
  windowStart: timestamp('window_start', { withTimezone: true }).notNull(),
  hits: integer().notNull(),
});
export const organizationInvites = pgTable(
  'organization_invite',
  {
    id: text().primaryKey(),
    tenantId: tenantId(),
    code: text().notNull(),
    email: text(),
    role: text().$type<'coordinator' | 'manager' | 'viewer'>().notNull(),
    facilityIds: jsonb('facility_ids').$type<string[]>().notNull().default([]),
    createdBy: text('created_by')
      .notNull()
      .references(() => users.uid),
    expiresAt: text('expires_at').notNull(),
    usedBy: text('used_by').references(() => users.uid),
    usedAt: text('used_at'),
    createdAt: text('created_at').notNull(),
  },
  (t) => [
    uniqueIndex('org_invite_code_idx').on(t.code),
    index('org_invite_tenant_idx').on(t.tenantId),
    check('invite_role', sql`${t.role} in ('coordinator','manager','viewer')`),
  ],
);
