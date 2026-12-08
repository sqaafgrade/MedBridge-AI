import { beforeEach, describe, it, expect, vi } from 'vitest';
import { NextRequest } from 'next/server';
const mock = vi.hoisted(() => ({
  verifyIdToken: vi.fn(),
  createSessionCookie: vi.fn(),
  verifySessionCookie: vi.fn(),
  revokeRefreshTokens: vi.fn(),
  set: vi.fn(),
  cookies: vi.fn(),
  getDb: vi.fn(),
}));
vi.mock('@/lib/auth/admin', () => ({ adminAuth: () => mock }));
vi.mock('next/headers', () => ({ cookies: mock.cookies }));
vi.mock('@/lib/db/client', () => ({ getDb: mock.getDb }));
vi.mock('@/lib/http', async (original) => {
  const actual = await original<typeof import('@/lib/http')>();
  return { ...actual, rateLimit: vi.fn() };
});
import { GET, POST, DELETE } from '@/app/api/auth/session/route';
const req = (body: unknown, origin = 'https://medbridge.example', token = 'csrf') =>
  new NextRequest('https://medbridge.example/api/auth/session', {
    method: 'POST',
    headers: {
      origin,
      cookie: 'mb-csrf=csrf',
      'x-csrf-token': token,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('APP_ORIGIN', 'https://medbridge.example');
  mock.cookies.mockResolvedValue({ get: () => undefined });
  mock.verifyIdToken.mockResolvedValue({
    uid: 'google-user',
    email: 'user@example.invalid',
    name: 'Example User',
    email_verified: true,
    auth_time: Date.now() / 1000,
    firebase: { sign_in_provider: 'google.com' },
  });
  mock.createSessionCookie.mockResolvedValue('VERIFIED_SESSION');
  mock.getDb.mockReturnValue({
    insert: () => ({
      values: () => ({ onConflictDoUpdate: mock.set.mockResolvedValue(undefined) }),
    }),
  });
});
describe('Firebase session adapter (test-only mocked provider)', () => {
  it('Google ID token is verified with revocation checks before cookie issuance', async () => {
    const result = await POST(req({ idToken: 'x'.repeat(60) }));
    expect(result.status).toBe(200);
    expect(mock.verifyIdToken).toHaveBeenCalledWith('x'.repeat(60), true);
    const cookie = result.headers.get('set-cookie')!;
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=lax');
    expect(mock.set).toHaveBeenCalledOnce();
  });
  it('rejects a non-Google provider', async () => {
    mock.verifyIdToken.mockResolvedValue({
      uid: 'u',
      email_verified: true,
      auth_time: Date.now() / 1000,
      firebase: { sign_in_provider: 'password' },
    });
    expect((await POST(req({ idToken: 'x'.repeat(60) }))).status).toBe(403);
    expect(mock.createSessionCookie).not.toHaveBeenCalled();
  });
  it('rejects an unverified Google email', async () => {
    mock.verifyIdToken.mockResolvedValue({
      uid: 'u',
      email_verified: false,
      firebase: { sign_in_provider: 'google.com' },
    });
    expect((await POST(req({ idToken: 'x'.repeat(60) }))).status).toBe(403);
  });
  it('rejects invalid or revoked ID tokens safely', async () => {
    mock.verifyIdToken.mockRejectedValue(Error('private credential detail'));
    const response = await POST(req({ idToken: 'x'.repeat(60) }));
    expect(response.status).toBe(401);
    expect(await response.text()).not.toContain('private credential');
  });
  it('requires a recent interactive sign-in', async () => {
    mock.verifyIdToken.mockResolvedValue({
      uid: 'u',
      email_verified: true,
      auth_time: Date.now() / 1000 - 600,
      firebase: { sign_in_provider: 'google.com' },
    });
    expect((await POST(req({ idToken: 'x'.repeat(60) }))).status).toBe(401);
  });
  it('blocks CSRF before provider calls', async () => {
    expect((await POST(req({ idToken: 'x'.repeat(60) }, 'https://attacker.example'))).status).toBe(
      403,
    );
    expect(mock.verifyIdToken).not.toHaveBeenCalled();
  });
  it('rejects client-supplied roles and tenant grants', async () => {
    expect(
      (await POST(req({ idToken: 'x'.repeat(60), role: 'coordinator', tenantId: 'private' })))
        .status,
    ).toBe(422);
    expect(mock.createSessionCookie).not.toHaveBeenCalled();
  });
  it('unauthenticated session read returns no operational actor and issues CSRF cookie', async () => {
    const response = await GET(new NextRequest('https://medbridge.example/api/auth/session'));
    const body = await response.json();
    expect(body.actor).toBeNull();
    expect(body.csrf.length).toBe(64);
    expect(response.headers.get('set-cookie')).toContain('mb-csrf');
  });
  it('logout removes expired or unverifiable cookies without leaking errors', async () => {
    mock.verifySessionCookie.mockRejectedValue(Error('expired'));
    const response = await DELETE(
      new NextRequest('https://medbridge.example/api/auth/session', {
        method: 'DELETE',
        headers: {
          origin: 'https://medbridge.example',
          cookie: 'mb-csrf=csrf; medbridge-session=expired',
          'x-csrf-token': 'csrf',
        },
      }),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get('set-cookie')).toContain('Max-Age=0');
  });
});
