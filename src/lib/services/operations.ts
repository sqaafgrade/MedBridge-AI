import { randomBytes, randomUUID } from 'node:crypto';
import { and, desc, eq, isNull, lt } from 'drizzle-orm';
import { z } from 'zod';
import * as s from '@/db/schema';
import { createSeed } from '@/db/seed/data';
import type { SessionUser } from '@/lib/auth/session';
import { authorize } from '@/lib/auth/policy';
import { expiryIntelligence } from '@/lib/compute/expiry';
import { forecasts } from '@/lib/compute/stockout';
import { DB, getDb } from '@/lib/db/client';
import { insertSeed, loadNetwork, releaseExpired } from '@/lib/db/repository';
import { Actor, Role } from '@/lib/domain';
import { broadcastWorkspaceUpdate } from '@/lib/realtime';
import { AppError, conflict, forbidden } from './errors';

const notFound = (message: string) => new AppError('NOT_FOUND', message, 404);

export const createOrgSchema = z.object({
  orgName: z.string().trim().min(2).max(80),
  mode: z.enum(['operational', 'starter']).default('operational'),
  facilityName: z.string().trim().min(2).max(80).optional(),
  facilityCode: z.string().trim().min(1).max(12).optional(),
  storageCapacity: z.number().int().min(100).max(5000000).optional(),
  coldStorage: z.boolean().default(true),
  includeStarterCatalog: z.boolean().default(true),
});

export const joinInviteSchema = z.object({
  code: z.string().trim().min(4).max(32),
});

export const createInviteSchema = z.object({
  email: z.string().trim().email().optional().or(z.literal('')),
  role: z.enum(['coordinator', 'manager', 'viewer']),
  facilityIds: z.array(z.string().min(1)).max(50).default([]),
  expiresInDays: z.number().int().min(1).max(30).default(7),
});

export const memberAccessSchema = z.object({
  userId: z.string().min(1),
  role: z.enum(['coordinator', 'manager', 'viewer']),
  facilityIds: z.array(z.string().min(1)).max(50).default([]),
});

export const facilitySchema = z.object({
  id: z.string().trim().min(2).max(60).optional(),
  name: z.string().trim().min(2).max(80),
  code: z.string().trim().min(1).max(12),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  storageCapacity: z.number().int().min(0).max(10000000),
  coldStorage: z.boolean(),
  kind: z.string().trim().min(2).max(60),
});

export const medicineSchema = z.object({
  id: z.string().trim().min(2).max(60).optional(),
  sku: z.string().trim().min(2).max(32),
  name: z.string().trim().min(2).max(80),
  strength: z.string().trim().min(1).max(32),
  form: z.string().trim().min(2).max(32),
  unit: z.string().trim().min(1).max(24),
  storageClass: z.enum(['ambient', 'cold']),
});

export const routeSchema = z.object({
  id: z.string().trim().min(2).max(60).optional(),
  fromFacility: z.string().min(1),
  toFacility: z.string().min(1),
  durationHours: z.number().min(0).max(500),
  distanceKm: z.number().min(0).max(20000),
  cost: z.number().int().min(0).max(100000000),
  capacity: z.number().int().min(1).max(10000000),
  storageClass: z.enum(['ambient', 'cold']),
  available: z.boolean().default(true),
});

export const supplierOfferSchema = z.object({
  supplierName: z.string().trim().min(2).max(80),
  medicineId: z.string().min(1),
  leadDays: z.number().int().min(0).max(180),
  packSize: z.number().int().min(1).max(100000),
  minOrder: z.number().int().min(1).max(1000000),
  unitCost: z.number().int().min(1).max(10000000),
  availableUnits: z.number().int().min(0).max(100000000),
});

export const consumptionSchema = z.object({
  facilityId: z.string().min(1),
  medicineId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  units: z.number().min(0).max(1000000),
});

async function lockOperationalTenant(tx: Pick<DB, 'select'>, tenantId: string) {
  const [tenant] = await tx.select().from(s.tenants).where(eq(s.tenants.id, tenantId)).for('update');
  if (!tenant || tenant.publicDemo) throw forbidden();
  return tenant;
}

function generateInviteCode() {
  return `MB-${randomBytes(2).toString('hex').toUpperCase()}-${randomBytes(2).toString('hex').toUpperCase()}`;
}

