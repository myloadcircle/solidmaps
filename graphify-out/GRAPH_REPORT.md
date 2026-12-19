# Graph Report - solidmaps  (2026-12-19)

## Corpus Check
- 117 files · ~102,775 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 27 file(s) not represented in the graph (top: .log 10, (none) 5, .xml 5)

## Summary
- 1165 nodes · 2041 edges · 87 communities (73 shown, 14 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 40 edges (avg confidence: 0.9)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `25506288`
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
- plans.ts
- SolidMaps — full launch-readiness audit (2026-10-26)
- SolidMaps → Play Console runbook
- Roadmap
- solidmaps — product status
- SolidMaps monetisation plan (design, not yet wired) — 2026-10-25
- Play Store readiness — SolidMaps (2026-10-25)
- SolidMaps — Play imagery prompt set
- SolidMaps — map landscape, competitive position, blind spots, four-axis identity audit
- tailwindcss
- SolidMaps ↔ TruckRoute mapping (2026-11-12)
- Domain audit — solidmap.app (2026-10-25)
- 2026-12-10 — benchmark synthesis + refinements applied
- 0003_driver_suggestions.sql
- ab-bridge-test.sh
- 0004_live.sql
- cutover.sh
- loader.ts
- types.ts
- deploy.sh
- Deploying SolidMaps
- vo_full.mjs
- page.tsx
- RoutePlanner.tsx
- TwinLayer.ts
- bridges.ts
- assemble.mjs
- TwinLayer
- animatedWaterLayer.ts
- SolidMaps reuse strategy — the estate mapping platform (2026-10-25)
- fetch
- animatedRiverWaterLayer.ts
- atmosphereController.ts
- dayNight.ts
- handleRoute
- ukTerrainLayer.ts
- Onboarding.tsx
- ref_puppeteer_core
- sync-maplibre-worker.mjs
- MapView
- AnimatedRiverWaterLayer
- handleInternalHvgRestrictions
- liveTwinSceneUpdater.ts
- reel/gen.mjs
- react
- ref_node_fs
- fg-build.mjs
- handleBillingEntitlement
- _gen/gen.mjs
- gen2.mjs
- gen4.mjs
- gen5.mjs
- vo.mjs
- fetchParkingFromOsm
- PlaybackTimelineScrubber.tsx
- ActiveNavigation.tsx
- frame-shots.mjs
- useLiveTwinPreview.ts
- ref_node_fs
- handleCreateCheckout
- @types/three@^0.187.0
- wrangler@^3.101.0

## God Nodes (most connected - your core abstractions)
1. `SolidMap()` - 32 edges
2. `fetch()` - 30 edges
3. `TwinLayer` - 28 edges
4. `Home()` - 24 edges
5. `fail()` - 23 edges
6. `json()` - 22 edges
7. `react` - 18 edges
8. `RoutePlanner()` - 16 edges
9. `scripts` - 16 edges
10. `compilerOptions` - 16 edges

## Surprising Connections (you probably didn't know these)
- `Recommended pricing` --references--> `resolveTier()`  [INFERRED]
  docs/monetisation.md → worker/src/index.ts
- `Module map (current home → target package)` --references--> `handleParking()`  [INFERRED]
  docs/reuse-strategy.md → worker/src/index.ts
- `Refinements applied (this round)` --references--> `RoutePlanner()`  [INFERRED]
  docs/ui-upgrade.md → components/RoutePlanner.tsx
- `In-app fixes (owner feedback, deployed 10 Dec 2026)` --references--> `add3DBuildings()`  [INFERRED]
  play/RUNBOOK.md → components/SolidMap.tsx
- `Screenshot captions (6-card conversion strip)` --references--> `drawRoute()`  [INFERRED]
  play/LISTING.md → components/SolidMap.tsx

## Import Cycles
- None detected.

## Communities (87 total, 14 thin omitted)

### Community 0 - "routing.ts"
Cohesion: 0.09
Nodes (25): Completed, BenchReport, RunRoute, TileSnapshot, TileTransfer, getEngine(), MAX_LOCAL_ROUTE_KM, ON_DEVICE_PROVIDER (+17 more)

### Community 1 - "index.ts"
Cohesion: 0.05
Nodes (48): LiveTwinVehicleKind, ALLOWED_ORIGINS, allowedOrigin(), apiKeyAuth(), ApiKeyRow, ApiKeyRowPublic, bearingBetween(), bytesToHex() (+40 more)

### Community 2 - "package.json"
Cohesion: 0.12
Nodes (22): devDependencies, autoprefixer@^10.4.20, @cloudflare/workers-types@^4.20250109.0, postcss@^8.4.49, @types/geojson@^7946.0.14, @types/leaflet@^1.9.22, @types/node@^22.10.5, @types/react@^19.0.4 (+14 more)

### Community 3 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 4 - "instanced.ts"
Cohesion: 0.15
Nodes (17): cache, decodeInstancedBuffer(), EMPTY, INSTANCED_BYTES, INSTANCED_KINDS, INSTANCED_ZOOM, instancedConfigured(), InstancedKind (+9 more)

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
Cohesion: 0.17
Nodes (12): dependencies, leaflet@^1.9.4, open-location-code@^1.0.3, pmtiles@^4.5.0, react@^19.0.0, react-dom@^19.0.0, three@^0.187.0, leaflet (+4 more)

### Community 9 - "SolidMap.tsx"
Cohesion: 0.10
Nodes (31): add3DBuildings(), applyBuildingsNightLighting(), attachTwinLayer(), baseStyle(), BUILDING_FACADES, chopFromRain(), drawParking(), drawParkingLeaflet() (+23 more)

### Community 10 - "0001_init.sql"
Cohesion: 0.18
Nodes (13): idx_saved_routes_user, idx_vehicle_profiles_user, parking_zones, saved_routes, users, vehicle_profiles, idx_users_stripe_customer, stripe_events (+5 more)

### Community 12 - "Runbook"
Cohesion: 0.05
Nodes (36): Adapter audit (worker/src/index.ts, verified by read), Coverage strategy (decided 2026-11-05), Endpoint options (decided), Implementation plan (ordered), Missing, On-device engine — routewasm (decided 2026-11-05), TruckRoute foundation — Valhalla adapter audit + integration plan (2026-10-25), What this unlocks (+28 more)

### Community 15 - "motion.ts"
Cohesion: 0.27
Nodes (7): bearingBetween(), deadReckon(), lonMetresPerDeg(), MotionInterpolator, SnapResult, snapToPolyline(), VehicleRoutes

### Community 17 - "pack-routewasm-tiles.mjs"
Cohesion: 0.10
Nodes (14): collectTiles(), CONCURRENCY, config, CONFIG_IN, customFiles, DATASET_ID, here, LEVEL (+6 more)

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

### Community 22 - "plans.ts"
Cohesion: 0.11
Nodes (33): metadata, PricingPage(), HomePlanCard(), HomePlanCardProps, HomePricing(), PlanCard(), PlanCardProps, Pricing() (+25 more)

### Community 23 - "SolidMaps — full launch-readiness audit (2026-10-26)"
Cohesion: 0.17
Nodes (11): Launch blockers, Phase 1 — real user journeys (browser, production), Phase 2 — domain validation (solidmap.app), Phase 3 — Play Store audit (delta since readiness report), Phase 4 — trust audit, Phase 5 — performance, Phase 6 — failure matrix, Phase 7 — competitive positioning (summary) (+3 more)

### Community 24 - "SolidMaps → Play Console runbook"
Cohesion: 0.15
Nodes (12): Deploying these changes, Done (evidence), Known gaps (documented, accepted for v1), PROGRESS (26 Oct, automated lane), SolidMaps → Play Console runbook, Step 1 — Create the app (Console → All apps → Create app), Step 2 — Internal testing (do this first), Step 3 — First-install verification (on device) (+4 more)

### Community 25 - "Roadmap"
Cohesion: 0.20
Nodes (9): Honest framing, Roadmap, solidmaps → Mapbox parity plan, Tier 0 — ship what's built (hours), Tier 1 — free parity (days), Tier 2 — the moat features (1–2 weeks), Tier 3 — last 10% (weeks, diminishing), What Mapbox GL JS 3.33 actually ships (REA evidence) (+1 more)

### Community 26 - "solidmaps — product status"
Cohesion: 0.20
Nodes (9): Blocked, Deployment state (2026-10-25), Directions / routing (fixed, earlier round), LAUNCH ROUND (2026-10-25 evening) — solidmap.app is LIVE, Local repo, Mapbox parity round 1 (2026-10-25, shipped), Next gaps to Mapbox parity (see MAPBOX_PARITY_PLAN.md), Production-readiness round (2026-10-25, deployed + verified) (+1 more)

### Community 27 - "SolidMaps monetisation plan (design, not yet wired) — 2026-10-25"
Cohesion: 0.29
Nodes (6): Principles (from the estate's wellness/pricing doctrine), Recommended pricing, SolidMaps Free (the funnel, forever free), SolidMaps monetisation plan — 2026-10-25 (wiring status refreshed 2026-12-08), SolidMaps Pro, Tiers

### Community 28 - "Play Store readiness — SolidMaps (2026-10-25)"
Cohesion: 0.29
Nodes (6): Blocker audit (estate checklist), Data safety form (prepared answers), Play Store readiness — SolidMaps (2026-10-25), Recommended Play packaging: TWA (Trusted Web Activity), Remaining pre-send gates (next session, AAB lane), Store listing (ASCII, ready to paste)

### Community 29 - "SolidMaps — Play imagery prompt set"
Cohesion: 0.11
Nodes (17): 0. Shared style bible (prepend to every prompt), 1. Feature graphic — `feature-graphic-1024x500.png`, 2. Screenshot card 1 (Hero) — `screenshots/framed/01-hero-3d-uk-twin-1080x2160.png`, 3. Screenshot card 2 (Plan & Go) — `screenshots/framed/02-plan-route-go-1080x2160.png`, 4. Screenshot card 3 (SatNav) — `screenshots/framed/03-satnav-guidance-1080x2160.png`, 5. Screenshot card 4 (Plus Codes) — `screenshots/framed/04-plus-codes-1080x2160.png`, 6. Screenshot card 5 (Live Pulse) — `screenshots/framed/05-live-telemetry-1080x2160.png`, 7. Screenshot card 6 (Time Travel) — `screenshots/framed/06-time-travel-48h-1080x2160.png` (+9 more)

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

### Community 34 - "2026-12-10 — benchmark synthesis + refinements applied"
Cohesion: 0.18
Nodes (10): 2026-12-10 — benchmark synthesis + refinements applied, Benchmark read (what each rival teaches), Design-journey read, Findings against the build (as shipped 2026-12-09), Next (post-launch polish lane, prioritized), References, Refinements applied (this round), Shipped in this round (live on solidmap.app) (+2 more)

### Community 35 - "0003_driver_suggestions.sql"
Cohesion: 0.83
Nodes (3): driver_suggestions, idx_driver_suggestions_category, idx_driver_suggestions_created

### Community 39 - "loader.ts"
Cohesion: 0.11
Nodes (30): cache, cacheKey(), CHUNK_EXTENT_M, ChunkRef, chunkUrl(), loadChunk(), loadChunks(), M_PER_DEG_LAT (+22 more)

### Community 40 - "types.ts"
Cohesion: 0.12
Nodes (26): UpsellModalProps, EMISSIONS, EMPTY_FORM, FormState, FUEL_TYPES, VEHICLE_TYPES, api, BillingEntitlement (+18 more)

### Community 45 - "Deploying SolidMaps"
Cohesion: 0.12
Nodes (15): 0. Prerequisites, 1. D1 remote migrations, 2. Worker deploy, 3. Static export + dual Pages deploy, 4.1 Pages / API health — expect `200`, 4.2 Stripe Checkout — live mode, GBP amounts, 4.3 HGV entitlement gate, 4. Post-deploy live smoke checklist (+7 more)

### Community 46 - "vo_full.mjs"
Cohesion: 0.11
Nodes (12): cargs, envTxt, jobs, KEY, LINES, out, raw, reel (+4 more)

### Community 47 - "page.tsx"
Cohesion: 0.13
Nodes (23): Home(), isInstalledApp(), SolidMap, LiveTwinUpgradePill(), LiveTwinUpgradePillProps, TimeTravelNudge(), LiveTwinProModal(), LiveTwinProModalProps (+15 more)

### Community 48 - "RoutePlanner.tsx"
Cohesion: 0.15
Nodes (21): LocationInput(), LocationInputProps, splitLabel(), getDeviceLocation(), MODES, RoutePlanner(), RoutePlannerProps, SolidMapProps (+13 more)

### Community 49 - "TwinLayer.ts"
Cohesion: 0.20
Nodes (10): INSTANCED_FLOATS, createTreeMaterial(), FoliageRecord, lobe(), MapTransform, PALETTES, SolidAssetKind, TREE_PALETTES (+2 more)

### Community 50 - "bridges.ts"
Cohesion: 0.22
Nodes (14): BridgeSeverity, cacheKey(), checkTruckRoute(), djb2(), ENABLE_VERIFIED_BRIDGE_AVOIDANCE, metersBetween(), nearestOnPolyline(), OVERPASS_ENDPOINTS (+6 more)

### Community 51 - "assemble.mjs"
Cohesion: 0.28
Nodes (7): args, beats, caption(), CLIPS, NORM(), parts, run()

### Community 52 - "TwinLayer"
Cohesion: 0.15
Nodes (7): InstancedTile, chunksAround(), metresPerDegLon(), snapChunkCenter(), coordHash(), treeArchetypeIndex(), TwinLayer

### Community 53 - "animatedWaterLayer.ts"
Cohesion: 0.20
Nodes (11): activePattern, ANIMATED_WATER_LAYER_ID, findWaterLayer(), RIPPLE_DAY, RIPPLE_NIGHT, ripplePattern(), setupAnimatedWater(), setWaterState() (+3 more)

### Community 54 - "SolidMaps reuse strategy — the estate mapping platform (2026-10-25)"
Cohesion: 0.33
Nodes (5): Architecture direction, Concrete next steps per consumer, Guardrail, Module map (current home → target package), SolidMaps reuse strategy — the estate mapping platform (2026-10-25)

### Community 55 - "fetch"
Cohesion: 0.21
Nodes (24): authUser(), fail(), fetch(), fetchParkingFromOsm(), fetchRiverGauges(), geocodeAllowed(), geocodeUKPostcode(), handleAccountDelete() (+16 more)

### Community 56 - "animatedRiverWaterLayer.ts"
Cohesion: 0.13
Nodes (13): Anchor, AnimatedRiverWaterOptions, nearestGauge(), PatchRuntime, RiverPatchSpec, squaredMetres(), THAMES_RIVER_PATCHES, EasedStation (+5 more)

### Community 57 - "atmosphereController.ts"
Cohesion: 0.14
Nodes (19): applyAtmosphere(), atmospherePalette(), atmosphereSky(), AtmosphereState, atmosphereState(), blendPalette(), clamp01(), CLEAR_DAY (+11 more)

### Community 58 - "dayNight.ts"
Cohesion: 0.25
Nodes (10): clamp01(), DAY, DayNightState, dayNightState(), dayOfYear(), mixHex(), NIGHT, SolarPosition (+2 more)

### Community 59 - "handleRoute"
Cohesion: 0.19
Nodes (15): parseValhallaTrip(), ApiError, handleMatrix(), handleRoute(), normalizeProfile(), osrmInstruction(), osrmRoute(), routeWithEngine() (+7 more)

### Community 60 - "ukTerrainLayer.ts"
Cohesion: 0.24
Nodes (9): addHillshade(), applyHillshadeNightLighting(), demTiles(), HILLSHADE_LAYER_ID, OPEN_TERRARIUM_TILES, setupTerrain(), TERRAIN_EXAGGERATION, TERRAIN_URL (+1 more)

### Community 61 - "Onboarding.tsx"
Cohesion: 0.33
Nodes (5): Onboarding(), finish(), next(), Slide, SLIDES

### Community 62 - "ref_puppeteer_core"
Cohesion: 0.06
Nodes (7): hosts, ZOOM, LONDON, OUT, pose(), sleep(), waitMapReady()

### Community 63 - "sync-maplibre-worker.mjs"
Cohesion: 0.15
Nodes (10): dest, pkgDir, root, source, { version }, dest, FILES, root (+2 more)

### Community 64 - "MapView"
Cohesion: 0.20
Nodes (3): driverElement(), leafletView(), mapViewGL()

### Community 65 - "AnimatedRiverWaterLayer"
Cohesion: 0.20
Nodes (5): AnimatedRiverWaterLayer, metresPerDegLon(), kindGeometry(), kindMaterial(), mercatorTransform()

### Community 66 - "handleInternalHvgRestrictions"
Cohesion: 0.36
Nodes (10): computeHvgRoute(), corridorWaypoints(), handleInternalHvgRestrictions(), handleInternalHvgRoute(), hvgTruckOptions(), hvgValhallaBody(), hvgWarnings(), internalServiceAuth() (+2 more)

### Community 67 - "liveTwinSceneUpdater.ts"
Cohesion: 0.23
Nodes (7): Anchor, KIND_COLORS, KIND_LENGTH, LiveTwinSceneUpdater, LiveTwinSceneUpdaterOptions, metresPerDegLon(), LiveTwinVehicle

### Community 68 - "reel/gen.mjs"
Cohesion: 0.18
Nodes (6): CARDS, CLIPS, envTxt, jobs, KEY, OUT

### Community 69 - "react"
Cohesion: 0.25
Nodes (8): metadata, RootLayout(), viewport, ServiceWorkerRegister(), AuthProvider(), next@^15.1.6, next, react

### Community 70 - "ref_node_fs"
Cohesion: 0.29
Nodes (5): jobs, KEY, pending, sleep(), wait()

### Community 71 - "fg-build.mjs"
Cohesion: 0.25
Nodes (4): RAD, TAG, th, w1

### Community 72 - "handleBillingEntitlement"
Cohesion: 0.22
Nodes (16): isApiTier(), normalizeTier(), b64url(), findOrCreateUser(), handleBillingEntitlement(), handleStripeWebhook(), hmac(), issueToken() (+8 more)

### Community 73 - "_gen/gen.mjs"
Cohesion: 0.29
Nodes (5): jobs, KEY, pending, sleep(), wait()

### Community 74 - "gen2.mjs"
Cohesion: 0.29
Nodes (5): jobs, KEY, pending, sleep(), wait()

### Community 75 - "gen4.mjs"
Cohesion: 0.29
Nodes (5): jobs, KEY, pending, sleep(), wait()

### Community 76 - "gen5.mjs"
Cohesion: 0.29
Nodes (5): jobs, KEY, pending, sleep(), wait()

### Community 77 - "vo.mjs"
Cohesion: 0.25
Nodes (4): envTxt, JOBS, KEY, submitted

### Community 78 - "fetchParkingFromOsm"
Cohesion: 0.40
Nodes (5): haversineM(), haversineRoute(), nominatimToZones(), parseMaxstayMinutes(), fallback()

### Community 79 - "PlaybackTimelineScrubber.tsx"
Cohesion: 0.40
Nodes (4): formatUkTime(), JUMPS, PlaybackTimelineScrubber(), PlaybackTimelineScrubberProps

### Community 80 - "ActiveNavigation.tsx"
Cohesion: 0.38
Nodes (4): ActiveNavigation(), projectOnRoute(), speak(), MapView

### Community 81 - "frame-shots.mjs"
Cohesion: 0.29
Nodes (4): files, OUT, RAW, roundMask

### Community 82 - "useLiveTwinPreview.ts"
Cohesion: 0.47
Nodes (5): hasAutoOpenedPaywall(), LiveTwinPreviewState, markAutoOpenedPaywall(), PREVIEW_DURATION_SEC, useLiveTwinPreview()

### Community 84 - "handleCreateCheckout"
Cohesion: 0.25
Nodes (9): Wiring status — Stripe Checkout shipped 2026-12-08, isPlanId(), resolveCheckoutPlan(), entitlementPriceLabel(), handleCreateCheckout(), planFromMetadata(), planPriceLabel(), safeReturnOrigin() (+1 more)

## Knowledge Gaps
- **14 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `react` to `package.json`, `types.ts`, `SolidMap.tsx`, `package.json`, `page.tsx`, `ActiveNavigation.tsx`, `RoutePlanner.tsx`, `useLiveTwinPreview.ts`, `plans.ts`, `Onboarding.tsx`?**
  _High betweenness centrality (0.032) - this node is a cross-community bridge._
- **Are the 4 inferred relationships involving `SolidMap()` (e.g. with `.easeTo()` and `.setLiveFleet()`) actually correct?**
  _`SolidMap()` has 4 INFERRED edges - model-reasoned connections that need verification._
- **Should `routing.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.09009009009009009 - nodes in this community are weakly interconnected._
- **Why does `LiveTwinVehicle` connect `liveTwinSceneUpdater.ts` to `index.ts`, `types.ts`, `SolidMap.tsx`, `motion.ts`, `TwinLayer.ts`?**
  _High betweenness centrality (0.022) - this node is a cross-community bridge._
- **Should `index.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05357142857142857 - nodes in this community are weakly interconnected._
- **Why does `RoutePlanner()` connect `RoutePlanner.tsx` to `routing.ts`, `bridges.ts`, `2026-12-10 — benchmark synthesis + refinements applied`, `page.tsx`?**
  _High betweenness centrality (0.020) - this node is a cross-community bridge._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.1225296442687747 - nodes in this community are weakly interconnected._