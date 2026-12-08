import { randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { api, assertCsrf, jsonBody, rateLimit } from '@/lib/http';
import { adminAuth } from '@/lib/auth/admin';
import { requireActor, SESSION_COOKIE } from '@/lib/auth/session';
import { getDb } from '@/lib/db/client';
import { users } from '@/db/schema';
import { AppError } from '@/lib/services/errors';
export const GET = api(async () => {
  const csrf = randomBytes(32).toString('hex');
  let actor = null;
  try {
    actor = await requireActor();
  } catch (error) {
    if (
      error instanceof AppError &&
      error.status !== 401 &&
      error.status !== 403 &&
      error.code !== 'AUTH_NOT_CONFIGURED'
    )
      throw error;
  }
  const r = NextResponse.json({ actor, csrf });
  r.cookies.set('mb-csrf', csrf, {
    httpOnly: false,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  });
  return r;
});
export const POST = api(async (req) => {
  assertCsrf(req);
  await rateLimit(`auth:${req.headers.get('x-forwarded-for')?.split(',')[0] || 'local'}`, 20);
  const { idToken } = await jsonBody(
    req,
    z.object({ idToken: z.string().min(50).max(10000) }).strict(),
  );
  const auth = adminAuth();
  let decoded;
  try {
    decoded = await auth.verifyIdToken(idToken, true);
  } catch {
    throw new AppError('UNAUTHENTICATED', 'Google token could not be verified.', 401);
  }
  if (decoded.firebase?.sign_in_provider !== 'google.com' || !decoded.email_verified)
    throw new AppError('FORBIDDEN', 'A verified Google account is required.', 403);
  if (Date.now() / 1000 - decoded.auth_time > 300)
    throw new AppError('RECENT_LOGIN_REQUIRED', 'Sign in again to create a session.', 401);
  await getDb()
    .insert(users)
    .values({
      uid: decoded.uid,
      email: decoded.email || '',
      displayName: (decoded.name || 'Google user').slice(0, 120),
    })
    .onConflictDoUpdate({
      target: users.uid,
      set: {
        email: decoded.email || '',
        displayName: (decoded.name || 'Google user').slice(0, 120),
      },
    });
  const maxAge = 60 * 60 * 24 * 5,
    session = await auth.createSessionCookie(idToken, { expiresIn: maxAge * 1000 });
  const response = NextResponse.json({ authenticated: true });
  response.cookies.set(SESSION_COOKIE, session, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge,
  });
  return response;
});
export const DELETE = api(async (req) => {
  assertCsrf(req);
  const cookie = req.cookies.get(SESSION_COOKIE)?.value;
  if (cookie) {
    try {
      const decoded = await adminAuth().verifySessionCookie(cookie);
      await adminAuth().revokeRefreshTokens(decoded.uid);
    } catch {
      /* An expired cookie is still removed. */
    }
  }
  const r = NextResponse.json({ loggedOut: true });
  r.cookies.set(SESSION_COOKIE, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return r;
});
