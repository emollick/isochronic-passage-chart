# Isochronic Passage Chart for Travellers — 2026

An interactive successor to the 1881 *Isochronic Passage Chart for
Travellers*: a world map of door-to-door travel time from a chosen origin city,
drawn as a hand-tinted Victorian lithograph and computed from real 2026 data.

**Run it:** open `index.html` in a browser, or serve the folder
(`python -m http.server 8763`) and open `http://localhost:8763`.
No build step; works offline (d3 is vendored; Google Fonts degrade gracefully).

**Live:** https://isochronic-passage-chart.netlify.app

**Deploy (Netlify):** `node scripts/make-dist.mjs` assembles `dist/` (runtime
files only — `index.html`, `engine.js`, `data/`, `vendor/`, `assets/`; the
research `raw/` stays out). `netlify.toml` publishes `dist/`, so connecting the
repo deploys on push. The helper scripts under `scripts/` (which read your own
Netlify CLI token from the local config and take the target site id as an
argument) drive an API zip-deploy — used because the CLI mis-resolved the
publish directory on Windows; note that .NET's `CreateFromDirectory` writes
backslash zip entries Netlify can't serve, so `scripts/make-zip.ps1` rewrites
them with forward slashes. Set your own domain in the two `og:image` /
`og:url` URLs in `index.html` before sharing.

## What it does

- Ten origin cities: New York, Philadelphia, London, Paris, Tokyo, Singapore,
  Los Angeles, Sydney, Dubai, São Paulo. Tabs along the top; `#london` etc. in
  the URL hash.
- Hand-tinted wash bands: within 1 / 2 / 4 / 8 / 12 / 18 / 24 / 36 / 48 hours /
  beyond. Bare paper = no through passage (as Galton left his poles).
- Hover anywhere for the computed journey and its legs — researched airport
  access, check-in, real scheduled block time (or a calibrated estimate, marked
  °), connection, arrival processing, rail, then road.
- A final tab, **The original, 1881**, shows Galton's actual plate (Princeton
  University Library scan, public domain) mounted beside the modern plates —
  flip between 1881 and 2026 to see 40 days become 40 hours. (A redrawn
  reconstruction shipped in earlier editions and was retired: the genuine
  article does the job better.)
- "On the construction of this chart" (footer) opens the full methodology and
  every source.

## What's real

- 2,202 researched nonstop routes from the ten cities' airports; 819 with real
  scheduled block times (June 2026). The rest and all connecting legs use a
  two-segment fit calibrated on those times (<3,500 km: ~46 min + 762 km/h;
  beyond: ~94 min + 911 km/h), padded by the fit's error so an estimate never
  undercuts a published schedule on a parallel corridor (LGA–MDW cannot beat
  the LGA–ORD timetable on fitted minutes).
- 3,275 scheduled-service airports (OurAirports), 60 connection hubs with
  per-hub realistic connect times, plus a national-gateway rule: any reached
  tier-1 airport can make one onward domestic connection (Algiers→Tamanrasset,
  Moscow→Yakutsk, Kinshasa→Kisangani), and researched remote legs chain
  onward. Overseas territories connect as quasi-domestic networks of their
  sovereign (Oslo–Longyearbyen, Copenhagen–Nuuk, New York–San Juan).
- 82 workflow-researched remote air legs with real scheduled times (verified
  by adversarial cross-check): Moscow's domestic network — reached from the
  west only via Istanbul/Gulf, per 2026 airspace closures — Norilsk,
  Petropavlovsk, Anadyr, St Helena, Resolute, Iquitos, the PNG highlands…
  Agadez and Goma excluded (no scheduled service, researched). Tristan da
  Cunha and Pitcairn go by their real ships (MFV Edinburgh, 6 days from Cape
  Town; MV Silver Supporter, 2 days from Mangareva).
- Researched city-centre→airport access for every origin airport; check-in
  90/150 min dom/intl; arrival 25/60 min (CBP, Schengen, Changi, Gulf data).
- Rail, two layers. Origin corridors from the fastest published timetables
  (Acela, Eurostar + TGV through-routes, Shinkansen, NSW TrainLink, KTM ETS) —
  and a researched global rail-network graph (162 stations, 175 timetabled
  links: European HSR,
  China's G-trains, KTX/THSR, the Trans-Siberian, India's Rajdhani/Vande
  Bharat, Haramain, VIA Rail), so that having flown anywhere, the journey
  continues by train: 50 min airport→station, 22 min per interchange, fastest
  regular service per link. Dubai and São Paulo genuinely have no intercity
  rail in June 2026, and the chart says so.
- Hover for the journey; click to pin the detail view — per-leg distance,
  scheduled-vs-estimated badge, and the carrier where researched. Flight
  numbers and departure times are deliberately not modeled.
- Three tintings of the same field (legend toggle): *washes* — the 1881
  hand-tints in hour bands; *relief* — travel time as hypsometric terrain
  with hill-shading from the time-field's gradient (lowlands near the
  origin, snow beyond sixty hours, airports as valleys, railways as
  passes); *midnight* — a modern editorial rendering, ink-dark world,
  luminous bands cooling from origin-gold to deep night blue, glowing key
  lines, grotesk typography.
- Country road speeds from the IMF mean-speed-score study (WP/22/95), terrain
  provinces near walking pace after Weiss et al. 2018 (Nature), circuity ×1.3
  (Ballou et al. 2002), walking 4.8 km/h. Every point of land is reachable,
  as on the 1881 plate: where no road network exists (Greenland, Svalbard,
  the Canadian Arctic, the deep Sahara, the taiga) the ground is crossed at
  expedition pace and the journey card says so plainly. Fly-in towns are
  reached by their real air links; harbour towns render as tinted dots; the
  few places no aircraft serves (Tristan da Cunha, Pitcairn) go by their
  actual scheduled ships.

Known idealizations (also in the in-chart methodology): connections are assumed
well-timed ("it is supposed that... circumstances are favourable" — the 1881
chart's own caveat, retained verbatim), and modelled gateway spokes can be
generous where service is thin (Easter Island reads ~2 h fast).

## Structure

| path | purpose |
|---|---|
| `index.html` | the chart: rendering, UI, methodology page |
| `engine.js` | travel-time model (pure functions; Node-testable) |
| `data/*.js` | compiled datasets (airports, places, world, cities, model, sources) |
| `raw/`, `raw/fresh/` | research files with per-claim citations |
| `scripts/prep-data.mjs` | rebuilds `data/` from `raw/` |
| `tests/engine-test.mjs` | 38 sanity checks vs known real journeys |
| `DESIGN.md` | design document |

Rebuild data: `node scripts/prep-data.mjs` · Run tests: `node tests/engine-test.mjs`

## Data & licenses

- Airports: **OurAirports** — public domain.
- Place names & positions: **GeoNames** cities15000 — CC BY 4.0.
- Coastlines & boundaries: **Natural Earth** (via world-atlas) — public domain.
- Charting library: **D3** — ISC, vendored under `vendor/`.
- The 1881 plate (`assets/galton-1881.jpg`): Francis Galton's *Isochronic
  Passage Chart for Travellers* (Proc. R.G.S., 1881); Princeton University
  Library scan — out of copyright, public domain.
- Flight, rail, road and remote-access figures are compiled from published
  schedules and research with per-claim citations in `raw/` and the in-chart
  methodology page; they are best-effort and not guaranteed current.