export async function createOrganization(
  user: SessionUser,
  input: z.infer<typeof createOrgSchema>,
  db: DB = getDb(),
) {
  const tenantId = 'org-' + randomUUID().slice(0, 8);
  const nowIso = new Date().toISOString();
  const today = nowIso.slice(0, 10);

  await db.transaction(async (tx) => {
    if (input.mode === 'starter') {
      const starter = createSeed(tenantId);
      await insertSeed(
        { ...starter, name: input.orgName, simulated: true },
        tx,
      );
      await tx
        .update(s.tenants)
        .set({ name: input.orgName, simulated: true, publicDemo: false })
        .where(eq(s.tenants.id, tenantId));
    } else {
      await tx.insert(s.tenants).values({
        id: tenantId,
        name: input.orgName,
        asOf: today,
        revision: 1,
        simulated: false,
        publicDemo: false,
      });
      await tx.insert(s.facilities).values({
        id: 'fac-hub',
        tenantId,
        name: input.facilityName || `${input.orgName} Central Store`,
        code: (input.facilityCode || 'HUB').toUpperCase(),
        lat: 22.7196,
        lng: 75.8577,
        storageCapacity: input.storageCapacity ?? 12000,
        coldStorage: input.coldStorage,
        kind: 'Regional supply hub',
      });
      if (input.includeStarterCatalog) {
        const starterCatalog = createSeed(tenantId).medicines.slice(0, 6);
        await tx.insert(s.medicines).values(starterCatalog);
      }
      await tx.insert(s.audit).values({
        id: 'audit-' + randomUUID(),
        tenantId,
        actor: user.uid,
        action: 'organization.created',
        entityId: tenantId,
        metadata: { mode: input.mode, orgName: input.orgName },
        createdAt: nowIso,
      });
    }
    await tx.insert(s.memberships).values({ tenantId, userId: user.uid, role: 'coordinator' });
  });

  return { tenantId };
}

export async function joinOrganizationByInvite(
  user: SessionUser,
  rawCode: string,
  db: DB = getDb(),
) {
  const code = rawCode.trim().toUpperCase();
  const nowIso = new Date().toISOString();
  const result = await db.transaction(async (tx) => {
    const [invite] = await tx
      .select()
      .from(s.organizationInvites)
      .where(eq(s.organizationInvites.code, code));
    if (!invite) throw notFound('Invite code was not found.');
    if (invite.usedAt) throw conflict('Invite code has already been used.');
    if (invite.expiresAt < nowIso)
      throw new AppError('INVITE_EXPIRED', 'This invite code has expired.', 400);
    if (invite.email && invite.email.toLowerCase() !== user.email.toLowerCase()) {
      throw new AppError(
        'FORBIDDEN',
        'This invite code was issued for another Google email address.',
        403,
      );
    }

    const [tenant] = await tx
      .select()
      .from(s.tenants)
      .where(eq(s.tenants.id, invite.tenantId))
      .for('update');
    if (!tenant || tenant.publicDemo) throw forbidden();

    const claimed = await tx
      .update(s.organizationInvites)
      .set({ usedBy: user.uid, usedAt: nowIso })
      .where(and(eq(s.organizationInvites.id, invite.id), isNull(s.organizationInvites.usedAt)))
      .returning();
    if (!claimed.length) throw conflict('Invite code has already been used.');

    await tx
      .insert(s.memberships)
      .values({ tenantId: invite.tenantId, userId: user.uid, role: invite.role })
      .onConflictDoUpdate({
        target: [s.memberships.tenantId, s.memberships.userId],
        set: { role: invite.role },
      });

    await tx
      .delete(s.facilityAccess)
      .where(
        and(eq(s.facilityAccess.tenantId, invite.tenantId), eq(s.facilityAccess.userId, user.uid)),
      );

    if (invite.role !== 'coordinator' && invite.facilityIds.length) {
      await tx.insert(s.facilityAccess).values(
        invite.facilityIds.map((facilityId) => ({
          tenantId: invite.tenantId,
          userId: user.uid,
          facilityId,
        })),
      );
    }

    const nextRevision = tenant.revision + 1;
    await tx.insert(s.audit).values({
      id: 'audit-' + randomUUID(),
      tenantId: invite.tenantId,
      actor: user.uid,
      action: 'team.invite_redeemed',
      entityId: invite.id,
      metadata: { role: invite.role, facilityIds: invite.facilityIds, email: user.email },
      createdAt: nowIso,
    });
    await tx.update(s.tenants).set({ revision: nextRevision }).where(eq(s.tenants.id, invite.tenantId));
    return { tenantId: invite.tenantId, role: invite.role, revision: nextRevision };
  });
  return result;
}

