# Graph Report - solidmaps  (2026-12-08)

## Corpus Check
- 70 files · ~60,727 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 18 file(s) not represented in the graph (top: (none) 5, .xml 5, .log 3)

## Summary
- 670 nodes · 1097 edges · 45 communities (32 shown, 13 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 14 edges (avg confidence: 0.93)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `84af9c5f`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- types.ts
- index.ts
- package.json
- compilerOptions
- devDependencies
- compilerOptions
- manifest.json
- OpenLocationCode
- page.tsx
- SolidMap.tsx
- 0001_init.sql
- sw.js
- Runbook
- next.config.js
- tailwindcss
- pack-routewasm-tiles.mjs
- environment
- build_terrarium_dem.py
- scripts
- Zcode handover — SolidMaps → Google Play
- bridges.ts
- SolidMaps — full launch-readiness audit (2026-10-26)
- SolidMaps → Play Console runbook
- Roadmap
- solidmaps — product status
- SolidMaps monetisation plan (design, not yet wired) — 2026-10-25
- Play Store readiness — SolidMaps (2026-10-25)
- SolidMaps — Play Console listing package (paste-ready, ASCII-only)
- SolidMaps — map landscape, competitive position, blind spots, four-axis identity audit
- SolidMaps reuse strategy — the estate mapping platform (2026-10-25)
- SolidMaps ↔ TruckRoute mapping (2026-11-12)
- Domain audit — solidmap.app (2026-10-25)
- UI/UX upgrade plan — benchmark + shipped state (2026-10-25)
- 0003_driver_suggestions.sql
- ab-bridge-test.sh
- 0004_live.sql
- cutover.sh
- @types/react-dom@^19.0.2
- wrangler@^3.101.0
- deploy.sh

## God Nodes (most connected - your core abstractions)
1. `fetch()` - 23 edges
2. `Home()` - 19 edges
3. `fail()` - 19 edges
4. `react` - 17 edges
5. `scripts` - 16 edges
6. `compilerOptions` - 16 edges
7. `json()` - 16 edges
8. `SolidMap()` - 15 edges
9. `handleRoute()` - 13 edges
10. `Zcode handover — SolidMaps → Google Play` - 13 edges

## Surprising Connections (you probably didn't know these)
- `Module map (current home → target package)` --references--> `handleParking()`  [INFERRED]
  docs/reuse-strategy.md → worker/src/index.ts
- `Missing` --references--> `VehicleProfile`  [INFERRED]
  docs/truckroute-plan.md → shared/types.ts
- `Completed` --references--> `valhallaRoute()`  [INFERRED]
  docs/truckroute-plan.md → worker/src/index.ts
- `Missing` --references--> `handleRoute()`  [INFERRED]
  docs/truckroute-plan.md → worker/src/index.ts
- `Completed` --references--> `decodePolyline6()`  [INFERRED]
  docs/truckroute-plan.md → shared/routing.ts

## Import Cycles
- None detected.

## Communities (45 total, 13 thin omitted)

### Community 0 - "types.ts"
Cohesion: 0.05
Nodes (62): LocationInput(), LocationInputProps, MODES, RoutePlanner(), RoutePlannerProps, SolidMapProps, UpsellModal(), UpsellModalProps (+54 more)

### Community 1 - "index.ts"
Cohesion: 0.06
Nodes (84): parseValhallaTrip(), LiveTwinVehicleKind, ALLOWED_ORIGINS, allowedOrigin(), ApiError, authUser(), b64url(), bearingBetween() (+76 more)

### Community 2 - "package.json"
Cohesion: 0.14
Nodes (19): dependencies, leaflet@^1.9.4, maplibre-gl@^6.16.0, next@^15.1.6, open-location-code@^1.0.3, pmtiles@^4.5.0, react@^19.0.0, react-dom@^19.0.0 (+11 more)

### Community 3 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 4 - "devDependencies"
Cohesion: 0.12
Nodes (17): devDependencies, autoprefixer@^10.4.20, @cloudflare/workers-types@^4.20250109.0, postcss@^8.4.49, @types/geojson@^7946.0.14, @types/leaflet@^1.9.22, @types/node@^22.10.5, @types/react@^19.0.4 (+9 more)

### Community 5 - "compilerOptions"
Cohesion: 0.18
Nodes (10): compilerOptions, lib, module, moduleResolution, noEmit, skipLibCheck, strict, target (+2 more)

### Community 6 - "manifest.json"
Cohesion: 0.17
Nodes (11): background_color, description, display, icons, id, name, orientation, scope (+3 more)

### Community 7 - "OpenLocationCode"
Cohesion: 0.18
Nodes (3): open-location-code, CodeArea, OpenLocationCode

### Community 8 - "page.tsx"
Cohesion: 0.06
Nodes (46): metadata, RootLayout(), viewport, Home(), SolidMap, ActiveNavigation(), projectOnRoute(), speak() (+38 more)

### Community 9 - "SolidMap.tsx"
Cohesion: 0.14
Nodes (19): add3DBuildings(), baseStyle(), drawLiveVehicles(), drawLiveVehiclesLeaflet(), drawParking(), drawParkingLeaflet(), drawRoute(), drawRouteLeaflet() (+11 more)

### Community 10 - "0001_init.sql"
Cohesion: 0.29
Nodes (8): idx_saved_routes_user, idx_vehicle_profiles_user, parking_zones, saved_routes, users, vehicle_profiles, idx_users_stripe_customer, stripe_events

### Community 12 - "Runbook"
Cohesion: 0.05
Nodes (36): Adapter audit (worker/src/index.ts, verified by read), Coverage strategy (decided 2026-11-05), Endpoint options (decided), Implementation plan (ordered), Missing, On-device engine — routewasm (decided 2026-11-05), TruckRoute foundation — Valhalla adapter audit + integration plan (2026-10-25), What this unlocks (+28 more)

### Community 15 - "tailwindcss"
Cohesion: 0.50
Nodes (3): tailwindcss@^3.4.17, tailwindcss, config

### Community 17 - "pack-routewasm-tiles.mjs"
Cohesion: 0.06
Nodes (24): collectTiles(), CONCURRENCY, config, CONFIG_IN, customFiles, DATASET_ID, here, LEVEL (+16 more)

### Community 18 - "environment"
Cohesion: 0.06
Nodes (33): container_name, depends_on, environment, image, ports, restart, volumes, ACME_EMAIL (+25 more)

### Community 19 - "build_terrarium_dem.py"
Cohesion: 0.12
Nodes (8): build_mercator_dtm_vrt(), convert_mbtiles_to_pmtiles(), encode_terrarium_rgb(), lnglat_to_tile(), main(), render_terrarium_tiles(), tile_bounds_3857(), write_mbtiles()

### Community 20 - "scripts"
Cohesion: 0.12
Nodes (16): scripts, build, db:init, db:migrate, db:migrate:local, dev, prebuild, predev (+8 more)

### Community 21 - "Zcode handover — SolidMaps → Google Play"
Cohesion: 0.13
Nodes (14): 10. Rules that are NOT negotiable, 11. Open items checklist, 12. Reference index, 1. What Zcode is being asked to do, 2. Identity facts (do not get these wrong), 3. Toolchain + build (the exact incantation that works), 4. Pre-upload gates (mandatory, in this order), 5. Upload to internal testing (+6 more)

### Community 22 - "bridges.ts"
Cohesion: 0.23
Nodes (13): BridgeSeverity, cacheKey(), checkTruckRoute(), djb2(), ENABLE_VERIFIED_BRIDGE_AVOIDANCE, metersBetween(), nearestOnPolyline(), OVERPASS_ENDPOINTS (+5 more)

### Community 23 - "SolidMaps — full launch-readiness audit (2026-10-26)"
Cohesion: 0.17
Nodes (11): Launch blockers, Phase 1 — real user journeys (browser, production), Phase 2 — domain validation (solidmap.app), Phase 3 — Play Store audit (delta since readiness report), Phase 4 — trust audit, Phase 5 — performance, Phase 6 — failure matrix, Phase 7 — competitive positioning (summary) (+3 more)

### Community 24 - "SolidMaps → Play Console runbook"
Cohesion: 0.18
Nodes (10): Done (evidence), Known gaps (documented, accepted for v1), PROGRESS (26 Oct, automated lane), SolidMaps → Play Console runbook, Step 1 — Create the app (Console → All apps → Create app), Step 2 — Internal testing (do this first), Step 3 — First-install verification (on device), Step 4 — Store listing + App content (+2 more)

### Community 25 - "Roadmap"
Cohesion: 0.20
Nodes (9): Honest framing, Roadmap, solidmaps → Mapbox parity plan, Tier 0 — ship what's built (hours), Tier 1 — free parity (days), Tier 2 — the moat features (1–2 weeks), Tier 3 — last 10% (weeks, diminishing), What Mapbox GL JS 3.33 actually ships (REA evidence) (+1 more)

### Community 26 - "solidmaps — product status"
Cohesion: 0.20
Nodes (9): Blocked, Deployment state (2026-10-25), Directions / routing (fixed, earlier round), LAUNCH ROUND (2026-10-25 evening) — solidmap.app is LIVE, Local repo, Mapbox parity round 1 (2026-10-25, shipped), Next gaps to Mapbox parity (see MAPBOX_PARITY_PLAN.md), Production-readiness round (2026-10-25, deployed + verified) (+1 more)

### Community 27 - "SolidMaps monetisation plan (design, not yet wired) — 2026-10-25"
Cohesion: 0.25
Nodes (7): Principles (from the estate's wellness/pricing doctrine), Recommended pricing, SolidMaps Free (the funnel, forever free), SolidMaps monetisation plan (design, not yet wired) — 2026-10-25, SolidMaps Pro, Tiers, Wiring plan (when the owner green-lights pricing)

### Community 28 - "Play Store readiness — SolidMaps (2026-10-25)"
Cohesion: 0.29
Nodes (6): Blocker audit (estate checklist), Data safety form (prepared answers), Play Store readiness — SolidMaps (2026-10-25), Recommended Play packaging: TWA (Trusted Web Activity), Remaining pre-send gates (next session, AAB lane), Store listing (ASCII, ready to paste)

### Community 29 - "SolidMaps — Play Console listing package (paste-ready, ASCII-only)"
Cohesion: 0.29
Nodes (6): App content — prepared answers, ASO keyword clusters, Main store listing, Release track recommendation, Screenshot captions (5-card conversion strip), SolidMaps — Play Console listing package (paste-ready, ASCII-only)

### Community 30 - "SolidMaps — map landscape, competitive position, blind spots, four-axis identity audit"
Cohesion: 0.33
Nodes (5): 1. Four-axis identity audit (SolidMaps / solidmap.app), 2. Landscape — who owns what († where estimated), 3. Blind spots not covered so far (prioritized; none were in prior audits), 4. Recommended next three moves (highest value), SolidMaps — map landscape, competitive position, blind spots, four-axis identity audit

### Community 31 - "SolidMaps reuse strategy — the estate mapping platform (2026-10-25)"
Cohesion: 0.33
Nodes (5): Architecture direction, Concrete next steps per consumer, Guardrail, Module map (current home → target package), SolidMaps reuse strategy — the estate mapping platform (2026-10-25)

### Community 32 - "SolidMaps ↔ TruckRoute mapping (2026-11-12)"
Cohesion: 0.33
Nodes (5): One Pro across two apps, Rollout order, Service-key rules (estate), SolidMaps ↔ TruckRoute mapping (2026-11-12), What each side owns

### Community 33 - "Domain audit — solidmap.app (2026-10-25)"
Cohesion: 0.40
Nodes (4): Domain audit — solidmap.app (2026-10-25), History (why it was broken), Residual items, State: LIVE on the current build

### Community 34 - "UI/UX upgrade plan — benchmark + shipped state (2026-10-25)"
Cohesion: 0.40
Nodes (4): Benchmark read (what each rival teaches), Next (post-launch polish lane, prioritized), Shipped in this round (live on solidmap.app), UI/UX upgrade plan — benchmark + shipped state (2026-10-25)

### Community 35 - "0003_driver_suggestions.sql"
Cohesion: 0.83
Nodes (3): driver_suggestions, idx_driver_suggestions_category, idx_driver_suggestions_created

## Knowledge Gaps
- **13 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `page.tsx` to `types.ts`, `SolidMap.tsx`, `package.json`?**
  _High betweenness centrality (0.049) - this node is a cross-community bridge._
- **Should `types.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.054363796650014694 - nodes in this community are weakly interconnected._
- **Why does `scripts` connect `scripts` to `package.json`?**
  _High betweenness centrality (0.025) - this node is a cross-community bridge._
- **Should `index.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.057738572574178026 - nodes in this community are weakly interconnected._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.1368421052631579 - nodes in this community are weakly interconnected._
- **Should `compilerOptions` be split into smaller, more focused modules?**
  _Cohesion score 0.10526315789473684 - nodes in this community are weakly interconnected._
- **Should `devDependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.11764705882352941 - nodes in this community are weakly interconnected._