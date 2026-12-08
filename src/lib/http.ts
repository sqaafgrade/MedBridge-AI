import { randomUUID, createHash, timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { ZodError, z } from 'zod';
import { sql } from 'drizzle-orm';
import { getDb } from './db/client';
import { AppError } from './services/errors';
import { resolveAppOrigin } from './config';
export function assertOrigin(req: Request) {
  const origin = req.headers.get('origin'),
    expected = resolveAppOrigin();
  if (!expected || origin !== new URL(expected).origin)
    throw new AppError('CSRF', 'Request origin was not accepted.', 403);
}
export function assertCsrf(req: NextRequest) {
  assertOrigin(req);
  const cookie = req.cookies.get('mb-csrf')?.value,
    header = req.headers.get('x-csrf-token');
  if (
    !cookie ||
    !header ||
    Buffer.byteLength(cookie) !== Buffer.byteLength(header) ||
    !timingSafeEqual(Buffer.from(cookie), Buffer.from(header))
  )
    throw new AppError('CSRF', 'CSRF token missing or invalid.', 403);
}
export async function jsonBody<T extends z.ZodType>(req: Request, schema: T): Promise<z.infer<T>> {
  const reader = req.body?.getReader(),
    chunks: Uint8Array[] = [];
  let size = 0;
  if (Number(req.headers.get('content-length')) > 524288)
    throw new AppError('PAYLOAD_TOO_LARGE', 'Request exceeds 512 KiB.', 413);
  if (reader) {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.byteLength;
      if (size > 524288) {
        await reader.cancel();
        throw new AppError('PAYLOAD_TOO_LARGE', 'Request exceeds 512 KiB.', 413);
      }
      chunks.push(part.value);
    }
  }
  const text = Buffer.concat(chunks).toString('utf8');
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new AppError('VALIDATION', 'Expected a JSON request body.');
  }
  return schema.parse(value);
}
const localLimits = new Map<string, { start: number; hits: number }>();
export async function rateLimit(
  key: string,
  max = 60,
  windowSeconds = 60,
  backend: 'database' | 'memory' = 'database',
) {
  const digest = createHash('sha256').update(key).digest('hex');
  if (process.env.DATABASE_URL && backend === 'database') {
    const result = await getDb().execute(
      sql`insert into rate_limit (key,window_start,hits) values (${digest},now(),1) on conflict (key) do update set hits=case when rate_limit.window_start < now()-(${windowSeconds} * interval '1 second') then 1 else rate_limit.hits+1 end,window_start=case when rate_limit.window_start < now()-(${windowSeconds} * interval '1 second') then now() else rate_limit.window_start end returning hits`,
    );
    if (Number(result.rows[0]?.hits) > max)
      throw new AppError('RATE_LIMITED', 'Too many requests. Try again shortly.', 429);
  } else {
    const now = Date.now(),
      entry = localLimits.get(digest);
    if (!entry && localLimits.size >= 10000) {
      for (const [key, value] of localLimits)
        if (now - value.start > windowSeconds * 1000) localLimits.delete(key);
      if (localLimits.size >= 10000)
        throw new AppError(
          'RATE_LIMITED',
          'Public request capacity reached. Try again shortly.',
          429,
        );
    }
    if (!entry || now - entry.start > windowSeconds * 1000)
      localLimits.set(digest, { start: now, hits: 1 });
    else if (++entry.hits > max)
      throw new AppError('RATE_LIMITED', 'Too many requests. Try again shortly.', 429);
  }
}
export function api(handler: (req: NextRequest, requestId: string) => Promise<unknown>) {
  return async (req: NextRequest) => {
    const requestId = randomUUID();
    try {
      const body = await handler(req, requestId);
      if (body instanceof NextResponse) {
        body.headers.set('x-request-id', requestId);
        return body;
      }
      return NextResponse.json(body, {
        headers: { 'x-request-id': requestId, 'Cache-Control': 'no-store' },
      });
    } catch (error) {
      const known = error instanceof AppError;
      const invalid = error instanceof ZodError;
      const status = known ? error.status : invalid ? 422 : 503;
      if (status >= 500)
        console.error(
          JSON.stringify({
            level: 'error',
            requestId,
            code: known ? error.code : 'SERVICE_UNAVAILABLE',
          }),
        );
      return NextResponse.json(
        {
          code: known ? error.code : invalid ? 'VALIDATION' : 'SERVICE_UNAVAILABLE',
          message: known
            ? error.message
            : invalid
              ? 'Request fields failed validation.'
              : 'Service temporarily unavailable. Retry or contact your administrator.',
          requestId,
        },
        { status, headers: { 'x-request-id': requestId, 'Cache-Control': 'no-store' } },
      );
    }
  };
}
export function idempotencyKey(req: Request) {
  return z
    .string()
    .min(8)
    .max(100)
    .regex(/^[\w-]+$/)
    .parse(req.headers.get('idempotency-key'));
}
export const listQuery = z
  .object({
    page: z.coerce.number().int().min(1).max(100000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(25),
    facility: z.string().max(100).optional(),
    medicine: z.string().max(100).optional(),
    search: z.string().max(100).optional(),
    risk: z.enum(['critical', 'high', 'monitor', 'stable', 'unknown']).optional(),
  })
  .strict();
export function paginate<T>(rows: T[], q: { page: number; limit: number }) {
  return {
    items: rows.slice((q.page - 1) * q.limit, q.page * q.limit),
    total: rows.length,
    page: q.page,
    limit: q.limit,
  };
}
