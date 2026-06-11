// engine.js — the travel-time model. Pure functions, no DOM.
// Loaded by index.html; importable in Node for tests (see tests/engine-test.mjs).
(function (global) {
  'use strict';
  const R = 6371;
  const rad = d => d * Math.PI / 180;

  function havKm(la1, lo1, la2, lo2) {
    const p = Math.sin(rad(la2 - la1) / 2) ** 2 +
      Math.cos(rad(la1)) * Math.cos(rad(la2)) * Math.sin(rad(lo2 - lo1) / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(p));
  }

  // Two-segment linear fit of scheduled block time vs great-circle distance,
  // calibrated in prep-data.mjs on 800+ researched block times. Estimates are
  // padded — the full short-haul RMSE (~24 min; short blocks at busy airports
  // sit systematically above the fit line) and half the long-haul RMSE
  // (~27 min) — so a modelled route never undercuts a real published schedule
  // on a parallel corridor (e.g. LGA→MDW vs LGA→ORD).
  function blockFit(fit, km) {
    const f = km < fit.split ? fit.short : fit.long;
    return f.a + f.b * km + (f.rmse || 0) * (km < fit.split ? 1.0 : 0.5);
  }

  // Overseas territories carry their own ISO codes in the airport data but are
  // served as quasi-domestic networks of their sovereign (Oslo–Longyearbyen,
  // Copenhagen–Nuuk, New York–San Juan, Paris–Papeete…).
  // (St Helena, the Falklands and St-Pierre are deliberately NOT mapped: their
  // real service runs via Johannesburg / Santiago / Newfoundland — researched
  // legs — not via their sovereign's home network.)
  const TERRITORY_PARENT = {
    SJ:'NO', GL:'DK', FO:'DK', PR:'US', VI:'US', GU:'US', AS:'US', MP:'US',
    GF:'FR', GP:'FR', MQ:'FR', RE:'FR', YT:'FR', NC:'FR', PF:'FR', BL:'FR',
    MF:'FR', WF:'FR', GI:'GB', BM:'GB', KY:'GB', TC:'GB',
    VG:'GB', AI:'GB', MS:'GB', CK:'NZ', NU:'NZ', TK:'NZ', NF:'AU',
    CX:'AU', CC:'AU', AW:'NL', CW:'NL', SX:'NL', BQ:'NL'
  };

  function fmtMin(m) {
    if (m == null || !isFinite(m)) return '—';
    const h = Math.floor(m / 60), mm = Math.round(m % 60);
    if (h === 0) return `${mm} min`;
    if (h >= 96) return `${(m / 1440).toFixed(1)} days`;
    return mm ? `${h} h ${String(mm).padStart(2, '0')}` : `${h} h`;
  }

  // Merge every origin package's researched routes into one per-airport table,
  // so e.g. Philadelphia can use JFK's researched network via ground access.
  function buildRouteTable(cities) {
    const t = {};
    for (const c of cities) for (const ap of c.airports) {
      if (!t[ap.iata]) t[ap.iata] = {};
      for (const r of ap.routes) {
        const prev = t[ap.iata][r.to];
        if (!prev || (prev.min == null && r.min != null)) t[ap.iata][r.to] = { min: r.min, src: r.src };
      }
    }
    return t;
  }

  // For one origin city: best door-to-airport-arrival time for EVERY scheduled
  // airport in the world, via nonstop / one-stop / two-stop itineraries.
  function airSeeds(city, routeTable, model, airports) {
    const av = model.aviation;
    const buf = av.buffers;
    const hubSet = {};
    for (const h of av.hubs) if (airports[h.iata]) hubSet[h.iata] = h.connectMin;
    const ccOf = iata => { const c = airports[iata].cc; return TERRITORY_PARENT[c] || c; };
    const originCC = city.airports[0] ? ccOf(city.airports[0].iata) : '';

    const isDom = (a, b) => ccOf(a) === ccOf(b);
    const block = (a, b) => {
      const r = routeTable[a]?.[b];
      if (r && r.min != null) return { min: r.min, est: false, carrier: null };
      const hr = av.hubRoutes && (av.hubRoutes[a + '-' + b] ?? av.hubRoutes[b + '-' + a]);
      if (hr != null) return { min: hr.m ?? hr, est: false, carrier: hr.c || null };  // researched remote spoke
      return { min: blockFit(av.fit, havKm(airports[a].la, airports[a].lo, airports[b].la, airports[b].lo)), est: true, carrier: null };
    };
    const flyLeg = (a, b2, bk) => ({ k: 'fly', label: `${a} → ${b2}`, min: bk.min, est: bk.est, a, b: b2, carrier: bk.carrier });

    // Departure legs from the city for each of its airports.
    const deps = [];
    for (const ap of city.airports) {
      const A = airports[ap.iata];
      if (!A) continue;
      const accessLabel = (ap.access && ap.access.length)
        ? ap.access.reduce((m, x) => x.min < m.min ? x : m).label
        : `to ${ap.iata}`;
      deps.push({ iata: ap.iata, accessMin: ap.accessMin, accessLabel });
    }

    // Stage 1: best "ready to depart onward" time at every hub (arrival + connection).
    // Covers nonstop-to-hub and one-stop-to-hub chains.
    const atHub = {}; // iata -> {min, legs}
    for (const dep of deps) {
      const A = dep.iata;
      const direct = routeTable[A] || {};
      for (const H of Object.keys(hubSet)) {
        if (!(H in direct) || H === A) continue;
        const b = block(A, H);
        const checkin = isDom(A, H) ? buf.checkinDomMin : buf.checkinIntlMin;
        const t = dep.accessMin + checkin + b.min + hubSet[H];
        if (!atHub[H] || t < atHub[H].min) {
          atHub[H] = {
            min: t, legs: [
              { k: 'access', label: dep.accessLabel, min: dep.accessMin },
              { k: 'checkin', label: `check-in at ${A}`, min: checkin },
              flyLeg(A, H, b),
              { k: 'connect', label: `connexion at ${H}`, min: hubSet[H] }
            ]
          };
        }
      }
    }
    // one-stop chains to a farther hub
    const hubKeys = Object.keys(hubSet);
    for (const H1 of hubKeys) {
      if (!atHub[H1]) continue;
      for (const H2 of hubKeys) {
        if (H1 === H2) continue;
        const b = block(H1, H2);
        const t = atHub[H1].min + b.min + hubSet[H2];
        if (!atHub[H2] || t < atHub[H2].min) {
          atHub[H2] = {
            min: t, legs: [...atHub[H1].legs,
              flyLeg(H1, H2, b),
              { k: 'connect', label: `connexion at ${H2}`, min: hubSet[H2] }]
          };
        }
      }
    }

    // Stage 2: best at-gate arrival time at every airport (no arrival overhead yet).
    const gate = {}; // iata -> {min, legs}
    const consider = (D, t, legs) => {
      if (!gate[D] || t < gate[D].min) gate[D] = { min: t, legs };
    };
    // Final modelled leg from a hub: always to another hub; domestically (incl.
    // sovereign↔territory) to any airport; internationally only to tier-1
    // airports within the continent — keeps the model from inventing
    // international spokes to small fields.
    const allowedFinal = (H, D) => {
      const a = airports[H], d = airports[D];
      if (D in hubSet) return true;
      // modelled legs are capped at 5,500 km even domestically — beyond that,
      // only researched routes count (kills fictional metropole long-hauls)
      if (ccOf(H) === ccOf(D)) return havKm(a.la, a.lo, d.la, d.lo) <= 5500;
      // 2026: no modelled western spokes into Russia/Belarus (airspace closures);
      // researched legs (Istanbul/Gulf) and domestic gateway hops only.
      const cD = ccOf(D);
      if (cD === 'RU' || cD === 'BY') return false;
      return a.co === d.co && d.t === 1 && havKm(a.la, a.lo, d.la, d.lo) <= 5500;
    };

    for (const D of Object.keys(airports)) {
      // nonstop
      for (const dep of deps) {
        const A = dep.iata;
        if (A === D) continue;
        const r = routeTable[A]?.[D];
        if (!r) continue;
        const b = block(A, D);
        const checkin = isDom(A, D) ? buf.checkinDomMin : buf.checkinIntlMin;
        consider(D, dep.accessMin + checkin + b.min, [
          { k: 'access', label: dep.accessLabel, min: dep.accessMin },
          { k: 'checkin', label: `check-in at ${A}`, min: checkin },
          flyLeg(A, D, b)
        ]);
      }
      // via hubs
      for (const H of hubKeys) {
        if (!atHub[H] || H === D) continue;
        if (!allowedFinal(H, D)) continue;
        const b = block(H, D);
        consider(D, atHub[H].min + b.min,
          [...atHub[H].legs, flyLeg(H, D, b)]);
      }
    }

    // Stage 3: national-gateway onward hop — any reached tier-1 airport can make
    // one further domestic (sovereign-aware) connection. This is how Algiers
    // reaches Tamanrasset, Kinshasa reaches Kisangani, Moscow reaches Yakutsk.
    const byCC = {};
    for (const D of Object.keys(airports)) {
      const c = ccOf(D);
      (byCC[c] || (byCC[c] = [])).push(D);
    }
    const gatewayPass = () => {
      const gateKeys1 = Object.keys(gate).filter(G => airports[G].t === 1);
      for (const G of gateKeys1) {
        const base = gate[G];
        const conn = hubSet[G] || 75;
        const gA = airports[G];
        for (const D of (byCC[ccOf(G)] || [])) {
          if (D === G) continue;
          const b = block(G, D);
          // modelled (unresearched) domestic hops capped at 5,500 km
          if (b.est && havKm(gA.la, gA.lo, airports[D].la, airports[D].lo) > 5500) continue;
          consider(D, base.min + conn + b.min,
            [...base.legs, { k: 'connect', label: `connexion at ${G}`, min: conn },
              flyLeg(G, D, b)]);
        }
      }
    };

    // Stage 4: researched remote legs chain (Yakutsk → Tiksi after Moscow → Yakutsk).
    const hubRouteList = Object.entries(av.hubRoutes || {});
    const researchedPass = () => {
      for (let pass = 0; pass < 3 && hubRouteList.length; pass++) {
        let changed = false;
        for (const [key, val] of hubRouteList) {
          const [A, B] = key.split('-');
          if (!airports[A] || !airports[B]) continue;
          const min = val.m ?? val, carrier = val.c || null;
          for (const [x, y] of [[A, B], [B, A]]) {
            if (!gate[x]) continue;
            const conn = hubSet[x] || 75;
            const t = gate[x].min + conn + min;
            if (!gate[y] || t < gate[y].min) {
              gate[y] = { min: t, legs: [...gate[x].legs,
                { k: 'connect', label: `connexion at ${x}`, min: conn },
                { k: 'fly', label: `${x} → ${y}`, min, est: false, a: x, b: y, carrier }] };
              changed = true;
            }
          }
        }
        if (!changed) break;
      }
    };

    // Interleave: gateways unlock researched chains (Istanbul → Moscow) and
    // researched chains unlock gateways (Moscow → St Petersburg).
    gatewayPass();
    researchedPass();
    gatewayPass();
    researchedPass();

    // Finalise: arrival overhead at the destination.
    const out = {};
    for (const [D, g] of Object.entries(gate)) {
      const dIntl = ccOf(D) !== originCC;
      const arrive = dIntl ? buf.arriveIntlMin : buf.arriveDomMin;
      out[D] = { min: g.min + arrive, legs: [...g.legs,
        { k: 'arrive', label: dIntl ? 'arrival, immigration & baggage' : 'arrival & baggage', min: arrive }] };
    }
    // Don't fly to an airport you start from.
    for (const dep of deps) delete out[dep.iata];
    // Researched as having no scheduled service despite stale data flags.
    for (const s of (av.suspended || [])) delete out[s];
    if (av.suspendedCC && av.suspendedCC.length) {
      const sset = new Set(av.suspendedCC);
      for (const X of Object.keys(out)) if (sset.has(airports[X].cc)) delete out[X];
    }

    // Scheduled sea passages to the few inhabited places no aircraft serves
    // (Tristan da Cunha, Pitcairn…). Pseudo-key '~name'; carries its own coords.
    for (const sr of (av.seaRoutes || [])) {
      const g = out[sr.gateway];
      if (!g) continue;
      out['~' + sr.key] = {
        min: g.min + 120 + sr.days * 1440,    // 2 h port transfer + passage
        lat: sr.lat, lon: sr.lon, place: sr.name,
        legs: [...g.legs, { k: 'ship', label: `${sr.ship} to ${sr.name}`, min: sr.days * 1440 }]
      };
    }
    return out;
  }

  // Rail-network relaxation: after flying, ride the researched rail graph
  // onward (TGV from CDG, Chinese HSR from PVG, the Trans-Siberian…).
  // out: airSeeds result; net: {nodes:[{id,city,lat,lon,airports[]}], edges:[{a,b,min}]}
  // originSeed: {lat, lon, min} for the origin city itself (or null).
  function railNetSeeds(out, net, airports, originSeed) {
    if (!net || !net.nodes || !net.nodes.length) return [];
    const XFER = 50;     // airport kerb → station, city transfer included
    const DWELL = 22;    // boarding/dwell per train taken
    const N = net.nodes.length;
    const idx = new Map(net.nodes.map((n, i) => [n.id, i]));
    const time = new Float64Array(N).fill(Infinity);
    const from = new Int32Array(N).fill(-1);
    const base = new Array(N);                 // {min, legs} the chain started from
    net.nodes.forEach((n, i) => {
      for (const ap of (n.airports || [])) {
        const o = out[ap];
        if (!o) continue;
        const t = o.min + XFER;
        if (t < time[i]) {
          time[i] = t; from[i] = -1;
          base[i] = { min: o.min, legs: [...o.legs, { k: 'connect', label: `to the station, ${n.city}`, min: XFER }] };
        }
      }
      if (originSeed && havKm(n.lat, n.lon, originSeed.lat, originSeed.lon) < 30) {
        const t = originSeed.min;
        if (t < time[i]) { time[i] = t; from[i] = -1; base[i] = { min: originSeed.min, legs: originSeed.legs || [] }; }
      }
    });
    const adj = Array.from({ length: N }, () => []);
    for (const e of net.edges) {
      const a = idx.get(e.a), b = idx.get(e.b);
      if (a == null || b == null || !(e.min > 0)) continue;
      adj[a].push([b, e.min]); adj[b].push([a, e.min]);
    }
    const done = new Uint8Array(N);
    for (;;) {
      let u = -1, best = Infinity;
      for (let i = 0; i < N; i++) if (!done[i] && time[i] < best) { best = time[i]; u = i; }
      if (u < 0) break;
      done[u] = 1;
      for (const [v, m] of adj[u]) {
        const t = time[u] + DWELL + m;
        if (t < time[v]) { time[v] = t; from[v] = u; base[v] = base[u]; }
      }
    }
    const seeds = [];
    net.nodes.forEach((n, i) => {
      if (!isFinite(time[i]) || from[i] < 0) return;        // unreached, or no rail ridden
      // skip when flying straight to this node's own airport is clearly better.
      // If that air itinerary ends on an ESTIMATED leg, the firm rail timetable
      // keeps ties within the estimate's error band (~25 min): a published
      // TGV time should not lose to a fitted guess by two minutes.
      let bestown = Infinity, bestownEst = false;
      for (const ap of (n.airports || [])) {
        const o = out[ap];
        if (!o) continue;
        const m = o.min + 12;
        if (m < bestown) {
          bestown = m;
          const lastFly = [...o.legs].reverse().find(l => l.k === 'fly');
          bestownEst = !!(lastFly && lastFly.est);
        }
      }
      if (bestown < time[i] - (bestownEst ? 25 : 1)) return;
      const chain = [];
      for (let c = i; c >= 0; c = from[c]) chain.push(net.nodes[c].city);
      chain.reverse();
      const railMin = time[i] - base[i].min - (base[i].legs.length && base[i].legs[base[i].legs.length - 1].k === 'connect' ? XFER : 0);
      const via = chain.length > 2 ? ` via ${chain.slice(0, -1).join(' – ')}` : ` from ${chain[0]}`;
      seeds.push({
        lat: n.lat, lon: n.lon, min: time[i], kind: 'railnet', name: `${n.city} (by rail)`,
        legs: [...base[i].legs, { k: 'rail', label: `by rail to ${n.city}${via}`, min: railMin }]
      });
    });
    return seeds;
  }

  function railSeeds(city) {
    const out = [];
    if (!city.rail || !city.rail.routes) return out;
    const buffer = 25;
    for (const r of city.rail.routes) {
      out.push({
        lat: r.lat, lon: r.lon,
        min: city.rail.accessMin + buffer + r.min,
        legs: [
          { k: 'access', label: `to ${city.rail.stationName.split('/')[0].trim()}`, min: city.rail.accessMin },
          { k: 'checkin', label: 'station buffer', min: buffer },
          { k: 'rail', label: `${r.service} to ${r.to}`, min: r.min, est: /est\./.test(r.service) }
        ]
      });
    }
    return out;
  }

  // Multi-source Dijkstra over the equirectangular grid.
  // speed[i] in km/h; 0 = impassable (sea). 8-neighbour moves, lat-corrected
  // distances, circuity factor, walking floor on any land cell.
  // Self-contained on purpose: index.html stringifies it into a Web Worker.
  function gridDijkstra(opt, onProgress) {
    const { W, H, latTop, cellDeg, speed, seeds, circuity, walkKmh } = opt;
    const N = W * H;
    const time = new Float32Array(N).fill(Infinity);
    const src = new Int32Array(N).fill(-1);
    const kmRow = 111.32 * cellDeg;                  // N-S step
    const cosLat = new Float32Array(H);
    for (let r = 0; r < H; r++) cosLat[r] = Math.max(0.05, Math.cos((latTop - (r + 0.5) * cellDeg) * Math.PI / 180));

    // binary min-heap of [key, idx] packed in two arrays, lazy deletion
    let hk = new Float64Array(1 << 16), hi = new Int32Array(1 << 16), hn = 0;
    const grow = () => { const k2 = new Float64Array(hk.length * 2), i2 = new Int32Array(hi.length * 2); k2.set(hk); i2.set(hi); hk = k2; hi = i2; };
    const push = (k, i) => {
      if (hn === hk.length) grow();
      let c = hn++; hk[c] = k; hi[c] = i;
      while (c > 0) { const p = (c - 1) >> 1; if (hk[p] <= hk[c]) break; const tk = hk[p]; hk[p] = hk[c]; hk[c] = tk; const ti = hi[p]; hi[p] = hi[c]; hi[c] = ti; c = p; }
    };
    const pop = () => {
      const k = hk[0], i = hi[0]; hn--;
      if (hn > 0) {
        hk[0] = hk[hn]; hi[0] = hi[hn];
        let c = 0;
        for (;;) {
          let l = c * 2 + 1, r2 = l + 1, m = c;
          if (l < hn && hk[l] < hk[m]) m = l;
          if (r2 < hn && hk[r2] < hk[m]) m = r2;
          if (m === c) break;
          const tk = hk[m]; hk[m] = hk[c]; hk[c] = tk; const ti = hi[m]; hi[m] = hi[c]; hi[c] = ti; c = m;
        }
      }
      return [k, i];
    };

    for (let s = 0; s < seeds.length; s++) {
      const sd = seeds[s];
      const r = Math.floor((latTop - sd.lat) / cellDeg), c = Math.floor((sd.lon + 180) / cellDeg);
      if (r < 0 || r >= H || c < 0 || c >= W) continue;
      const i = r * W + c;
      if (sd.min < time[i]) { time[i] = sd.min; src[i] = s; push(time[i], i); }
    }

    // No walking floor: terrain provinces below walking pace (ice, erg, taiga)
    // are deliberate — they encode terrain worse than a road-side walk.
    const effSpeed = i => {
      const v = speed[i];
      return v <= 0 ? 0 : v;
    };

    let pops = 0;
    while (hn > 0) {
      const [k, i] = pop();
      if (k > time[i]) continue;
      if (onProgress && (++pops & 0xFFFF) === 0) onProgress(pops / N);
      const r = (i / W) | 0, c = i % W;
      const kmCol = kmRow * cosLat[r];
      for (let dr = -1; dr <= 1; dr++) {
        const nr = r + dr;
        if (nr < 0 || nr >= H) continue;
        for (let dc = -1; dc <= 1; dc++) {
          if (!dr && !dc) continue;
          let nc = c + dc;
          if (nc < 0) nc += W; else if (nc >= W) nc -= W;   // wrap antimeridian
          const j = nr * W + nc;
          const sv = effSpeed(j);
          if (sv === 0) continue;
          const dist = Math.sqrt((dr * kmRow) ** 2 + (dc * kmCol) ** 2);
          const nt = k + dist * circuity / sv * 60;
          // assign first, push the Float32-rounded value so heap keys match exactly
          if (nt < time[j]) { time[j] = nt; src[j] = src[i]; push(time[j], j); }
        }
      }
    }
    return { time, src };
  }

  const api = { havKm, blockFit, fmtMin, buildRouteTable, airSeeds, railSeeds, railNetSeeds, gridDijkstra, TERRITORY_PARENT };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.ENGINE = api;
})(typeof window !== 'undefined' ? window : globalThis);
