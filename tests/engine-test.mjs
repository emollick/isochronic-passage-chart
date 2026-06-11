// engine-test.mjs — sanity checks: computed door-to-door times vs known reality.
// Run: node tests/engine-test.mjs
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const W = {};                                    // fake window
const load = f => new Function('window', readFileSync(join(ROOT, f), 'utf8'))(W);
load('data/airports.js');
load('data/cities.js');
load('data/model.js');
load('engine.js');
const E = W.ENGINE, AIR = W.ATLAS_AIRPORTS, MODEL = W.ATLAS_MODEL, CITIES = W.ATLAS_CITIES.cities;

const routeTable = E.buildRouteTable(CITIES);
const city = id => CITIES.find(c => c.id === id);
const seeds = {};
for (const c of CITIES) seeds[c.id] = E.airSeeds(c, routeTable, MODEL, AIR);

let pass = 0, fail = 0;
const check = (label, value, lo, hi) => {
  const ok = value >= lo && value <= hi;
  ok ? pass++ : fail++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}: ${E.fmtMin(value)}  (expect ${E.fmtMin(lo)}–${E.fmtMin(hi)})`);
};

// --- door-to-airport-exit times vs known journeys (generous reality bands) ---
check('NYC → London LHR', seeds.nyc.LHR.min, 9 * 60, 13 * 60);          // ~7h flight + access/checkin/arrival
check('NYC → Los Angeles LAX', seeds.nyc.LAX.min, 7.5 * 60, 11 * 60);
check('NYC → Tokyo HND', seeds.nyc.HND.min, 16 * 60, 20.5 * 60);
check('NYC → Singapore SIN', seeds.nyc.SIN.min, 21 * 60, 26 * 60);      // SQ24 ~18h40 block
check('NYC → Sydney SYD (1 stop)', seeds.nyc.SYD.min, 24 * 60, 32 * 60);
check('London → New York JFK', seeds.lon.JFK.min, 10 * 60, 13.5 * 60);
check('London → Perth PER (nonstop)', seeds.lon.PER.min, 19 * 60, 24 * 60);
check('Philadelphia → Singapore (via gateway)', seeds.phl.SIN.min, 23 * 60, 30 * 60);
check('Tokyo → Honolulu HNL', seeds.tyo.HNL.min, 9.5 * 60, 14 * 60);
check('Sydney → Santiago SCL', seeds.syd.SCL.min, 17 * 60, 22 * 60);
check('Dubai → Auckland AKL (nonstop)', seeds.dxb.AKL.min, 18.5 * 60, 23 * 60);
check('São Paulo → Lisbon LIS', seeds.sao.LIS.min, 12 * 60, 16 * 60);
check('LA → Papeete PPT', seeds.lax.PPT.min, 11 * 60, 15 * 60);

// remote places must be reachable via connections
check('NYC → Nadi NAN (Fiji, 1 stop)', seeds.nyc.NAN.min, 20 * 60, 30 * 60);
// Model idealizes gateway→tier-1 same-continent spokes (here GRU→IPC, which isn't
// flown; the real path is via SCL, ~26 h). Documented in methodology; bound sanity only.
check('London → Easter Island IPC (2 stop)', seeds.lon.IPC.min, 21 * 60, 40 * 60);
check('Tokyo → Reykjavik KEF', seeds.tyo.KEF.min, 16 * 60, 26 * 60);

// A real scheduled block must not lose to a distance-fit estimate of a parallel
// corridor: LGA→ORD is researched (150 min); LGA→MDW is modelled. With the
// half-RMSE estimate pad, O'Hare must be the cheaper seed.
if (seeds.nyc.ORD.min < seeds.nyc.MDW.min) { pass++; console.log(`ok   NYC: ORD seed (${E.fmtMin(seeds.nyc.ORD.min)}) beats modelled MDW (${E.fmtMin(seeds.nyc.MDW.min)})`); }
else { fail++; console.log(`FAIL NYC: modelled MDW ${E.fmtMin(seeds.nyc.MDW.min)} undercuts real ORD ${E.fmtMin(seeds.nyc.ORD.min)}`); }

// estimates are padded above the raw fit line
{
  const raw = MODEL.aviation.fit.short.a + MODEL.aviation.fit.short.b * 1180;
  const padded = E.blockFit(MODEL.aviation.fit, 1180);
  if (padded > raw + 5) { pass++; console.log(`ok   estimate pad: fit(1180km) ${Math.round(raw)} → ${Math.round(padded)} min`); }
  else { fail++; console.log(`FAIL estimate pad missing: ${raw} vs ${padded}`); }
}

// Overseas territories count as their sovereign for network rules:
// Oslo–Longyearbyen (SJ→NO) must make Svalbard reachable from London.
check('London → Longyearbyen LYR (via OSL)', seeds.lon.LYR ? seeds.lon.LYR.min : Infinity, 6 * 60, 14 * 60);

// National-gateway onward hops: remote airports reachable through their
// country's tier-1 gateway, not by week-long drives.
check('London → Tamanrasset TMR (Sahara, via ALG)', seeds.lon.TMR ? seeds.lon.TMR.min : Infinity, 9 * 60, 20 * 60);
check('NYC → Yakutsk YKS (via Moscow gateway)', seeds.nyc.YKS ? seeds.nyc.YKS.min : Infinity, 16 * 60, 40 * 60);
check('London → Kisangani FKI (via Kinshasa)', seeds.lon.FKI ? seeds.lon.FKI.min : Infinity, 14 * 60, 30 * 60);

// Researched remote legs + 2026 geopolitics: Moscow only via Istanbul/Gulf
// (researched blocks), never a fictional EU spoke.
check('London → Moscow SVO (via IST/DXB, researched)', seeds.lon.SVO ? seeds.lon.SVO.min : Infinity, 10 * 60, 16 * 60);
check('NYC → St Petersburg LED (sanctions routing)', seeds.nyc.LED ? seeds.nyc.LED.min : Infinity, 18 * 60, 28 * 60);
// Workflow-verified service suspensions are respected; Ukrainian airspace closed.
if (!seeds.lon.AJY && !seeds.lon.GOM && !seeds.lon.KBP && !seeds.lon.IEV) { pass++; console.log('ok   Agadez, Goma & Ukrainian airports excluded (closed/no service)'); }
else { fail++; console.log('FAIL suspended airports still seeded'); }
// The ends of the earth go by their actual ships.
check('NYC → Tristan da Cunha (EWR–CPT + MFV Edinburgh)', seeds.nyc['~tristan'] ? seeds.nyc['~tristan'].min : Infinity, 6 * 1440, 9 * 1440);
check('LA → Pitcairn (PPT + Mangareva + Silver Supporter)', seeds.lax['~pitcairn'] ? seeds.lax['~pitcairn'].min : Infinity, 2.4 * 1440, 4.5 * 1440);
check('London → St Helena HLE (researched JNB leg)', seeds.lon.HLE ? seeds.lon.HLE.min : Infinity, 18 * 60, 28 * 60);

// nonstop beats absurd routing: JFK-LHR must be the real block, not modelled detour
const lhr = seeds.nyc.LHR;
const flyLegs = lhr.legs.filter(l => l.k === 'fly');
if (flyLegs.length === 1 && !flyLegs[0].est) { pass++; console.log('ok   NYC→LHR uses the real nonstop'); }
else { fail++; console.log('FAIL NYC→LHR legs:', JSON.stringify(lhr.legs)); }

// --- rail seeds ---
const lonRail = E.railSeeds(city('lon'));
const paris = lonRail.find(s => s.legs.some(l => /Paris/.test(l.label)));
check('London → Paris by Eurostar (door to St-Lazare-ish)', paris.min, 2.4 * 60, 3.4 * 60);
const tyoRail = E.railSeeds(city('tyo'));
const osaka = tyoRail.find(s => s.legs.some(l => /Osaka/.test(l.label)));
check('Tokyo → Shin-Osaka by Nozomi (door to station)', osaka.min, 2.5 * 60, 3.4 * 60);

// --- rail network graph: synthetic 3-node net ---
{
  const net = {
    nodes: [
      { id: 'hubcity', city: 'Hubcity', lat: 50, lon: 10, airports: ['XXA'] },
      { id: 'midtown', city: 'Midtown', lat: 50.5, lon: 11, airports: [] },
      { id: 'endville', city: 'Endville', lat: 51, lon: 12, airports: [] }
    ],
    edges: [
      { a: 'hubcity', b: 'midtown', min: 60, service: 'test' },
      { a: 'midtown', b: 'endville', min: 45, service: 'test' }
    ]
  };
  const fakeOut = { XXA: { min: 600, legs: [{ k: 'fly', label: 'ZZZ → XXA', min: 500 }] } };
  const fakeAir = { XXA: { la: 50, lo: 10, cc: 'DE', co: 'EU', t: 1 } };
  const seeds = E.railNetSeeds(fakeOut, net, fakeAir, null);
  const mid = seeds.find(s => /Midtown/.test(s.name));
  const end = seeds.find(s => /Endville/.test(s.name));
  // 600 + 50 station transfer + 22 dwell + 60 = 732; + 22 + 45 = 799
  check('railnet: one hop', mid ? mid.min : Infinity, 720, 745);
  check('railnet: two hops chain', end ? end.min : Infinity, 785, 815);
  const hasRailLeg = end && end.legs.some(l => l.k === 'rail');
  if (hasRailLeg) { pass++; console.log('ok   railnet: legs carry a rail entry'); }
  else { fail++; console.log('FAIL railnet: no rail leg in', end && JSON.stringify(end.legs)); }
}

// --- rail network with real data: Suzhou has no airport; from NYC it should
// be reached by HSR out of Shanghai, a couple of hours past the PVG arrival ---
if (MODEL.railNet) {
  const rseeds = E.railNetSeeds(seeds.nyc, MODEL.railNet, AIR, null);
  const suzhou = rseeds.find(s => /Suzhou/.test(s.name));
  check('NYC → Suzhou (HSR from Shanghai)', suzhou ? suzhou.min : Infinity,
    (seeds.nyc.PVG ? seeds.nyc.PVG.min : 0) + 60, (seeds.nyc.PVG ? seeds.nyc.PVG.min : 1e9) + 4 * 60);
  const hasRail = suzhou && suzhou.legs.some(l => l.k === 'rail');
  if (hasRail) { pass++; console.log('ok   Suzhou journey carries a rail leg'); }
  else { fail++; console.log('FAIL Suzhou journey has no rail leg'); }

  // From NYC, the TGV out of Paris must survive as Lyon's seed and be at
  // parity with the modelled CDG→LYS spoke. The rail seed lands at the city
  // centre while the air seed still owes the 25 km airport egress, so the
  // grid shows the TGV for Lyon itself — which is how people actually go.
  const lyon = rseeds.find(s => /^Lyon \(by rail\)/.test(s.name));
  const lyonFly = seeds.nyc.LYS ? seeds.nyc.LYS.min + 12 : Infinity;
  if (lyon && lyon.min <= lyonFly + 25) { pass++; console.log(`ok   NYC → Lyon TGV at parity: rail ${E.fmtMin(lyon.min)} vs air-spoke ${E.fmtMin(lyonFly)} + egress`); }
  else { fail++; console.log(`FAIL NYC → Lyon: rail ${lyon && E.fmtMin(lyon.min)}, fly ${E.fmtMin(lyonFly)}`); }
}

// --- Dijkstra on a synthetic grid: 100 km/h everywhere, one seed ---
{
  const Wg = 80, Hg = 40, cell = 0.25;
  const speed = new Float32Array(Wg * Hg).fill(100);
  const { time } = E.gridDijkstra({
    W: Wg, H: Hg, latTop: 5, cellDeg: cell, speed,
    seeds: [{ lat: 0.125, lon: -170, min: 0 }], circuity: 1.3, walkKmh: 4.8
  });
  // 10 cells east at the equator ≈ 278 km road ≈ 217 min at 100 km/h with circuity 1.3
  const r = Math.floor((5 - 0.125) / cell), c0 = Math.floor((-170 + 180) / cell);
  const t10 = time[r * Wg + c0 + 10];
  check('grid: 278 km at 100 km/h ×1.3', t10, 195, 240);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
