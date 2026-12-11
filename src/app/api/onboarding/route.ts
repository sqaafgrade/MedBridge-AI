import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  TENANT_COOKIE,
  listUserMemberships,
  requireSessionUser,
} from '@/lib/auth/session';
import { api, assertCsrf, assertOrigin, jsonBody, rateLimit } from '@/lib/http';
import { broadcastWorkspaceUpdate } from '@/lib/realtime';
import { AppError } from '@/lib/services/errors';
import {
  createOrgSchema,
  createOrganization,
  joinInviteSchema,
  joinOrganizationByInvite,
} from '@/lib/services/operations';

export const runtime = 'nodejs';

function cookieOpts() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  };
}

export const GET = api(async () => {
  const user = await requireSessionUser();
  const memberships = await listUserMemberships(user.uid);
  return { user, memberships };
});

export const POST = api(async (req) => {
  assertOrigin(req);
  assertCsrf(req);
  const user = await requireSessionUser();
  await rateLimit('onboarding:' + user.uid, 25);
  const body = await jsonBody(req, z.record(z.string(), z.unknown()));
  const action = z.enum(['create', 'join', 'switch']).parse(body.action);

  if (action === 'create') {
    const parsed = createOrgSchema.parse(body);
    const { tenantId } = await createOrganization(user, parsed);
    const res = NextResponse.json(
      { ok: true, tenantId },
      { headers: { 'Cache-Control': 'no-store' } },
    );
    res.cookies.set(TENANT_COOKIE, tenantId, cookieOpts());
    return res;
  }

  if (action === 'join') {
    const parsed = joinInviteSchema.parse(body);
    const result = await joinOrganizationByInvite(user, parsed.code);
    await broadcastWorkspaceUpdate(result.tenantId, result.revision, 'member_joined');
    const res = NextResponse.json(
      { ok: true, tenantId: result.tenantId, role: result.role },
      { headers: { 'Cache-Control': 'no-store' } },
    );
    res.cookies.set(TENANT_COOKIE, result.tenantId, cookieOpts());
    return res;
  }

  const { tenantId } = z.object({ tenantId: z.string().min(1) }).parse(body);
  const memberships = await listUserMemberships(user.uid);
  if (!memberships.some((m) => m.tenantId === tenantId)) {
    throw new AppError('FORBIDDEN', 'You do not belong to the requested organization.', 403);
  }
  const res = NextResponse.json(
    { ok: true, tenantId },
    { headers: { 'Cache-Control': 'no-store' } },
  );
  res.cookies.set(TENANT_COOKIE, tenantId, cookieOpts());
  return res;
});
