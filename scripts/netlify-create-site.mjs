// netlify-create-site.mjs <name> — creates a Netlify site via the API using
// the CLI's stored auth token. Prints {id, name, url, admin_url}.
import { readFileSync } from 'fs';
import { join } from 'path';

const name = process.argv[2];
const cfg = JSON.parse(readFileSync(join(process.env.APPDATA, 'netlify', 'Config', 'config.json'), 'utf8'));
const token = Object.values(cfg.users)[0].auth.token;

const res = await fetch('https://api.netlify.com/api/v1/sites', {
  method: 'POST',
  headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ name })
});
const j = await res.json();
if (!res.ok) { console.error('FAILED', res.status, JSON.stringify(j)); process.exit(1); }
console.log(JSON.stringify({ id: j.id, name: j.name, url: j.ssl_url || j.url, admin_url: j.admin_url }));
