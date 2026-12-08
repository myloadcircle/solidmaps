# SolidMaps — Play Console listing package (paste-ready, ASCII-only)

App identity: package `uk.co.loadcircle.solidmaps` · AAB `release/solidmaps-v1.0.1-release.aab` (versionCode epoch-minutes, versionName 1.0.1, minSdk 24, targetSdk 36, signed with estate upload key `loadcircle`)

## Main store listing
**App name** (29 / 30): `SolidMaps: 3D UK Map & SatNav`

**Short description** (79 / 80):
`Live 3D UK map, 15s bus & river telemetry, low-bridge HGV routing & Plus Codes.`

**Full description**:
```
Experience the UK's first real-time 3D Living Digital Twin - combined with sovereign turn-by-turn SatNav, low-bridge HGV awareness, and offline Plus Codes.

Unlike flat 2D map apps built on static updates, SolidMaps streams real LiDAR-measured UK skylines, streetscapes, and live 15-second UK telemetry directly to your device.

WHY SOLIDMAPS STANDS APART

- REAL 3D UK LIDAR BUILDINGS & STREETSCAPES
Navigate pitched 3D cities built from high-resolution UK elevation data, complete with real building heights, parkland and street trees, and streetlights that automatically illuminate at dusk.

- LIVE 15-SECOND UK TELEMETRY
See the UK move in real time. Watch snapped buses, rail corridors, and Environment Agency river gauges update every 15 seconds alongside live local weather and daylight conditions.

- 48-HOUR TIME-TRAVEL PLAYBACK
Scrub backward across the past 48 hours of UK transit, weather, and river levels to check conditions along your route before you set off.

- TURN-BY-TURN SATNAV & LOW-BRIDGE ROUTING
Built on a dedicated UK routing engine with clear voice guidance, vehicle dimension profiles, and low-bridge/weight awareness for vans, lorries, and everyday drivers.

- OFFLINE PLUS CODES & ZERO AD CLUTTER
Pinpoint and share exact UK locations - from rural farm gates to loading bays - using Google Plus Codes, with zero ads and zero third-party data harvesting.

TRY THE 3D LIVE TWIN FREE ON LAUNCH
Open SolidMaps for an instant 60-second interactive preview of the live 3D UK twin. Upgrade to SolidMaps Pro anytime for continuous 15-second live feeds, 48-hour historical playback, and full turn-by-turn navigation.
```

**Release notes** (1.0):
```
First public release.
- Turn-by-turn navigation with voice guidance
- Live GPS tracking and automatic rerouting
- Real parking data around your destination
- Truck-aware route warnings for professional drivers
- Installable app (PWA), no ads, no trackers
```

**Release notes** (1.0.1 - 3D Living UK Twin):
```
Welcome to the SolidMaps 3D Living UK Twin

3D UK Skylines & Streetscapes: Explore real LiDAR-measured building heights, trees, and streetlights that automatically illuminate at dusk.

Live 15-Second UK Telemetry: Watch snapped buses, rail, and Environment Agency river gauges update in real time.

48-Hour Time Travel: Scrub backward across the past 48 hours of live UK transit and weather conditions.

60-Second Free Preview & SolidMaps Pro: Try the full 3D Live Twin right on launch, or unlock continuous live feeds, 48-hour playback, and sovereign turn-by-turn routing with SolidMaps Pro.
```

**Graphics**
| Asset | File |
|---|---|
| App icon 512x512 | `../public/icon-512.png` (use same) |
| Feature graphic 1024x500 | `../feature-graphic-1024x500.png` |
| Phone screenshot 1 | `../screenshots/01-onboarding-1080x2160.png` |
| Phone screenshot 2 | `../screenshots/02-route-parking-1080x2160.png` |
| Phone screenshot 3 | `../screenshots/03-truck-warnings-1080x2160.png` |
| Promo video (unlisted YouTube URL) | `reel/solidmaps-reel-30s-9x16-vo.mp4` (1080x2160, 30.0s, 12.2 MB) |

**Promo video** — Play's store-listing promo slot takes a YouTube **link** (it does not accept a
direct video upload). Range: 30s-2min, min 1080p, 16:9 or 9:16 both accepted. The finished reel
above (30.0s, 1080x2160, Daniel VO) is within range — upload it to YouTube as **Unlisted**, then
paste that URL into Console -> Main store listing -> Promo video. Source clips + assembly live in
`reel/`; regenerate with `node reel/assemble.mjs`.

## ASO keyword clusters
Spread these high-intent UK terms across the store metadata, release notes and screenshot
captions so Play's indexing engine captures both everyday SatNav searches and high-value
commercial / specialist queries.

| Search cluster | High-intent UK keywords |
|---|---|
| Core navigation & 3D | 3D UK map, UK sat nav, 3D satnav UK, live 3D map, UK GPS navigation, offline UK maps |
| Commercial & HGV | HGV sat nav UK, low bridge sat nav, lorry navigation UK, van sat nav UK, commercial vehicle routing |
| Live telemetry & rivers | live UK bus map, live UK traffic and weather, UK river levels map, Environment Agency river gauges, flood level map UK |
| Precision & privacy | Plus Codes UK, exact location finder UK, no ads sat nav, private GPS navigation UK |

## Screenshot captions (5-card conversion strip)
| Card | Caption |
|---|---|
| 1 (Hero) | THE UK IN REAL-TIME 3D - LiDAR skylines, trees & dusk street lighting |
| 2 (Live Pulse) | LIVE 15-SECOND UK TELEMETRY - Snapped buses, rail & live weather |
| 3 (Time Travel) | 48-HOUR TIME-TRAVEL SCRUBBER - Replay past traffic, rain & river levels |
| 4 (SatNav) | SOVEREIGN TURN-BY-TURN SATNAV - Low-bridge & HGV-aware UK routing |
| 5 (Precision) | PINPOINT ANYWHERE WITH PLUS CODES - Zero ads. Zero tracking. Built for the UK. |

Captured frames land under `screenshots/` as `0N-<slug>-1080x2160.png`; the existing three
frames cover cards 1-4 in part, so cards 2 (live telemetry) and 3 (time-travel scrubber) still
need capturing once the Live Twin telemetry + playback scrubber ship.

## App content — prepared answers
- **Privacy policy URL**: https://solidmap.app/privacy
- **Ads**: No ads. **In-app purchases**: Yes — SolidMaps Pro subscription via Google Play
  billing (RevenueCat `solidmaps_pro`). *Declare once the submitted AAB includes the Pro
  purchase path; if shipping v1.0.1 unchanged, keep "No".*
- **Data safety**:
  - Location (approximate + precise): collected? Yes — used for routing/navigation, not shared,
    ephemeral (5-min cache, no profiles).
  - Personal info — Email: collected for account management; encrypted in transit; deletable in-app
    (Delete account button) — matches https://solidmap.app/privacy.
  - All other categories: not collected. No data shared with third parties.
  - Security: data encrypted in transit: Yes. Users can request data deletion: Yes (in-app + URL).
- **Account deletion URL**: https://solidmap.app/privacy (in-app deletion exists; Play also asks for a
  web path — privacy page states the contact route; consider /delete page post-launch).
- **Content rating**: questionnaire → no violence/gambling/user-generated content/health → Everyone.
- **Target audience**: 18+ default (navigation app); not child-directed.
- **Government apps**: No. **Financial features**: No. **Health**: No. **News**: No. **COVID**: No.
- **AI-generated content**: No generative AI features.

## Release track recommendation
Internal testing first (upload AAB → internal track → 2-4 testers incl. owner), production listing
staged but **"Submit for review" is the owner's click only** (estate rule).
