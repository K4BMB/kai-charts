// Runs every example; exits non-zero on the first failure. Used by `pnpm examples` and CI.
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = dirname(fileURLToPath(import.meta.url));
const files = readdirSync(dir).filter((f) => f.endsWith('.mjs') && f !== 'run-all.mjs');
for (const file of files) {
  const r = spawnSync(process.execPath, [join(dir, file)], { stdio: 'inherit' });
  if (r.status !== 0) {
    console.error(`examples/${file} failed`);
    process.exit(r.status ?? 1);
  }
  console.log(`✓ examples/${file}`);
}