export async function listTeamAndInvites(actor: Actor, db: DB = getDb()) {
  if (actor.role !== 'coordinator') throw forbidden();
  const [memberRows, accessRows, invites] = await Promise.all([
    db
      .select({
        uid: s.users.uid,
        email: s.users.email,
        displayName: s.users.displayName,
        role: s.memberships.role,
      })
      .from(s.memberships)
      .innerJoin(s.users, eq(s.memberships.userId, s.users.uid))
      .where(eq(s.memberships.tenantId, actor.tenantId)),
    db.select().from(s.facilityAccess).where(eq(s.facilityAccess.tenantId, actor.tenantId)),
    db
      .select()
      .from(s.organizationInvites)
      .where(eq(s.organizationInvites.tenantId, actor.tenantId))
      .orderBy(desc(s.organizationInvites.createdAt)),
  ]);
  const facilityMap = new Map<string, string[]>();
  for (const row of accessRows) {
    facilityMap.set(row.userId, [...(facilityMap.get(row.userId) ?? []), row.facilityId]);
  }
  return {
    members: memberRows.map((m) => ({
      ...m,
      facilityIds: m.role === 'coordinator' ? [] : facilityMap.get(m.uid) ?? [],
    })),
    invites,
  };
}

export async function createTeamInvite(
  actor: Actor,
  input: z.infer<typeof createInviteSchema>,
  db: DB = getDb(),
) {
  if (actor.role !== 'coordinator') throw forbidden();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + input.expiresInDays * 86400000).toISOString();
  const id = 'inv-' + randomUUID().slice(0, 10);
  const code = generateInviteCode();
  const email = input.email ? input.email.toLowerCase() : null;

  return db.transaction(async (tx) => {
    const tenant = await lockOperationalTenant(tx, actor.tenantId);
    if (input.facilityIds.length) {
      const valid = await tx
        .select({ id: s.facilities.id })
        .from(s.facilities)
        .where(eq(s.facilities.tenantId, actor.tenantId));
      const validIds = new Set(valid.map((f) => f.id));
      if (input.facilityIds.some((id) => !validIds.has(id))) {
        throw new AppError('VALIDATION_ERROR', 'One or more facility scopes do not exist.', 400);
      }
    }
    const [created] = await tx
      .insert(s.organizationInvites)
      .values({
        id,
        tenantId: actor.tenantId,
        code,
        email,
        role: input.role,
        facilityIds: input.role === 'coordinator' ? [] : input.facilityIds,
        createdBy: actor.uid,
        expiresAt,
        createdAt: now.toISOString(),
      })
      .returning();
    await tx.insert(s.audit).values({
      id: 'audit-' + randomUUID(),
      tenantId: actor.tenantId,
      actor: actor.uid,
      action: 'team.invite_created',
      entityId: id,
      metadata: { role: input.role, email, facilityIds: created.facilityIds },
      createdAt: now.toISOString(),
    });
    const revision = tenant.revision + 1;
    await tx.update(s.tenants).set({ revision }).where(eq(s.tenants.id, actor.tenantId));
    return { invite: created, revision };
  });
}

export async function updateMemberAccess(
  actor: Actor,
  targetUid: string,
  role: Role,
  facilityIds: string[],
  db: DB = getDb(),
) {
  if (actor.role !== 'coordinator') throw forbidden();
  const nowIso = new Date().toISOString();
  return db.transaction(async (tx) => {
    const tenant = await lockOperationalTenant(tx, actor.tenantId);
    const current = await tx
      .select()
      .from(s.memberships)
      .where(eq(s.memberships.tenantId, actor.tenantId));
    const existing = current.find((m) => m.userId === targetUid);
    if (!existing) throw notFound('Team member was not found.');
    const coordinators = current.filter((m) => m.role === 'coordinator');
    if (existing.role === 'coordinator' && role !== 'coordinator' && coordinators.length <= 1) {
      throw conflict('An organization must retain at least one coordinator.');
    }
    await tx
      .update(s.memberships)
      .set({ role })
      .where(and(eq(s.memberships.tenantId, actor.tenantId), eq(s.memberships.userId, targetUid)));
    await tx
      .delete(s.facilityAccess)
      .where(
        and(eq(s.facilityAccess.tenantId, actor.tenantId), eq(s.facilityAccess.userId, targetUid)),
      );
    if (role !== 'coordinator' && facilityIds.length) {
      await tx.insert(s.facilityAccess).values(
        facilityIds.map((facilityId) => ({
          tenantId: actor.tenantId,
          userId: targetUid,
          facilityId,
        })),
      );
    }
    const revision = tenant.revision + 1;
    await tx.insert(s.audit).values({
      id: 'audit-' + randomUUID(),
      tenantId: actor.tenantId,
      actor: actor.uid,
      action: 'team.access_updated',
      entityId: targetUid,
      metadata: { role, facilityIds },
      createdAt: nowIso,
    });
    await tx.update(s.tenants).set({ revision }).where(eq(s.tenants.id, actor.tenantId));
    return { revision };
  });
}

