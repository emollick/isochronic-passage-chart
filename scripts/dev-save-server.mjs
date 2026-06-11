// dev-save-server.mjs — temporary receiver: POST /og.jpg or /favicon.png
// writes the raw body into assets/. Dev-time only; never deploy.
import http from 'http';
import { writeFileSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const ASSETS = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets');
mkdirSync(ASSETS, { recursive: true });
const ALLOW = new Set(['og.jpg', 'favicon.png']);

http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  if (req.method === 'OPTIONS') { res.end(); return; }
  const name = req.url.replace(/^\//, '');
  if (req.method !== 'POST' || !ALLOW.has(name)) { res.statusCode = 404; res.end('no'); return; }
  const chunks = [];
  req.on('data', c => chunks.push(c));
  req.on('end', () => {
    const buf = Buffer.concat(chunks);
    writeFileSync(join(ASSETS, name), buf);
    console.log(`saved ${name} (${buf.length} bytes)`);
    res.end('ok');
  });
}).listen(8899, () => console.log('save server on 8899'));
