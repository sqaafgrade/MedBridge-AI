import nextEnv from '@next/env';
import { defineConfig } from 'drizzle-kit';
nextEnv.loadEnvConfig(process.cwd());
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.ts',
  out: './src/db/migrations',
  dbCredentials: { url: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL || '' },
});
