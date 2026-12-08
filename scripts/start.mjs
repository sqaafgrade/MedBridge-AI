import nextEnv from '@next/env';
nextEnv.loadEnvConfig(process.cwd());
process.env.HOSTNAME = '0.0.0.0';
await import('../.next/standalone/server.js');
