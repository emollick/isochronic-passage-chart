// cut-block.mjs <file> — removes the retired 1881-reconstruction builders
// (everything from the scan-classifier marker to the UI section header).
import { readFileSync, writeFileSync } from 'fs';
const p = process.argv[2];
let t = readFileSync(p, 'utf8');
const A = '// ---- 1881 from the plate itself';
const B = '/* ============================================================ UI: tabs, legend, select */';
const a = t.indexOf(A), b = t.indexOf(B);
if (a < 0 || b < 0 || b < a) { console.error('markers not found', a, b); process.exit(1); }
const removed = t.slice(a, b).split('\n').length;
t = t.slice(0, a) + t.slice(b);
writeFileSync(p, t);
console.log(`removed ${removed} lines between markers`);
