import nextEnv from '@next/env';
import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { poolConfig } from '../src/lib/db/client';
nextEnv.loadEnvConfig(process.cwd());
const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url) throw new Error('Set DATABASE_URL_UNPOOLED');
const pool = new Pool(poolConfig(url));
try {
  await migrate(drizzle(pool), { migrationsFolder: 'src/db/migrations' });
  console.log('Migrations applied');
} finally {
  await pool.end();
}
