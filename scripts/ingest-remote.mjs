// ingest-remote.mjs — extract the workflow's verified remote-travel dataset
// from the task output file into raw/fresh/remote.json.
import { readFileSync, writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = process.argv[2];
const wrapper = JSON.parse(readFileSync(src, 'utf8'));
const data = typeof wrapper.result === 'string' ? JSON.parse(wrapper.result) : (wrapper.result ?? wrapper);

const regions = Object.keys(data);
for (const r of regions) {
  const d = data[r];
  console.log(`${r}: ${d.routes?.length ?? 0} routes, ${d.places?.length ?? 0} places, ${d.corridors?.length ?? 0} corridors, ${d.shipRoutes?.length ?? 0} ships, ${d.sources?.length ?? 0} sources`);
  for (const rt of d.routes || []) if (rt.status === 'suspended') console.log(`  suspended route: ${rt.from}-${rt.to} (${rt.carrier ?? ''})`);
}
writeFileSync(join(ROOT, 'raw', 'fresh', 'remote.json'), JSON.stringify(data, null, 1));
console.log('written raw/fresh/remote.json');

// quick visibility into the bits I integrate by hand
const isl = data['remote-islands'] || {};
console.log('\nSHIP ROUTES:', JSON.stringify(isl.shipRoutes ?? [], null, 1));
const flagged = [];
for (const r of regions) for (const p of (data[r].places || [])) {
  if (/suspend|no scheduled|not.*operat|closed/i.test(p.notes || '')) flagged.push(`${p.name} [${p.iata ?? '-'}]: ${(p.notes || '').slice(0, 140)}`);
}
console.log('\nPLACES FLAGGED (possible service suspensions):');
for (const f of flagged) console.log(' -', f);
