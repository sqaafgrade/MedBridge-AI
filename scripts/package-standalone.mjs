import { cpSync, existsSync, mkdirSync } from 'node:fs';
const target = '.next/standalone';
if (!existsSync(target)) throw Error('Next standalone output is missing');
mkdirSync(target + '/.next', { recursive: true });
cpSync('.next/static', target + '/.next/static', { recursive: true });
cpSync('public', target + '/public', { recursive: true });
console.log('Standalone static assets packaged.');