export async function revokeTeamInvite(actor: Actor, inviteId: string, db: DB = getDb()) {
  if (actor.role !== 'coordinator') throw forbidden();
  const nowIso = new Date().toISOString();
  return db.transaction(async (tx) => {
    const tenant = await lockOperationalTenant(tx, actor.tenantId);
    const deleted = await tx
      .delete(s.organizationInvites)
      .where(
        and(
          eq(s.organizationInvites.tenantId, actor.tenantId),
          eq(s.organizationInvites.id, inviteId),
          isNull(s.organizationInvites.usedAt),
        ),
      )
      .returning();
    if (!deleted.length) throw notFound('Active invite was not found.');
    const revision = tenant.revision + 1;
    await tx.insert(s.audit).values({
      id: 'audit-' + randomUUID(),
      tenantId: actor.tenantId,
      actor: actor.uid,
      action: 'team.invite_revoked',
      entityId: inviteId,
      metadata: { code: deleted[0].code },
      createdAt: nowIso,
    });
    await tx.update(s.tenants).set({ revision }).where(eq(s.tenants.id, actor.tenantId));
    return { revision };
  });
}

export async function upsertFacility(
  actor: Actor,
  input: z.infer<typeof facilitySchema>,
  db: DB = getDb(),
) {
  if (actor.role !== 'coordinator') throw forbidden();
  const id = input.id || 'fac-' + randomUUID().slice(0, 8);
  const nowIso = new Date().toISOString();
  return db.transaction(async (tx) => {
    const tenant = await lockOperationalTenant(tx, actor.tenantId);
    const row = {
      id,
      tenantId: actor.tenantId,
      name: input.name,
      code: input.code.toUpperCase(),
      lat: input.lat,
      lng: input.lng,
      storageCapacity: input.storageCapacity,
      coldStorage: input.coldStorage,
      kind: input.kind,
    };
    await tx
      .insert(s.facilities)
      .values(row)
      .onConflictDoUpdate({ target: [s.facilities.tenantId, s.facilities.id], set: row });
    const revision = tenant.revision + 1;
    await tx.insert(s.audit).values({
      id: 'audit-' + randomUUID(),
      tenantId: actor.tenantId,
      actor: actor.uid,
      action: 'facility.saved',
      entityId: id,
      metadata: { code: row.code, name: row.name, coldStorage: row.coldStorage },
      createdAt: nowIso,
    });
    await tx.update(s.tenants).set({ revision }).where(eq(s.tenants.id, actor.tenantId));
    return { facility: row, revision };
  });
}

export async function upsertMedicine(
  actor: Actor,
  input: z.infer<typeof medicineSchema>,
  db: DB = getDb(),
) {
  if (actor.role !== 'coordinator') throw forbidden();
  const id = input.id || 'med-' + randomUUID().slice(0, 8);
  const nowIso = new Date().toISOString();
  return db.transaction(async (tx) => {
    const tenant = await lockOperationalTenant(tx, actor.tenantId);
    const row = {
      id,
      tenantId: actor.tenantId,
      sku: input.sku.toUpperCase(),
      name: input.name,
      strength: input.strength,
      form: input.form,
      unit: input.unit,
      storageClass: input.storageClass,
    };
    await tx
      .insert(s.medicines)
      .values(row)
      .onConflictDoUpdate({ target: [s.medicines.tenantId, s.medicines.id], set: row });
    const revision = tenant.revision + 1;
    await tx.insert(s.audit).values({
      id: 'audit-' + randomUUID(),
      tenantId: actor.tenantId,
      actor: actor.uid,
      action: 'medicine.saved',
      entityId: id,
      metadata: { sku: row.sku, name: row.name, storageClass: row.storageClass },
      createdAt: nowIso,
    });
    await tx.update(s.tenants).set({ revision }).where(eq(s.tenants.id, actor.tenantId));
    return { medicine: row, revision };
  });
}

