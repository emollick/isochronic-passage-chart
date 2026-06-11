// netlify-zip-deploy.mjs <siteId> <zipPath> — atomic ZIP deploy via the API,
// polls until the deploy is live. The reliable path; the CLI kept resolving
// the publish directory against netlify.toml and uploading nothing.
import { readFileSync } from 'fs';
import { join } from 'path';

const [siteId, zipPath] = process.argv.slice(2);
const cfg = JSON.parse(readFileSync(join(process.env.APPDATA, 'netlify', 'Config', 'config.json'), 'utf8'));
const token = Object.values(cfg.users)[0].auth.token;
const zip = readFileSync(zipPath);

const res = await fetch(`https://api.netlify.com/api/v1/sites/${siteId}/deploys`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/zip' },
  body: zip
});
const dep = await res.json();
if (!res.ok) { console.error('FAILED', res.status, JSON.stringify(dep)); process.exit(1); }
console.log('deploy', dep.id, dep.state);

for (let i = 0; i < 40; i++) {
  await new Promise(r => setTimeout(r, 3000));
  const d = await (await fetch(`https://api.netlify.com/api/v1/deploys/${dep.id}`, { headers: { Authorization: `Bearer ${token}` } })).json();
  console.log('state:', d.state);
  if (d.state === 'ready') { console.log('LIVE:', d.ssl_url); process.exit(0); }
  if (d.state === 'error') { console.error('ERROR:', d.error_message); process.exit(1); }
}
console.error('timed out polling');
process.exit(1);
