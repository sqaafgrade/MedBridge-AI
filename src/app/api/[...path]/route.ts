import { z } from 'zod';
import { and, eq, sql } from 'drizzle-orm';
import { NextRequest } from 'next/server';
import { randomUUID } from 'node:crypto';
import {
  api,
  assertCsrf,
  idempotencyKey,
  jsonBody,
  listQuery,
  paginate,
  rateLimit,
} from '@/lib/http';
import { listUserMemberships, requireActor } from '@/lib/auth/session';
import { scopeNetwork, authorize } from '@/lib/auth/policy';
import { getDb, getPool } from '@/lib/db/client';
import { hash, loadNetwork, mutateTransfer, persistChanges } from '@/lib/db/repository';
import { loadActorNetwork, loadActorWorkspace, publicDemo } from '@/lib/services/workspace';
import { cachedWorkspace } from '@/lib/services/cached-workspace';
import { AppError, conflict, forbidden } from '@/lib/services/errors';
import { broadcastWorkspaceUpdate } from '@/lib/realtime';
import {
  consumptionSchema,
  createInviteSchema,
  createTeamInvite,
  facilitySchema,
  listTeamAndInvites,
  logDailyConsumption,
  medicineSchema,
  memberAccessSchema,
  revokeTeamInvite,
  routeSchema,
  supplierOfferSchema,
  updateMemberAccess,
  upsertFacility,
  upsertMedicine,
  upsertRoute,
  upsertSupplierOffer,
} from '@/lib/services/operations';
import {
  batchSchema,
  previewCsv,
  signPreview,
  validateBatch,
  verifyPreview,
} from '@/lib/services/inventory';
import { whatIf } from '@/lib/compute/simulation';
import { forecasts, forecastPair } from '@/lib/compute/stockout';
import { expiryIntelligence } from '@/lib/compute/expiry';
import { redistribute } from '@/lib/compute/redistribution';
import { procurement } from '@/lib/compute/procurement';
import { explain } from '@/lib/ai/explain';
import { languages } from '@/lib/i18n/config';
import * as s from '@/db/schema';
export const runtime = 'nodejs';
const pathOf = (req: NextRequest) => req.nextUrl.pathname.replace(/^\/api\//, '');
export const GET = api(async (req) => {
  const path = pathOf(req);
  if (path === 'health') return { status: 'ok' };
  if (path === 'ready') {
    await getPool().query('select 1');
    return { status: 'ready' };
  }
  if (path === 'demo') {
    await rateLimit(
      'demo:' + (req.headers.get('x-forwarded-for')?.split(',')[0] || 'local'),
      120,
      60,
      'memory',
    );
    return publicDemo();
  }
  if (path === 'demo-explanation') {
    await rateLimit(
      'public-ai:' + (req.headers.get('x-forwarded-for')?.split(',')[0] || 'local'),
      10,
      60,
      'memory',
    );
    const q = z
      .object({
        facility: z.string().max(100),
        medicine: z.string().max(100),
        language: z.enum(languages.map((language) => language.code)).default('en'),
      })
      .strict()
      .parse(Object.fromEntries(req.nextUrl.searchParams));
    const data = await publicDemo();
    if (
      !data.network.facilities.some((f) => f.id === q.facility) ||
      !data.network.medicines.some((m) => m.id === q.medicine)
    )
      throw new AppError('NOT_FOUND', 'Evidence scope not found.', 404);
    return explain(
      data.network,
      forecastPair(data.network, q.facility, q.medicine),
      undefined,
      q.language,
    );
  }
  const actor = await requireActor();
  await rateLimit('read:' + actor.uid, 120);
  if (path === 'workspace') {
    const [workspace, organizations] = await Promise.all([
      loadActorWorkspace(actor),
      listUserMemberships(actor.uid),
    ]);
    return { ...workspace, actor, organizations };
  }
  if (path === 'team') return listTeamAndInvites(actor);
  const n = await loadActorNetwork(actor);
  if (path === 'overview') return cachedWorkspace(n, 'PostgreSQL').analytics;
  const q = listQuery.parse(Object.fromEntries(req.nextUrl.searchParams));
  if (q.facility && !n.facilities.some((f) => f.id === q.facility)) throw forbidden();
  if (path === 'risks') {
    let rows = forecasts(n);
    if (q.facility) rows = rows.filter((r) => r.facilityId === q.facility);
    if (q.medicine) rows = rows.filter((r) => r.medicineId === q.medicine);
    if (q.risk) rows = rows.filter((r) => r.risk === q.risk);
    return paginate(rows, q);
  }
  if (path === 'expiry') {
    let rows = expiryIntelligence(n);
    if (q.facility) rows = rows.filter((r) => r.facilityId === q.facility);
    if (q.medicine) rows = rows.filter((r) => r.medicineId === q.medicine);
    return paginate(rows, q);
  }
  if (path === 'inventory') {
    let rows = n.batches;
    if (q.facility) rows = rows.filter((r) => r.facilityId === q.facility);
    if (q.medicine) rows = rows.filter((r) => r.medicineId === q.medicine);
    if (q.search) rows = rows.filter((r) => r.lot.toLowerCase().includes(q.search!.toLowerCase()));
    return paginate(rows, q);
  }
  if (path === 'facilities') return paginate(n.facilities, q);
  if (path === 'audit') return paginate(n.audit, q);
  if (path === 'proposals') return paginate(n.proposals, q);
  if (path === 'notifications') return paginate(n.notifications, q);
  throw new AppError('NOT_FOUND', 'Endpoint not found.', 404);
});
const createProposal = z
  .object({
    donor: z.string(),
    receiver: z.string(),
    medicineId: z.string(),
    batchId: z.string(),
    routeId: z.string(),
    quantity: z.number().int().positive(),
    revision: z.number().int().positive(),
    evidenceHash: z.string().min(1).max(200),
  })
  .strict();
export const POST = api(async (req) => {
  const path = pathOf(req);
  assertCsrf(req);
  if (path === 'demo' || path.startsWith('demo/')) throw forbidden();
  const actor = await requireActor();
  await rateLimit(`${path}:${actor.uid}`, path === 'ai/explain' ? 10 : 40);
  if (path === 'simulations') {
    const n = await loadActorNetwork(actor);
    const body = await jsonBody(req, z.record(z.string(), z.unknown()));
    const result = whatIf(n, body);
    await getDb()
      .insert(s.simulationRuns)
      .values({
        id: randomUUID(),
        tenantId: actor.tenantId,
        asOf: n.asOf,
        config: result.config,
        dataRevision: n.revision,
        result: { delta: result.delta },
      });
    return result;
  }
  if (path === 'redistribution/recommend') {
    const n = await loadActorNetwork(actor);
    await jsonBody(req, z.object({}).strict());
    const result = redistribute(n);
    return { ...result, projectedNetwork: undefined };
  }
  if (path === 'procurement/recommend') {
    const n = await loadActorNetwork(actor);
    const body = await jsonBody(
      req,
      z.object({ budget: z.number().int().min(0).max(100000000).optional() }).strict(),
    );
    return { ...procurement(n, body.budget), projectedNetwork: undefined };
  }
  if (path === 'ai/explain') {
    const n = await loadActorNetwork(actor);
    const b = await jsonBody(
      req,
      z
        .object({
          facilityId: z.string().max(100),
          medicineId: z.string().max(100),
          language: z.enum(languages.map((language) => language.code)).default('en'),
        })
        .strict(),
    );
    if (
      !n.facilities.some((f) => f.id === b.facilityId) ||
      !n.medicines.some((m) => m.id === b.medicineId)
    )
      throw forbidden();
    return explain(n, forecastPair(n, b.facilityId, b.medicineId), undefined, b.language);
  }
  if (path === 'inventory/import/preview') {
    const n = await loadActorNetwork(actor);
    const b = await jsonBody(req, z.object({ csv: z.string().max(250000) }).strict());
    const preview = previewCsv(n, actor, b.csv);
    const token = preview.errors.length
      ? null
      : signPreview({
          tenantId: n.tenantId,
          uid: actor.uid,
          revision: n.revision,
          rows: preview.rows,
          expires: Date.now() + 600000,
        });
    return { ...preview, token };
  }
  if (path === 'proposals') {
    const b = await jsonBody(req, createProposal),
      key = idempotencyKey(req);
    const result = await mutateTransfer(
      actor,
      {
        type: 'create',
        id: hash({ uid: actor.uid, key }).slice(0, 32),
        ...b,
        evidenceHash: hash({ request: b, algorithm: 'mb-fefo-1.0.0' }),
      },
      key,
    );
    await broadcastWorkspaceUpdate(actor.tenantId, (result as { revision: number }).revision, 'proposal_created');
    return result;
  }
  const action = path.match(/^proposals\/([\w-]+)\/(approve|reject|cancel|dispatch|receive)$/);
  if (action) {
    const b = await jsonBody(
      req,
      z
        .object({
          version: z.number().int().positive(),
          side: z.enum(['donor', 'receiver']).optional(),
        })
        .strict(),
    );
    const result = await mutateTransfer(
      actor,
      { type: action[2] as 'approve', id: action[1], ...b },
      idempotencyKey(req),
    );
    await broadcastWorkspaceUpdate(actor.tenantId, (result as { revision: number }).revision, `proposal_${action[2]}`);
    return result;
  }
  if (path === 'team/invite') {
    const result = await createTeamInvite(actor, await jsonBody(req, createInviteSchema));
    await broadcastWorkspaceUpdate(actor.tenantId, result.revision, 'team_invite');
    return result;
  }
  if (path === 'team/access') {
    const input = await jsonBody(req, memberAccessSchema);
    const result = await updateMemberAccess(actor, input.userId, input.role, input.facilityIds);
    await broadcastWorkspaceUpdate(actor.tenantId, result.revision, 'team_access');
    return result;
  }
  if (path === 'team/invite/revoke') {
    const input = await jsonBody(req, z.object({ inviteId: z.string().min(1) }).strict());
    const result = await revokeTeamInvite(actor, input.inviteId);
    await broadcastWorkspaceUpdate(actor.tenantId, result.revision, 'team_invite_revoked');
    return result;
  }
  if (path === 'facilities/save') {
    const result = await upsertFacility(actor, await jsonBody(req, facilitySchema));
    await broadcastWorkspaceUpdate(actor.tenantId, result.revision, 'facility_saved');
    return result;
  }
  if (path === 'medicines/save') {
    const result = await upsertMedicine(actor, await jsonBody(req, medicineSchema));
    await broadcastWorkspaceUpdate(actor.tenantId, result.revision, 'medicine_saved');
    return result;
  }
  if (path === 'routes/save') {
    const result = await upsertRoute(actor, await jsonBody(req, routeSchema));
    await broadcastWorkspaceUpdate(actor.tenantId, result.revision, 'route_saved');
    return result;
  }
  if (path === 'suppliers/offer') {
    const result = await upsertSupplierOffer(actor, await jsonBody(req, supplierOfferSchema));
    await broadcastWorkspaceUpdate(actor.tenantId, result.revision, 'offer_added');
    return result;
  }
  if (path === 'consumption/log') {
    const result = await logDailyConsumption(actor, await jsonBody(req, consumptionSchema));
    await broadcastWorkspaceUpdate(actor.tenantId, result.revision, 'consumption_logged');
    return result;
  }
  const full = await loadNetwork(actor.tenantId);
  void scopeNetwork(full, actor);
  if (
    path === 'inventory/import/commit' ||
    path === 'inventory/save' ||
    path === 'notifications/read'
  ) {
    const key = idempotencyKey(req),
      body = await jsonBody(req, z.record(z.string(), z.unknown()));
    return getDb().transaction(async (tx) => {
      const [tenant] = await tx
        .select()
        .from(s.tenants)
        .where(eq(s.tenants.id, actor.tenantId))
        .for('update');
      if (!tenant || tenant.publicDemo) throw forbidden();
      const requestHash = hash({ path, body });
      const [saved] = await tx
        .select()
        .from(s.idempotency)
        .where(
          and(
            eq(s.idempotency.tenantId, actor.tenantId),
            eq(s.idempotency.actor, actor.uid),
            eq(s.idempotency.key, key),
          ),
        );
      if (saved) {
        if (saved.requestHash !== requestHash) throw conflict('Idempotency key reused.');
        if (path === 'inventory/save') {
          const row = z
            .object({ batch: batchSchema, revision: z.number().int() })
            .strict()
            .parse(body);
          authorize(actor, full, 'manage', row.batch.facilityId);
        } else if (path === 'inventory/import/commit') {
          const preview = verifyPreview(z.string().max(400000).parse(body.token));
          if (preview.tenantId !== actor.tenantId || preview.uid !== actor.uid) throw forbidden();
          for (const row of preview.rows) authorize(actor, full, 'manage', row.facilityId);
        } else {
          const notice = full.notifications.find((x) => x.id === body.id);
          if (
            !notice ||
            (actor.role !== 'coordinator' &&
              (!notice.facilityId || !actor.facilityIds.includes(notice.facilityId)))
          )
            throw forbidden();
        }
        return saved.response;
      }
      await tx.execute(
        sql`select id from batch where tenant_id=${actor.tenantId} order by id for update`,
      );
      const before = await loadNetwork(actor.tenantId, tx),
        after = structuredClone(before);
      if (path === 'notifications/read') {
        const { id } = z
          .object({ id: z.string().max(100) })
          .strict()
          .parse(body);
        const notice = after.notifications.find((x) => x.id === id);
        if (
          !notice ||
          (actor.role !== 'coordinator' &&
            (!notice.facilityId || !actor.facilityIds.includes(notice.facilityId)))
        )
          throw forbidden();
        await tx
          .update(s.notifications)
          .set({ readBy: [...new Set([...notice.readBy, actor.uid])] })
          .where(and(eq(s.notifications.tenantId, actor.tenantId), eq(s.notifications.id, id)));
      } else {
        let rows;
        if (path === 'inventory/save') {
          const input = z
            .object({ batch: batchSchema, revision: z.number().int() })
            .strict()
            .parse(body);
          if (input.revision !== before.revision) throw conflict('Inventory changed; refresh.');
          rows = [validateBatch(before, actor, input.batch)];
        } else {
          const { token } = z
            .object({ token: z.string().max(400000) })
            .strict()
            .parse(body);
          const preview = verifyPreview(token);
          if (preview.tenantId !== actor.tenantId || preview.uid !== actor.uid) throw forbidden();
          if (preview.revision !== before.revision)
            throw conflict('Import data revision changed. Preview again.');
          rows = preview.rows.map((b) => {
            const { tenantId: ignoredTenant, reserved: ignoredReserved, ...input } = b;
            void ignoredTenant;
            void ignoredReserved;
            return validateBatch(before, actor, input);
          });
        }
        for (const b of rows) after.batches = [...after.batches.filter((x) => x.id !== b.id), b];
        after.revision++;
        for (const facilityId of new Set(rows.map((b) => b.facilityId))) {
          const scoped = rows.filter((b) => b.facilityId === facilityId);
          after.audit.unshift({
            id: randomUUID(),
            tenantId: after.tenantId,
            actor: actor.uid,
            action: path === 'inventory/save' ? 'inventory.saved' : 'inventory.imported',
            entityId: scoped[0]?.id || after.tenantId,
            metadata: {
              facilityId,
              rows: scoped.length,
              beforeRevision: before.revision,
              changes: scoped.map((b) => ({
                id: b.id,
                before: before.batches.find((old) => old.id === b.id) || null,
                after: b,
              })),
            },
            createdAt: new Date().toISOString(),
          });
        }
        await persistChanges(before, after, tx);
      }
      const response = { saved: true, revision: after.revision };
      await tx
        .insert(s.idempotency)
        .values({ tenantId: actor.tenantId, actor: actor.uid, key, requestHash, response });
      return response;
    }).then(async (res) => {
      await broadcastWorkspaceUpdate(
        actor.tenantId,
        (res as { revision?: number }).revision ?? 1,
        path,
      );
      return res;
    });
  }
  throw new AppError('NOT_FOUND', 'Endpoint not found.', 404);
});
export const PATCH = POST;
