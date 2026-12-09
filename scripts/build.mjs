import { spawnSync } from 'node:child_process';

const env = { ...process.env };
delete env.NODE_OPTIONS;

function runNode(script, args) {
  const res = spawnSync(process.execPath, [script, ...args], { stdio: 'inherit', env });
  if (res.status !== 0) process.exit(res.status ?? 1);
}

// Run typechecking before Next build so both phases do not share peak heap on 512 MB containers.
runNode('node_modules/typescript/bin/tsc', ['--noEmit']);
runNode('node_modules/next/dist/bin/next', ['build', '--webpack']);
await import('./package-standalone.mjs');