export async function upsertRoute(
  actor: Actor,
  input: z.infer<typeof routeSchema>,
  db: DB = getDb(),
) {
  if (actor.role !== 'coordinator') throw forbidden();
  if (input.fromFacility === input.toFacility) {
    throw new AppError('VALIDATION_ERROR', 'Origin and destination facilities must differ.', 400);
  }
  const id = input.id || 'route-' + randomUUID().slice(0, 8);
  const nowIso = new Date().toISOString();
  return db.transaction(async (tx) => {
    const tenant = await lockOperationalTenant(tx, actor.tenantId);
    const row = {
      id,
      tenantId: actor.tenantId,
      fromFacility: input.fromFacility,
      toFacility: input.toFacility,
      durationHours: input.durationHours,
      distanceKm: input.distanceKm,
      cost: input.cost,
      capacity: input.capacity,
      storageClass: input.storageClass,
      available: input.available,
    };
    await tx
      .insert(s.routes)
      .values(row)
      .onConflictDoUpdate({ target: [s.routes.tenantId, s.routes.id], set: row });
    const revision = tenant.revision + 1;
    await tx.insert(s.audit).values({
      id: 'audit-' + randomUUID(),
      tenantId: actor.tenantId,
      actor: actor.uid,
      action: 'route.saved',
      entityId: id,
      metadata: { fromFacility: row.fromFacility, toFacility: row.toFacility },
      createdAt: nowIso,
    });
    await tx.update(s.tenants).set({ revision }).where(eq(s.tenants.id, actor.tenantId));
    return { route: row, revision };
  });
}

export async function upsertSupplierOffer(
  actor: Actor,
  input: z.infer<typeof supplierOfferSchema>,
  db: DB = getDb(),
) {
  if (actor.role !== 'coordinator') throw forbidden();
  const nowIso = new Date().toISOString();
  return db.transaction(async (tx) => {
    const tenant = await lockOperationalTenant(tx, actor.tenantId);
    const existingSuppliers = await tx
      .select()
      .from(s.suppliers)
      .where(eq(s.suppliers.tenantId, actor.tenantId));
    let supplier = existingSuppliers.find(
      (x) => x.name.toLowerCase() === input.supplierName.toLowerCase(),
    );
    if (!supplier) {
      supplier = {
        id: 'sup-' + randomUUID().slice(0, 8),
        tenantId: actor.tenantId,
        name: input.supplierName,
      };
      await tx.insert(s.suppliers).values(supplier);
    }
    const offer = {
      id: 'offer-' + randomUUID().slice(0, 8),
      tenantId: actor.tenantId,
      supplierId: supplier.id,
      medicineId: input.medicineId,
      leadDays: input.leadDays,
      packSize: input.packSize,
      minOrder: input.minOrder,
      unitCost: input.unitCost,
      availableUnits: input.availableUnits,
    };
    await tx.insert(s.offers).values(offer);
    const revision = tenant.revision + 1;
    await tx.insert(s.audit).values({
      id: 'audit-' + randomUUID(),
      tenantId: actor.tenantId,
      actor: actor.uid,
      action: 'supplier.offer_added',
      entityId: offer.id,
      metadata: { supplier: supplier.name, medicineId: offer.medicineId, leadDays: offer.leadDays },
      createdAt: nowIso,
    });
    await tx.update(s.tenants).set({ revision }).where(eq(s.tenants.id, actor.tenantId));
    return { supplier, offer, revision };
  });
}

