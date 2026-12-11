import { and, eq } from 'drizzle-orm';
import { cookies } from 'next/headers';
import { facilityAccess, memberships, tenants, users } from '@/db/schema';
import { getDb } from '../db/client';
import { Actor } from '../domain';
import { adminAuth } from './admin';
import { AppError } from '../services/errors';
export const SESSION_COOKIE =
  process.env.NODE_ENV === 'production' ? '__Host-medbridge-session' : 'medbridge-session';
export const TENANT_COOKIE =
  process.env.NODE_ENV === 'production' ? '__Host-medbridge-tenant' : 'medbridge-tenant';
export type SessionUser = { uid: string; email: string; displayName: string };
function unassignedError() {
  return new AppError(
    'UNASSIGNED',
    'Your Google account has no workspace membership. Create an organization or redeem an invite code.',
    403,
  );
}
export async function resolveActor(uid: string, preferredTenantId?: string): Promise<Actor> {
  const db = getDb(),
    [user] = await db.select().from(users).where(eq(users.uid, uid));
  if (!user) throw unassignedError();
  const list = (await db.select().from(memberships).where(eq(memberships.userId, uid))).sort(
    (a, b) => a.tenantId.localeCompare(b.tenantId),
  );
  if (!list.length) throw unassignedError();
  const membership = (preferredTenantId && list.find((m) => m.tenantId === preferredTenantId)) || list[0];
  const access = await db
    .select()
    .from(facilityAccess)
    .where(and(eq(facilityAccess.userId, uid), eq(facilityAccess.tenantId, membership.tenantId)));
  return {
    uid,
    tenantId: membership.tenantId,
    role: membership.role,
    facilityIds: access.map((a) => a.facilityId),
    displayName: user.displayName,
    email: user.email,
  };
}
export async function listUserMemberships(uid: string) {
  const db = getDb();
  const rows = await db
    .select({
      tenantId: memberships.tenantId,
      role: memberships.role,
      name: tenants.name,
      simulated: tenants.simulated,
      publicDemo: tenants.publicDemo,
    })
    .from(memberships)
    .innerJoin(tenants, eq(memberships.tenantId, tenants.id))
    .where(eq(memberships.userId, uid));
  return rows.sort((a, b) => a.tenantId.localeCompare(b.tenantId));
}
async function verifySessionUid(): Promise<string> {
  const session = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!session)
    throw new AppError('UNAUTHENTICATED', 'Sign in with Google to access your workspace.', 401);
  try {
    const decoded = await adminAuth().verifySessionCookie(session, true);
    if (decoded.firebase?.sign_in_provider !== 'google.com') throw Error('Provider');
    return decoded.uid;
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError('SESSION_EXPIRED', 'Your session has expired. Sign in again.', 401);
  }
}
export async function requireSessionUser(): Promise<SessionUser> {
  const uid = await verifySessionUid();
  const [user] = await getDb().select().from(users).where(eq(users.uid, uid));
  if (!user)
    throw new AppError('UNAUTHENTICATED', 'Sign in with Google to access your workspace.', 401);
  return user;
}
export async function requireActor(): Promise<Actor> {
  const uid = await verifySessionUid();
  const preferred = (await cookies()).get(TENANT_COOKIE)?.value;
  return resolveActor(uid, preferred);
}
