// extract-railnet.mjs <agent-output-file> <dest-json> — pulls the last
// {"nodes":...} JSON object out of an agent transcript/result file.
import { readFileSync, writeFileSync } from 'fs';

const [src, dst] = process.argv.slice(2);
const txt = readFileSync(src, 'utf8');

// find the LAST '{"nodes":' and parse a balanced JSON object from there
const start = txt.lastIndexOf('{"nodes":');
if (start < 0) { console.error('no {"nodes": found'); process.exit(1); }
let depth = 0, end = -1, inStr = false, esc = false;
for (let i = start; i < txt.length; i++) {
  const ch = txt[i];
  if (esc) { esc = false; continue; }
  if (ch === '\\') { esc = true; continue; }
  if (ch === '"') { inStr = !inStr; continue; }
  if (inStr) continue;
  if (ch === '{') depth++;
  else if (ch === '}') { depth--; if (depth === 0) { end = i + 1; break; } }
}
if (end < 0) { console.error('unbalanced'); process.exit(1); }
const raw = txt.slice(start, end).replace(/\\n/g, '\n').replace(/\\"/g, '"');
let j;
try { j = JSON.parse(txt.slice(start, end)); }
catch { j = JSON.parse(raw); }   // transcript-escaped fallback
console.log(`nodes ${j.nodes.length}, edges ${j.edges.length}, sources ${(j.sources || []).length}`);
writeFileSync(dst, JSON.stringify(j, null, 1));
console.log('written', dst);
