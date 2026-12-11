import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as schema from '@/db/schema';
const globalDb = globalThis as unknown as { medbridgePool?: Pool; medbridgePoolUrl?: string };
export function poolConfig(connectionString: string) {
  let cleanUrl = connectionString;
  let ssl: { rejectUnauthorized: boolean } | undefined;
  try {
    const parsed = new URL(connectionString);
    const local = ['localhost', '127.0.0.1', '::1'].includes(parsed.hostname);
    const mode = parsed.searchParams.get('sslmode');
    if (mode && ['prefer', 'require', 'verify-ca'].includes(mode)) {
      parsed.searchParams.delete('sslmode');
      cleanUrl = parsed.toString();
      ssl = { rejectUnauthorized: false };
    } else if (!local && mode !== 'disable' && mode !== 'verify-full') {
      ssl = { rejectUnauthorized: false };
    }
  } catch {
    if (!connectionString.includes('localhost')) ssl = { rejectUnauthorized: false };
  }
  return { connectionString: cleanUrl, ...(ssl ? { ssl } : {}) };
}
export function getPool() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_NOT_CONFIGURED');
  if (globalDb.medbridgePool && globalDb.medbridgePoolUrl === process.env.DATABASE_URL)
    return globalDb.medbridgePool;
  if (globalDb.medbridgePool) void globalDb.medbridgePool.end().catch(() => {});
  const pool = new Pool({
    ...poolConfig(process.env.DATABASE_URL),
    max: 4,
    connectionTimeoutMillis: 15000,
    idleTimeoutMillis: 20000,
    statement_timeout: 15000,
    query_timeout: 20000,
    keepAlive: true,
    keepAliveInitialDelayMillis: 10000,
  });
  // Idle provider disconnects must not become unhandled EventEmitter errors.
  pool.on('error', () => {
    console.error(JSON.stringify({ level: 'error', code: 'DATABASE_IDLE_CONNECTION' }));
  });
  globalDb.medbridgePool = pool;
  globalDb.medbridgePoolUrl = process.env.DATABASE_URL;
  return pool;
}
export function getDb() {
  return drizzle(getPool(), { schema });
}
export type DB = ReturnType<typeof getDb>;
