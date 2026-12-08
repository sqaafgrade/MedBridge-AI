import { Actor, Network, Proposal, assertInvariant, sum } from '../domain';
import { evaluateCandidate } from '../compute/redistribution';
import { authorize } from '../auth/policy';
import { AppError, conflict, forbidden } from './errors';
export type TransferCommand =
  | {
      type: 'create';
      id: string;
      donor: string;
      receiver: string;
      medicineId: string;
      batchId: string;
      routeId: string;
      quantity: number;
      revision: number;
      evidenceHash: string;
    }
  | {
      type: 'approve' | 'reject' | 'cancel' | 'dispatch' | 'receive';
      id: string;
      version: number;
      side?: 'donor' | 'receiver';
    };
export function authorizeTransferReplay(
  actor: Actor,
  command: TransferCommand,
  proposal: Proposal,
) {
  if (command.type === 'create') {
    authorize(actor, proposal, 'propose');
    return;
  }
  if (command.type === 'approve') {
    if (!command.side) throw new AppError('VALIDATION', 'Approval side is required.');
    authorize(actor, proposal, 'approve', proposal[command.side]);
    return;
  }
  if (command.type === 'receive') {
    authorize(actor, proposal, 'receive', proposal.receiver);
    return;
  }
  const facility =
    command.type === 'reject' && actor.facilityIds.includes(proposal.receiver)
      ? proposal.receiver
      : proposal.donor;
  authorize(actor, proposal, command.type === 'dispatch' ? 'dispatch' : 'manage', facility);
}
function record(
  n: Network,
  a: Actor,
  action: string,
  id: string,
  now: string,
  meta: Record<string, unknown>,
) {
  n.audit.unshift({
    id: `audit-${n.revision}-${n.audit.length}-${id}`,
    tenantId: n.tenantId,
    actor: a.uid,
    action,
    entityId: id,
    metadata: meta,
    createdAt: now,
  });
}
function release(n: Network, p: Proposal) {
  for (const line of p.lines)
    n.batches.find((b) => b.id === line.batchId)!.reserved -= line.quantity;
}
export function expireReservations(n: Network, now: string) {
  for (const p of n.proposals)
    if ((p.status === 'pending' || p.status === 'approved') && p.reservationExpiresAt <= now) {
      release(n, p);
      p.status = 'cancelled';
      p.version++;
      n.revision++;
      n.audit.unshift({
        id: `expired-${p.id}`,
        tenantId: n.tenantId,
        actor: 'system',
        action: 'reservation.expired',
        entityId: p.id,
        metadata: { facilityId: p.donor },
        createdAt: now,
      });
    }
}
export function transferCommand(
  input: Network,
  actor: Actor,
  command: TransferCommand,
  now: string,
): { network: Network; proposal: Proposal } {
  const n = structuredClone(input);
  if (actor.tenantId !== n.tenantId) throw forbidden();
  expireReservations(n, now);
  const operationalDate = n.simulated ? n.asOf : now.slice(0, 10);
  if (command.type === 'create') {
    authorize(actor, n, 'propose');
    if (command.revision !== n.revision)
      throw conflict('Data revision changed; recompute the recommendation.');
    if (n.proposals.some((p) => p.id === command.id))
      throw conflict('Proposal identifier already exists.');
    if (!Number.isInteger(command.quantity) || command.quantity <= 0)
      throw new AppError('VALIDATION', 'Quantity must be a positive integer.');
    const route = n.routes.find((r) => r.id === command.routeId);
    if (!route) throw conflict('Route not available.');
    const evaluated = evaluateCandidate(
      { ...n, asOf: operationalDate },
      command.donor,
      command.receiver,
      command.medicineId,
      command.batchId,
      route,
      command.quantity,
    );
    if (typeof evaluated === 'string' || evaluated.quantity < command.quantity)
      throw conflict(typeof evaluated === 'string' ? evaluated : 'Quantity is no longer feasible.');
    n.batches.find((b) => b.id === command.batchId)!.reserved += command.quantity;
    const p: Proposal = {
      id: command.id,
      tenantId: n.tenantId,
      donor: command.donor,
      receiver: command.receiver,
      medicineId: command.medicineId,
      routeId: command.routeId,
      status: 'pending',
      version: 1,
      evidenceHash: command.evidenceHash,
      lines: [{ batchId: command.batchId, quantity: command.quantity }],
      approvals: [],
      createdAt: now,
      reservationExpiresAt: new Date(new Date(now).getTime() + 86400000).toISOString(),
      transit: [],
    };
    n.proposals.unshift(p);
    n.revision++;
    record(n, actor, 'proposal.submitted', p.id, now, {
      facilityId: p.donor,
      quantity: command.quantity,
      revision: n.revision,
    });
    assertInvariant(n);
    return { network: n, proposal: p };
  }
  const p = n.proposals.find((p) => p.id === command.id);
  if (!p) throw new AppError('NOT_FOUND', 'Proposal not found.', 404);
  if (p.version !== command.version)
    throw conflict('Proposal version changed. Refresh before continuing.');
  const before = { status: p.status, version: p.version };
  const can = (action: 'approve' | 'dispatch' | 'receive' | 'manage', facility: string) =>
    authorize(actor, n, action, facility);
  if (command.type === 'approve' || command.type === 'dispatch') {
    // Undo only this proposal's reservation in the validation copy; competing commitments stay reserved.
    const view = structuredClone(n);
    release(view, view.proposals.find((x) => x.id === p.id)!);
    view.proposals = view.proposals.filter((x) => x.id !== p.id);
    view.asOf = operationalDate;
    for (const l of p.lines) {
      const route = view.routes.find((r) => r.id === p.routeId);
      if (!route) throw conflict('Route unavailable.');
      const result = evaluateCandidate(
        view,
        p.donor,
        p.receiver,
        p.medicineId,
        l.batchId,
        route,
        l.quantity,
      );
      if (typeof result === 'string' || result.quantity < l.quantity)
        throw conflict(
          'Proposal is stale: ' +
            (typeof result === 'string' ? result : 'quantity constraints changed'),
        );
    }
  }
  switch (command.type) {
    case 'approve': {
      if (p.status !== 'pending') throw conflict('Proposal is not awaiting approval.');
      const side = command.side;
      if (!side) throw new AppError('VALIDATION', 'Approval side is required.');
      can('approve', p[side]);
      if (p.approvals.some((x) => x.actor === actor.uid)) throw forbidden();
      if (p.approvals.some((x) => x.side === side))
        throw conflict('This side has already approved.');
      p.approvals.push({ actor: actor.uid, side, decision: 'approved', at: now });
      if (p.approvals.length === 2) p.status = 'approved';
      break;
    }
    case 'reject':
    case 'cancel': {
      can(
        'manage',
        command.type === 'reject' && actor.facilityIds.includes(p.receiver) ? p.receiver : p.donor,
      );
      if (!['pending', 'approved'].includes(p.status))
        throw conflict('Cannot cancel or reject after dispatch or closure.');
      release(n, p);
      p.status = command.type === 'reject' ? 'rejected' : 'cancelled';
      break;
    }
    case 'dispatch': {
      can('dispatch', p.donor);
      if (
        p.status !== 'approved' ||
        p.approvals.length !== 2 ||
        p.approvals[0].actor === p.approvals[1].actor
      )
        throw conflict('Two distinct authorized approvals are required.');
      for (const l of p.lines) {
        const b = n.batches.find((b) => b.id === l.batchId)!;
        if (b.expiryDate < operationalDate || b.reserved < l.quantity || b.onHand < l.quantity)
          throw conflict('Inventory is not dispatchable.');
        b.onHand -= l.quantity;
        b.reserved -= l.quantity;
        p.transit.push({
          batchId: b.id,
          lot: b.lot,
          expiryDate: b.expiryDate,
          unitCost: b.unitCost,
          quantity: l.quantity,
        });
      }
      p.dispatchedAt = now;
      p.status = 'in_transit';
      break;
    }
    case 'receive': {
      can('receive', p.receiver);
      if (p.status !== 'in_transit') throw conflict('Only in-transit proposals can be received.');
      const route = n.routes.find((r) => r.id === p.routeId)!;
      if (
        !n.simulated &&
        new Date(now).getTime() <
          new Date(p.dispatchedAt!).getTime() + route.durationHours * 3600000
      )
        throw conflict('Estimated arrival has not been reached.');
      const facility = n.facilities.find((f) => f.id === p.receiver)!;
      const capacity =
        sum(n.batches.filter((b) => b.facilityId === p.receiver).map((b) => b.onHand)) +
        sum(p.transit.map((t) => t.quantity));
      if (capacity > facility.storageCapacity)
        throw conflict('Receiving facility capacity exceeded.');
      for (const t of p.transit) {
        n.batches.push({
          id: `received-${p.id}-${t.batchId}`,
          tenantId: n.tenantId,
          facilityId: p.receiver,
          medicineId: p.medicineId,
          lot: t.lot,
          expiryDate: t.expiryDate,
          unitCost: t.unitCost,
          onHand: t.quantity,
          reserved: 0,
          status: t.expiryDate < operationalDate ? 'quarantined' : 'usable',
        });
      }
      p.transit = [];
      p.status = 'received';
      p.receivedAt = now;
      break;
    }
  }
  p.version++;
  n.revision++;
  record(n, actor, `proposal.${command.type}`, p.id, now, {
    facilityId:
      command.type === 'receive' || (command.type === 'approve' && command.side === 'receiver')
        ? p.receiver
        : p.donor,
    before,
    after: { status: p.status, version: p.version },
    simulated: n.simulated,
  });
  assertInvariant(n);
  return { network: n, proposal: p };
}
