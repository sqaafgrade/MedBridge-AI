import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as schema from '@/db/schema';
const globalDb = globalThis as unknown as { medbridgePool?: Pool; medbridgePoolUrl?: string };
export function getPool() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_NOT_CONFIGURED');
  if (globalDb.medbridgePool && globalDb.medbridgePoolUrl === process.env.DATABASE_URL)
    return globalDb.medbridgePool;
  if (globalDb.medbridgePool) void globalDb.medbridgePool.end().catch(() => {});
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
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
