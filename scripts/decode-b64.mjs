// decode-b64.mjs <src-text-file> <dst-binary> — strips optional quotes, decodes base64.
import { readFileSync, writeFileSync } from 'fs';
const [src, dst] = process.argv.slice(2);
let t = readFileSync(src, 'utf8').trim();
if (t.startsWith('"')) t = t.slice(1, -1);
const buf = Buffer.from(t, 'base64');
writeFileSync(dst, buf);
console.log(dst, buf.length, 'bytes');
