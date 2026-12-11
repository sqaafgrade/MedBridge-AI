import { describe, it, expect, vi, beforeEach } from 'vitest';
import { facilityAccess, memberships, users } from '@/db/schema';

const mock = vi.hoisted(() => ({
  getDb: vi.fn(),
}));

vi.mock('@/lib/db/client', () => ({ getDb: mock.getDb }));

import { resolveActor } from '@/lib/auth/session';

function makeDb(tables: Map<unknown, unknown[]>) {
  return {
    select: () => ({
      from: (table: unknown) => ({
        where: async () => tables.get(table) ?? [],
      }),
    }),
  };
}

describe('resolveActor workspace access', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects signed-in users without explicit membership as UNASSIGNED for onboarding', async () => {
    const tables = new Map<unknown, unknown[]>([
      [users, [{ uid: 'u-1', email: 'vinay@example.com', displayName: 'Vinay Bhadane' }]],
      [memberships, []],
    ]);
    mock.getDb.mockReturnValue(makeDb(tables));

    await expect(resolveActor('u-1')).rejects.toMatchObject({ code: 'UNASSIGNED', status: 403 });
  });

  it('selects preferred organization when user holds multiple memberships', async () => {
    const tables = new Map<unknown, unknown[]>([
      [users, [{ uid: 'u-2', email: 'mgr@example.com', displayName: 'Facility Manager' }]],
      [
        memberships,
        [
          { tenantId: 'org-alpha', userId: 'u-2', role: 'viewer' },
          { tenantId: 'org-beta', userId: 'u-2', role: 'coordinator' },
        ],
      ],
      [facilityAccess, []],
    ]);
    mock.getDb.mockReturnValue(makeDb(tables));

    const actor = await resolveActor('u-2', 'org-beta');
    expect(actor).toEqual({
      uid: 'u-2',
      tenantId: 'org-beta',
      role: 'coordinator',
      facilityIds: [],
      displayName: 'Facility Manager',
      email: 'mgr@example.com',
    });
  });

  it('preserves explicit provisioned memberships and facility scope', async () => {
    const tables = new Map<unknown, unknown[]>([
      [users, [{ uid: 'u-2', email: 'mgr@example.com', displayName: 'Facility Manager' }]],
      [memberships, [{ tenantId: 'sim-org', userId: 'u-2', role: 'manager' }]],
      [facilityAccess, [{ tenantId: 'sim-org', userId: 'u-2', facilityId: 'fac-c' }]],
    ]);
    mock.getDb.mockReturnValue(makeDb(tables));

    const actor = await resolveActor('u-2');
    expect(actor).toEqual({
      uid: 'u-2',
      tenantId: 'sim-org',
      role: 'manager',
      facilityIds: ['fac-c'],
      displayName: 'Facility Manager',
      email: 'mgr@example.com',
    });
  });

  it('rejects unknown users with UNASSIGNED', async () => {
    const tables = new Map<unknown, unknown[]>([
      [users, []],
      [memberships, []],
    ]);
    mock.getDb.mockReturnValue(makeDb(tables));

    await expect(resolveActor('missing')).rejects.toMatchObject({ code: 'UNASSIGNED', status: 403 });
  });
});
