# Isochronic Passage Chart — 2026 (after Galton, 1881)

Interactive world map showing door-to-door travel time from a chosen origin city,
drawn in the visual language of Francis Galton's 1881 *Isochronic Passage Chart
for Travellers* (Proc. RGS Vol. 3, No. 11). One static page, no server, no build
step: `index.html` + `data/*.js` + vendored d3.

## What it shows

Pick one of 10 origin cities (New York, Philadelphia, London, Paris, Tokyo,
Singapore, Los Angeles, Sydney, Dubai, São Paulo). The map fills with
hand-tinted wash bands: within 1 h / 2 h / 4 h / 8 h / 12 h / 18 h / 24 h /
36 h / 48 h / beyond. Hover anywhere for the computed journey and its legs
(cab → check-in → flight(s) → arrival → drive, or rail, or pure driving).
An eleventh tab, **London 1881**, repaints the chart with Galton's actual
published bands (days, not hours) for direct comparison.

## Engine (client-side, ~1–2 s per city, cached)

1. **Grid**: 0.25° cells, lat 75°N–58°S. Land mask rasterized from Natural
   Earth 1:50m; country id from 1:110m; per-cell road speed = IMF WP/22/95
   mean-speed-score-derived country table, terrain-zone overrides
   (Sahara/Amazon/Siberia/etc. at near-walking pace, after Weiss et al. 2018),
   walking floor 4.8 km/h, circuity ×1.3 (Ballou et al. 2002).
2. **Air seeds**: for every scheduled-service airport (OurAirports, 3,275),
   arrival time = min over:
   - nonstop (researched route lists; real scheduled block times for 819
     routes, two-segment distance fit for the rest: <3500 km ≈ 46 min + 762 km/h,
     ≥3500 km ≈ 94 min + 911 km/h, fit on the researched times),
   - one stop via 58 researched hubs (per-hub realistic connection times),
   - two stops (gateway → hub → regional, same-continent ≤5500 km final leg).
   Departure = researched city-center→airport access + check-in 90 min dom /
   150 min intl. Arrival adds 25 min dom / 60 min intl (CBP/Schengen/Changi data).
3. **Rail seeds**: researched fastest timetable times (Acela, Eurostar+TGV
   through-routes, full Shinkansen, NSW XPT, KTM ETS…), station access + 25 min buffer.
4. **Dijkstra** over the grid from origin + all seeds → minutes raster →
   d3-contour band edges + per-pixel wash fill.

Honest-model notes (shown in the chart's methodology page): assumes well-timed
connections (Galton: "it is supposed that local preparations have been made and
that other circumstances are favourable"), no schedule/frequency waiting, no
visas/borders beyond standard processing, ferries excluded, Antarctica unserved.

## Design language (from the Princeton scan of the original)

- Cream laid paper, double-rule border with degree ticks, 20° graticule
  visible through tints.
- Wash palette anchored to the original's five hand tints — sage green, straw
  yellow, pale salmon, muted teal, sienna brown — extended to a 10-step ramp
  (green = near, brown = far; unreached = bare paper, like Galton's poles).
- Band edges as thin lithographic key lines; washes carry per-pixel noise so
  they read as hand-applied colour.
- Title block lower-left on the map face, exactly in the original's voice;
  legend strip below the bottom border ("Explanation of colours…"); engraver-
  style credit lines in the bottom margin.
- 2026 inversion of the original: Galton's seas were full of colour (steamers)
  and his land mostly brown; ours has green land nearly everywhere and bare
  seas. The comparison tab makes this the point of the piece.
- Hover readout as a marginal annotation card; "On the construction of this
  chart" opens a methodology overlay typeset like an RGS Proceedings page,
  with every source listed.

## Data files

| file | contents | source |
|---|---|---|
| data/airports.js | 3,275 scheduled-service airports | OurAirports (PD) |
| data/places.js | 4,059 city labels | GeoNames (CC BY 4.0) |
| data/world.js | land 50m, countries 110m | Natural Earth (PD) |
| data/cities.js | 10 origin packages: access, 2,202 nonstop routes, rail | research compilation, June 2026 |
| data/model.js | friction table, hubs, buffers, flight-time fit, Galton 1881 reconstruction | research compilation |

Raw research with full per-claim sources in `raw/` and `raw/fresh/`;
`scripts/prep-data.mjs` rebuilds `data/` from them.
