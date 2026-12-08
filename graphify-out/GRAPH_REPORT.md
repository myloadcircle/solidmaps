# Graph Report - solidmaps  (2026-12-08)

## Corpus Check
- 85 files · ~78,657 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 18 file(s) not represented in the graph (top: (none) 5, .xml 5, .log 3)

## Summary
- 891 nodes · 1555 edges · 69 communities (55 shown, 14 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 29 edges (avg confidence: 0.89)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `7594862e`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- routing.ts
- index.ts
- package.json
- compilerOptions
- instanced.ts
- compilerOptions
- manifest.json
- OpenLocationCode
- package.json
- SolidMap.tsx
- 0001_init.sql
- sw.js
- Runbook
- next.config.js
- motion.ts
- pack-routewasm-tiles.mjs
- environment
- build_terrarium_dem.py
- scripts
- Zcode handover — SolidMaps → Google Play
- fetch
- SolidMaps — full launch-readiness audit (2026-10-26)
- SolidMaps → Play Console runbook
- Roadmap
- solidmaps — product status
- SolidMaps monetisation plan (design, not yet wired) — 2026-10-25
- Play Store readiness — SolidMaps (2026-10-25)
- SolidMaps — Play Console listing package (paste-ready, ASCII-only)
- SolidMaps — map landscape, competitive position, blind spots, four-axis identity audit
- tailwindcss
- SolidMaps ↔ TruckRoute mapping (2026-11-12)
- Domain audit — solidmap.app (2026-10-25)
- UI/UX upgrade plan — benchmark + shipped state (2026-10-25)
- 0003_driver_suggestions.sql
- ab-bridge-test.sh
- 0004_live.sql
- cutover.sh
- loader.ts
- api.ts
- deploy.sh
- TwinLayer.ts
- motion.ts
- page.tsx
- RoutePlanner.tsx
- routewasm-bench.ts
- bridges.ts
- procedural.ts
- metresPerDegLon
- animatedWaterLayer.ts
- SolidMaps reuse strategy — the estate mapping platform (2026-10-25)
- handleRoute
- animatedRiverWaterLayer.ts
- atmosphereController.ts
- dayNight.ts
- AnimatedRiverWaterLayer
- VehicleProfileManager.tsx
- Onboarding.tsx
- handleBillingEntitlement
- weather.ts
- leafletView
- MapView
- haversineM
- @types/leaflet@^1.9.22
- @types/three@^0.187.0

## God Nodes (most connected - your core abstractions)
1. `SolidMap()` - 31 edges
2. `TwinLayer` - 28 edges
3. `fetch()` - 25 edges
4. `Home()` - 20 edges
5. `fail()` - 19 edges
6. `json()` - 17 edges
7. `react` - 17 edges
8. `scripts` - 16 edges
9. `compilerOptions` - 16 edges
10. `handleRoute()` - 13 edges

## Surprising Connections (you probably didn't know these)
- `Module map (current home → target package)` --references--> `handleParking()`  [INFERRED]
  docs/reuse-strategy.md → worker/src/index.ts
- `Recommended pricing` --references--> `resolveTier()`  [INFERRED]
  docs/monetisation.md → worker/src/index.ts
- `Missing` --references--> `VehicleProfile`  [INFERRED]
  docs/truckroute-plan.md → shared/types.ts
- `Missing` --references--> `handleRoute()`  [INFERRED]
  docs/truckroute-plan.md → worker/src/index.ts
- `Wiring status — Stripe Checkout shipped 2026-12-08` --references--> `safeReturnOrigin()`  [INFERRED]
  docs/monetisation.md → worker/src/index.ts

## Import Cycles
- None detected.

## Communities (69 total, 14 thin omitted)

### Community 0 - "routing.ts"
Cohesion: 0.15
Nodes (24): Completed, routeOnDevice(), decodePolyline6(), engineWarnings(), ParsedValhallaLeg, ParsedValhallaTrip, parseValhallaLeg(), parseValhallaTrip() (+16 more)

### Community 1 - "index.ts"
Cohesion: 0.06
Nodes (41): LiveTwinVehicleKind, ALLOWED_ORIGINS, allowedOrigin(), bearingBetween(), bytesToHex(), corridorVehicle(), corsHeaders(), EaReading (+33 more)

### Community 2 - "package.json"
Cohesion: 0.12
Nodes (17): devDependencies, autoprefixer@^10.4.20, @cloudflare/workers-types@^4.20250109.0, postcss@^8.4.49, @types/geojson@^7946.0.14, @types/node@^22.10.5, @types/react@^19.0.4, @types/react-dom@^19.0.2 (+9 more)

### Community 3 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 4 - "instanced.ts"
Cohesion: 0.14
Nodes (18): cache, decodeInstancedBuffer(), EMPTY, INSTANCED_BYTES, INSTANCED_FLOATS, INSTANCED_KINDS, INSTANCED_ZOOM, instancedConfigured() (+10 more)

### Community 5 - "compilerOptions"
Cohesion: 0.18
Nodes (10): compilerOptions, lib, module, moduleResolution, noEmit, skipLibCheck, strict, target (+2 more)

### Community 6 - "manifest.json"
Cohesion: 0.17
Nodes (11): background_color, description, display, icons, id, name, orientation, scope (+3 more)

### Community 7 - "OpenLocationCode"
Cohesion: 0.18
Nodes (3): open-location-code, CodeArea, OpenLocationCode

### Community 8 - "package.json"
Cohesion: 0.15
Nodes (18): dependencies, leaflet@^1.9.4, maplibre-gl@^6.16.0, next@^15.1.6, open-location-code@^1.0.3, pmtiles@^4.5.0, react-dom@^19.0.0, three@^0.187.0 (+10 more)

### Community 9 - "SolidMap.tsx"
Cohesion: 0.13
Nodes (24): add3DBuildings(), applyBuildingsNightLighting(), attachTwinLayer(), baseStyle(), BUILDING_FACADES, chopFromRain(), drawParking(), drawParkingLeaflet() (+16 more)

### Community 10 - "0001_init.sql"
Cohesion: 0.29
Nodes (8): idx_saved_routes_user, idx_vehicle_profiles_user, parking_zones, saved_routes, users, vehicle_profiles, idx_users_stripe_customer, stripe_events

### Community 12 - "Runbook"
Cohesion: 0.05
Nodes (36): Adapter audit (worker/src/index.ts, verified by read), Coverage strategy (decided 2026-11-05), Endpoint options (decided), Implementation plan (ordered), Missing, On-device engine — routewasm (decided 2026-11-05), TruckRoute foundation — Valhalla adapter audit + integration plan (2026-10-25), What this unlocks (+28 more)

### Community 15 - "motion.ts"
Cohesion: 0.23
Nodes (7): Anchor, KIND_COLORS, KIND_LENGTH, LiveTwinSceneUpdater, LiveTwinSceneUpdaterOptions, metresPerDegLon(), LiveTwinVehicle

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

### Community 22 - "fetch"
Cohesion: 0.27
Nodes (20): authUser(), fail(), fetch(), fetchParkingFromOsm(), fetchRiverGauges(), handleAccountDelete(), handleCreateCheckout(), handleFeedback() (+12 more)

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
Nodes (7): Principles (from the estate's wellness/pricing doctrine), Recommended pricing, SolidMaps Free (the funnel, forever free), SolidMaps monetisation plan — 2026-10-25 (wiring status refreshed 2026-12-08), SolidMaps Pro, Tiers, Wiring status — Stripe Checkout shipped 2026-12-08

### Community 28 - "Play Store readiness — SolidMaps (2026-10-25)"
Cohesion: 0.29
Nodes (6): Blocker audit (estate checklist), Data safety form (prepared answers), Play Store readiness — SolidMaps (2026-10-25), Recommended Play packaging: TWA (Trusted Web Activity), Remaining pre-send gates (next session, AAB lane), Store listing (ASCII, ready to paste)

### Community 29 - "SolidMaps — Play Console listing package (paste-ready, ASCII-only)"
Cohesion: 0.29
Nodes (6): App content — prepared answers, ASO keyword clusters, Main store listing, Release track recommendation, Screenshot captions (5-card conversion strip), SolidMaps — Play Console listing package (paste-ready, ASCII-only)

### Community 30 - "SolidMaps — map landscape, competitive position, blind spots, four-axis identity audit"
Cohesion: 0.33
Nodes (5): 1. Four-axis identity audit (SolidMaps / solidmap.app), 2. Landscape — who owns what († where estimated), 3. Blind spots not covered so far (prioritized; none were in prior audits), 4. Recommended next three moves (highest value), SolidMaps — map landscape, competitive position, blind spots, four-axis identity audit

### Community 31 - "tailwindcss"
Cohesion: 0.50
Nodes (3): tailwindcss@^3.4.17, tailwindcss, config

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

### Community 39 - "loader.ts"
Cohesion: 0.16
Nodes (17): cache, cacheKey(), CHUNK_EXTENT_M, chunkUrl(), loadChunk(), loadChunks(), M_PER_DEG_LAT, remember() (+9 more)

### Community 40 - "api.ts"
Cohesion: 0.12
Nodes (22): metadata, RootLayout(), viewport, ServiceWorkerRegister(), UpsellModalProps, api, API_BASE, BillingEntitlement (+14 more)

### Community 45 - "TwinLayer.ts"
Cohesion: 0.18
Nodes (13): ChunkRef, AssetKind, TwinChunk, createTreeMaterial(), FoliageRecord, LoadedChunk, lobe(), MapTransform (+5 more)

### Community 46 - "motion.ts"
Cohesion: 0.27
Nodes (8): bearingBetween(), deadReckon(), lonMetresPerDeg(), MotionInterpolator, SnapResult, snapToPolyline(), VehicleRoutes, LiveTelemetryFrame

### Community 47 - "page.tsx"
Cohesion: 0.11
Nodes (24): Home(), SolidMap, LiveTwinCountdownPill(), LiveTwinCountdownPillProps, TimeTravelNudge(), LiveTwinProModal(), LiveTwinProModalProps, hasSeenOnboarding() (+16 more)

### Community 48 - "RoutePlanner.tsx"
Cohesion: 0.19
Nodes (16): LocationInput(), LocationInputProps, MODES, RoutePlanner(), RoutePlannerProps, SolidMapProps, UpsellModal(), BridgeCheck (+8 more)

### Community 49 - "routewasm-bench.ts"
Cohesion: 0.11
Nodes (14): BenchReport, BenchTarget, RunRoute, TileSnapshot, TileTransfer, getEngine(), MAX_LOCAL_ROUTE_KM, ON_DEVICE_PROVIDER (+6 more)

### Community 50 - "bridges.ts"
Cohesion: 0.16
Nodes (17): ActiveNavigation(), projectOnRoute(), speak(), BridgeSeverity, cacheKey(), checkTruckRoute(), djb2(), ENABLE_VERIFIED_BRIDGE_AVOIDANCE (+9 more)

### Community 51 - "procedural.ts"
Cohesion: 0.33
Nodes (9): CHUNK_CAPS, DEFAULT_CHUNK_EXTENT_M, generateBuildings(), generateProceduralChunk(), generateStreetlights(), generateTrees(), hashSeed(), mulberry32() (+1 more)

### Community 52 - "metresPerDegLon"
Cohesion: 0.16
Nodes (7): InstancedTile, chunksAround(), metresPerDegLon(), snapChunkCenter(), coordHash(), treeArchetypeIndex(), TwinLayer

### Community 53 - "animatedWaterLayer.ts"
Cohesion: 0.28
Nodes (8): activePattern, ANIMATED_WATER_LAYER_ID, findWaterLayer(), RIPPLE_DAY, RIPPLE_NIGHT, ripplePattern(), setupAnimatedWater(), WaterState

### Community 54 - "SolidMaps reuse strategy — the estate mapping platform (2026-10-25)"
Cohesion: 0.33
Nodes (5): Architecture direction, Concrete next steps per consumer, Guardrail, Module map (current home → target package), SolidMaps reuse strategy — the estate mapping platform (2026-10-25)

### Community 55 - "handleRoute"
Cohesion: 0.31
Nodes (8): handleMatrix(), handleRoute(), normalizeProfile(), routeWithEngine(), routeWithStops(), serviceKeyAuth(), valhallaBaseUrl(), validLatLon()

### Community 56 - "animatedRiverWaterLayer.ts"
Cohesion: 0.09
Nodes (23): Anchor, AnimatedRiverWaterOptions, nearestGauge(), PatchRuntime, RiverPatchSpec, squaredMetres(), THAMES_RIVER_PATCHES, EasedStation (+15 more)

### Community 57 - "atmosphereController.ts"
Cohesion: 0.14
Nodes (19): applyAtmosphere(), atmospherePalette(), atmosphereSky(), AtmosphereState, atmosphereState(), blendPalette(), clamp01(), CLEAR_DAY (+11 more)

### Community 58 - "dayNight.ts"
Cohesion: 0.25
Nodes (10): clamp01(), DAY, DayNightState, dayNightState(), dayOfYear(), mixHex(), NIGHT, SolarPosition (+2 more)

### Community 59 - "AnimatedRiverWaterLayer"
Cohesion: 0.18
Nodes (5): AnimatedRiverWaterLayer, metresPerDegLon(), kindGeometry(), kindMaterial(), mercatorTransform()

### Community 60 - "VehicleProfileManager.tsx"
Cohesion: 0.25
Nodes (9): EMISSIONS, EMPTY_FORM, FormState, FUEL_TYPES, VEHICLE_TYPES, FuelType, RouteGeometry, SubscriptionTier (+1 more)

### Community 61 - "Onboarding.tsx"
Cohesion: 0.33
Nodes (5): Onboarding(), finish(), next(), Slide, SLIDES

### Community 62 - "handleBillingEntitlement"
Cohesion: 0.38
Nodes (7): b64url(), findOrCreateUser(), handleBillingEntitlement(), hmac(), issueToken(), resolveTier(), verifyToken()

### Community 63 - "weather.ts"
Cohesion: 0.33
Nodes (4): CALM_WEATHER, fetchWeather(), OpenMeteoResponse, WeatherState

### Community 66 - "haversineM"
Cohesion: 0.40
Nodes (5): haversineM(), haversineRoute(), nominatimToZones(), parseMaxstayMinutes(), fallback()

### Community 67 - "@types/leaflet@^1.9.22"
Cohesion: 0.33
Nodes (4): @types/leaflet@^1.9.22, typescript@^5.7.3, @types/leaflet, typescript

## Knowledge Gaps
- **14 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `api.ts` to `package.json`, `SolidMap.tsx`, `page.tsx`, `RoutePlanner.tsx`, `bridges.ts`, `VehicleProfileManager.tsx`, `Onboarding.tsx`?**
  _High betweenness centrality (0.037) - this node is a cross-community bridge._
- **Are the 4 inferred relationships involving `SolidMap()` (e.g. with `.easeTo()` and `.setLiveFleet()`) actually correct?**
  _`SolidMap()` has 4 INFERRED edges - model-reasoned connections that need verification._
- **Should `index.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.06387921022067364 - nodes in this community are weakly interconnected._
- **Why does `TwinLayer` connect `metresPerDegLon` to `instanced.ts`, `SolidMap.tsx`, `TwinLayer.ts`, `motion.ts`, `animatedRiverWaterLayer.ts`, `dayNight.ts`, `AnimatedRiverWaterLayer`?**
  _High betweenness centrality (0.026) - this node is a cross-community bridge._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.11764705882352941 - nodes in this community are weakly interconnected._
- **Should `compilerOptions` be split into smaller, more focused modules?**
  _Cohesion score 0.10526315789473684 - nodes in this community are weakly interconnected._
- **Should `instanced.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.14210526315789473 - nodes in this community are weakly interconnected._