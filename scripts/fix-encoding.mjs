// fix-encoding.mjs — targeted de-mojibake: replaces UTF-8-read-as-cp1252
// signatures only, leaving genuinely clean UTF-8 (from later edits) intact.
import { readFileSync, writeFileSync } from 'fs';

const p = process.argv[2];
let txt = readFileSync(p, 'utf8');

const PAIRS = [
  ['Ã—', '×'],                 // Ã—
  ['Ã©', 'é'],                 // Ã©
  ['Â°', '°'],                 // Â°
  ['Â·', '·'],                 // Â·
  ['Â¼', '¼'],                 // Â¼
  ['Â±', '±'],                 // Â±
  ['Â ', ' '],            // Â + nbsp
  ['â€”', '—'],           // â€”
  ['â€“', '–'],           // â€“
  ['â€™', '’'],           // â€™
  ['â€˜', '‘'],           // â€˜
  ['â€œ', '“'],           // â€œ
  ['â€', '”'],           // â€ + 0x9D control
  ['â€¦', '…'],           // â€¦
  ['â‰ˆ', '≈'],           // â‰ˆ
  ['â‰¤', '≤'],           // â‰¤
  ['â€š', '‚'],           // â€š
];
let total = 0;
for (const [bad, good] of PAIRS) {
  const n = txt.split(bad).length - 1;
  if (n) { txt = txt.split(bad).join(good); total += n; console.log(`${n.toString().padStart(4)} × ${JSON.stringify(bad)} → ${good}`); }
}
const leftovers = (txt.match(/[ÂÃ]\S|â[€‰]/g) || []);
console.log(`replaced ${total}; suspicious leftovers: ${leftovers.length}`, leftovers.slice(0, 10));
writeFileSync(p, txt);
console.log('written.');
