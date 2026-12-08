# SolidMaps → Play Console runbook

## PROGRESS (26 Oct, automated lane)
- ✅ **App CREATED**: SolidMaps, package uk.co.loadcircle.solidmaps, app id 4972266415214389250 (verified: Console tab title "Dashboard | SolidMaps"). Package availability was explicitly confirmed by the Console before creation.
- ⚠️ AAB upload + listing forms NOT yet done: the automation lane was driving the owner's Edge session, which kept freezing/minimizing (CDP hidden-page trap). Remaining steps are Step 2-4 below (~15 min with the browser in the foreground), then Step 5.

State: everything below is prepared and verified. Console work resumes at Step 2.

## Done (evidence)
- TWA project: `play/twa/` (com.google.androidbrowserhelper 2.5.0, AGP 8.5.2, Gradle 8.7, minSdk 24 / target 34)
- AAB: `play/release/solidmaps-v1.0.1-release.aab` (2.4 MB) — vc1 was burned by Play, so this is a
  fresh rebuild (versionCode = epoch minutes); signed, cert verified:
  `keytool -printcert` = CN=Loadcircle Ltd, SHA256 75:93:FC:6D…6B:57 (= upload fingerprint in assetlinks.json)
  · currency-gate → `RESULT: PASS`
- Digital Asset Links: https://solidmap.app/.well-known/assetlinks.json → 200 (deployed both Pages projects)
- Store assets: icon-512, feature graphic, 3 phone screenshots 1080x2160 (real captures of production)
- Listing copy + Data safety answers: `play/LISTING.md`
- Rebuild command (from `play/twa`):
  `JAVA_HOME="/c/Program Files/Eclipse Adoptium/jdk-17.0.19.10-hotspot" /c/DEV/tools/gradle-8.7/bin/gradle --no-daemon -PandroidStoreFile="C:/DEV/secrets/loadcircle-upload.jks" -PandroidStorePassword=<vault> bundleRelease`

## Step 1 — Create the app (Console → All apps → Create app)
- Name: `SolidMaps`; default language: en-GB; App or game: App; Free or paid: Free.
- Declarations: all No (no ads at listing level, not a news/gov/health app) → Create app.

## Step 2 — Internal testing (do this first)
1. Testers: create email list (owner + haulagehustle).
2. Releases → Internal → Create new release → upload `play/release/solidmaps-v1.0.1-release.aab`
   (drag into the bundle uploader; the aab-upload-chooser kit in C:\DEV\play-console-lane\scripts
   handles the OS file dialog if needed).
3. Release name auto-fills 1.0(1) — verify the ROW shows the new bundle (always-update-the-release rule).
4. Roll out → opt-in link → install on the owner phone.

## Step 3 — First-install verification (on device)
- App opens FULLSCREEN (no browser chrome) — requires Step 5's fingerprint to include Play's signing key.
- Plan a route, start navigation, check voice + GPS puck, delete account in-app.
- Legal pages open from the app; airplane-mode behaviour: shell loads, honest map toast.

## Step 4 — Store listing + App content
- Paste `play/LISTING.md` into Main store listing; upload the 4 graphics.
- App content forms: paste answers from LISTING.md (privacy URL, data safety, rating questionnaire,
  ads=no, IAP=no). All rows must go green before any production send.

## Step 5 — assetlinks two-step (CRITICAL for TWA fullscreen) — DONE ✅
Play App Signing re-signs the delivered app with a NEW key.
1. App signing key SHA-256 = `6E:04:A2:47:D2:F7:8E:60:7C:0A:E3:B4:6F:E1:C2:2B:53:DD:01:43:AD:7E:5F:04:94:CD:53:C1:77:DE:7E:1B`.
2. Appended to `public/.well-known/assetlinks.json` (upload-key fingerprint kept) → redeployed both
   Pages projects → verified live: https://solidmap.app/.well-known/assetlinks.json shows BOTH.
3. Remaining: reinstall the app on device → opens fullscreen. If the fingerprint ever changes, re-copy
   it from Console → Release → Setup → App signing and repeat step 2.
(Sideloaded/internal builds signed with the upload key keep working — both fingerprints are listed.)

## Step 6 — Production staging (owner's click)
- Production → Create release → same AAB → countries: **United Kingdom + Ireland** (the self-hosted
  Valhalla engine now covers the GB+Ireland tile set, so truck routing is live for both) → Save →
  "Send 1 change for review" = OWNER'S CLICK ONLY.

## Known gaps (documented, accepted for v1)
- Only 3 store screenshots (minimum met); capture walk-mode + live-nav + search shots from the real
  device this week and add — the truck shot's map area went black in the emulated webview (capture
  environment limitation, not the product — browser session evidence in docs/launch-audit.md).
- Pro checkout absent (by design until Valhalla); "IAP: No" must be revisited when Pro ships.
- Data safety "deletion URL": privacy page route only — a dedicated /delete page is a post-launch task.