export async function logDailyConsumption(
  actor: Actor,
  input: z.infer<typeof consumptionSchema>,
  db: DB = getDb(),
) {
  authorize(actor, { tenantId: actor.tenantId }, 'manage', input.facilityId);
  const nowIso = new Date().toISOString();
  return db.transaction(async (tx) => {
    const tenant = await lockOperationalTenant(tx, actor.tenantId);
    const id = 'cons-' + randomUUID().slice(0, 10);
    await tx
      .insert(s.consumption)
      .values({
        id,
        tenantId: actor.tenantId,
        facilityId: input.facilityId,
        medicineId: input.medicineId,
        date: input.date,
        units: input.units,
        qualityFlag: 'valid',
      })
      .onConflictDoUpdate({
        target: [
          s.consumption.tenantId,
          s.consumption.facilityId,
          s.consumption.medicineId,
          s.consumption.date,
        ],
        set: { units: input.units, qualityFlag: 'valid' },
      });
    const revision = tenant.revision + 1;
    await tx.insert(s.audit).values({
      id: 'audit-' + randomUUID(),
      tenantId: actor.tenantId,
      actor: actor.uid,
      action: 'consumption.logged',
      entityId: `${input.facilityId}:${input.medicineId}:${input.date}`,
      metadata: { facilityId: input.facilityId, medicineId: input.medicineId, date: input.date, units: input.units },
      createdAt: nowIso,
    });
    await tx.update(s.tenants).set({ revision }).where(eq(s.tenants.id, actor.tenantId));
    return { revision };
  });
}

export async function runMaintenanceCron(db: DB = getDb()) {
  const now = new Date();
  const nowIso = now.toISOString();
  const dateKey = nowIso.slice(0, 10);
  const activeTenants = await db
    .select()
    .from(s.tenants)
    .where(eq(s.tenants.publicDemo, false));

  let expiredReleased = 0;
  let alertsCreated = 0;

  for (const tenant of activeTenants) {
    const before = tenant.revision;
    await releaseExpired(tenant.id, db);
    const network = await loadNetwork(tenant.id, db);
    if (network.revision !== before) expiredReleased++;

    const expiryAlerts = expiryIntelligence(network).filter(
      (x) =>
        !x.expired &&
        x.daysToExpiry <= 30 &&
        (x.potentialWaste > 0 || (x.uncertain && x.onHand - x.reserved > 0)),
    );
    const stockoutAlerts = forecasts(network).filter((r) => r.risk === 'critical');

    const seenFacilities = new Set<string>();
    const pendingNotifications: (typeof s.notifications.$inferInsert)[] = [];

    for (const item of expiryAlerts) {
      if (seenFacilities.has(`exp:${item.facilityId}`)) continue;
      seenFacilities.add(`exp:${item.facilityId}`);
      const atRiskUnits = item.potentialWaste > 0 ? item.potentialWaste : item.onHand - item.reserved;
      pendingNotifications.push({
        id: `cron-exp-${dateKey}-${item.facilityId}`,
        tenantId: tenant.id,
        facilityId: item.facilityId,
        title: 'Near-expiry batch check required',
        message: `${item.lot} expires in ${item.daysToExpiry} days (${atRiskUnits} units require FEFO review).`,
        readBy: [],
        createdAt: nowIso,
      });
    }

    for (const risk of stockoutAlerts) {
      if (seenFacilities.has(`stk:${risk.facilityId}`)) continue;
      seenFacilities.add(`stk:${risk.facilityId}`);
      pendingNotifications.push({
        id: `cron-stk-${dateKey}-${risk.facilityId}`,
        tenantId: tenant.id,
        facilityId: risk.facilityId,
        title: 'Critical stockout cover alert',
        message: `${risk.daysRemaining ?? 0} days cover remaining; review redistribution or replenishment.`,
        readBy: [],
        createdAt: nowIso,
      });
    }

    if (pendingNotifications.length) {
      const inserted = await db
        .insert(s.notifications)
        .values(pendingNotifications)
        .onConflictDoNothing()
        .returning();
      alertsCreated += inserted.length;
      if (inserted.length) {
        await broadcastWorkspaceUpdate(tenant.id, network.revision, 'maintenance_alerts');
      }
    } else if (network.revision !== before) {
      await broadcastWorkspaceUpdate(tenant.id, network.revision, 'reservations_released');
    }
  }

  const twoHoursAgo = new Date(now.getTime() - 2 * 3600 * 1000);
  const sevenDaysAgo = new Date(now.getTime() - 7 * 86400 * 1000);
  await db.delete(s.rateLimits).where(lt(s.rateLimits.windowStart, twoHoursAgo));
  await db.delete(s.idempotency).where(lt(s.idempotency.createdAt, sevenDaysAgo));

  return {
    tenantsChecked: activeTenants.length,
    expiredReleased,
    alertsCreated,
    checkedAt: nowIso,
  };
}
