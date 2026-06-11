// netlify-status.mjs <siteId> — show recent deploys and published state.
import { readFileSync } from 'fs';
import { join } from 'path';
const siteId = process.argv[2];
const cfg = JSON.parse(readFileSync(join(process.env.APPDATA, 'netlify', 'Config', 'config.json'), 'utf8'));
const token = Object.values(cfg.users)[0].auth.token;
const H = { Authorization: `Bearer ${token}` };
const site = await (await fetch(`https://api.netlify.com/api/v1/sites/${siteId}`, { headers: H })).json();
console.log('published_deploy:', site.published_deploy && site.published_deploy.id, site.published_deploy && site.published_deploy.state);
const deps = await (await fetch(`https://api.netlify.com/api/v1/sites/${siteId}/deploys?per_page=5`, { headers: H })).json();
for (const d of deps) console.log(d.id, d.state, d.error_message || '', `files:${d.file_count ?? '?'}`, d.deploy_ssl_url || '');
