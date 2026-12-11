import { createHash, timingSafeEqual } from 'node:crypto';
import { api } from '@/lib/http';
import { AppError } from '@/lib/services/errors';
import { runMaintenanceCron } from '@/lib/services/operations';

export const runtime = 'nodejs';

function safeEquals(a: string, b: string): boolean {
  const ha = createHash('sha256').update(a).digest();
  const hb = createHash('sha256').update(b).digest();
  return timingSafeEqual(ha, hb);
}

export const POST = api(async (req) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) {
    throw new AppError('SERVICE_UNAVAILABLE', 'Maintenance cron secret is not configured.', 503);
  }
  const auth = req.headers.get('authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token || !safeEquals(token, secret)) {
    throw new AppError('UNAUTHORIZED', 'Invalid cron authorization token.', 401);
  }
  const summary = await runMaintenanceCron();
  return { ok: true, ...summary };
});
