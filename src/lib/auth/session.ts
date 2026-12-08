import { and, eq } from 'drizzle-orm';
import { cookies } from 'next/headers';
import { facilities, facilityAccess, memberships, tenants, users } from '@/db/schema';
import { getDb } from '../db/client';
import { Actor } from '../domain';
import { adminAuth } from './admin';
import { AppError } from '../services/errors';
export const SESSION_COOKIE =
  process.env.NODE_ENV === 'production' ? '__Host-medbridge-session' : 'medbridge-session';
function unassignedError() {
  return new AppError(
    'UNASSIGNED',
    'Your Google account has no workspace membership. Ask a coordinator to provision access.',
    403,
  );
}
export async function resolveActor(uid: string): Promise<Actor> {
  const db = getDb(),
    [user] = await db.select().from(users).where(eq(users.uid, uid));
  if (!user) throw unassignedError();
  const membership = (await db.select().from(memberships).where(eq(memberships.userId, uid))).sort(
    (a, b) => a.tenantId.localeCompare(b.tenantId),
  )[0];
  if (!membership) {
    const demoId = process.env.DEMO_TENANT_ID || 'medbridge-public-demo';
    const [demoTenant] = await db.select().from(tenants).where(eq(tenants.id, demoId));
    if (!demoTenant?.publicDemo) throw unassignedError();
    const demoFacilities = await db
      .select({ id: facilities.id })
      .from(facilities)
      .where(eq(facilities.tenantId, demoTenant.id));
    return {
      uid,
      tenantId: demoTenant.id,
      role: 'viewer',
      facilityIds: demoFacilities.map((f) => f.id),
      displayName: user.displayName,
      email: user.email,
    };
  }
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
export async function requireActor(): Promise<Actor> {
  const session = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!session)
    throw new AppError('UNAUTHENTICATED', 'Sign in with Google to access your workspace.', 401);
  try {
    const decoded = await adminAuth().verifySessionCookie(session, true);
    if (decoded.firebase?.sign_in_provider !== 'google.com') throw Error('Provider');
    return await resolveActor(decoded.uid);
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError('SESSION_EXPIRED', 'Your session has expired. Sign in again.', 401);
  }
}
