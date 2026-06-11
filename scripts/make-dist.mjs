// make-dist.mjs — assembles the deployable site in dist/ (runtime files only;
// research raw/, scripts/ and tests/ stay out of the deploy).
import { rmSync, mkdirSync, cpSync, copyFileSync, statSync, readdirSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
// clear contents in place — the dist directory node itself can be held open
// by Dropbox or stray shells on Windows; we never need to delete it
mkdirSync(DIST, { recursive: true });
for (const e of readdirSync(DIST)) {
  rmSync(join(DIST, e), { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
}

for (const f of ['index.html', 'engine.js']) copyFileSync(join(ROOT, f), join(DIST, f));
for (const d of ['data', 'vendor', 'assets']) cpSync(join(ROOT, d), join(DIST, d), { recursive: true });

let total = 0;
const walk = p => { for (const e of readdirSync(p, { withFileTypes: true })) {
  const fp = join(p, e.name);
  if (e.isDirectory()) walk(fp); else total += statSync(fp).size;
} };
walk(DIST);
console.log(`dist ready: ${(total / 1024 / 1024).toFixed(2)} MB`);
