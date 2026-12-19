# UI/UX upgrade plan — benchmark + shipped state (2026-10-25)

## Benchmark read (what each rival teaches)
- **Apple Maps**: restraint — one accent, huge type on guidance, controls melt into the map.
- **Google Maps**: search-first layout — the search sheet is the home screen; suggestions as you type
  (SolidMaps has this), bottom sheet that grows with intent.
- **Waze**: driver-mode minimalism — during navigation everything except the next instruction and ETA
  disappears; big tap targets.
- **Arc Search**: onboarding as product promise — 4 short screens, motion, skip in reach.

## Shipped in this round (live on solidmap.app)
1. **Onboarding** (Arc-style): 4 screens — Welcome ("Drive smarter. Park legally.") / Navigation
   ("Real routing. Real voice.") / Parking Intelligence / Ready; skippable via Skip + Esc; dot
   navigation; pop/fade/glow animations with prefers-reduced-motion respect; shows once
   (localStorage `solidmaps_onboarded_v1`). ~20 s, under the 45 s bar.
2. **Brand header**: pin mark in a sky-tinted tile, refined wordmark.
3. **Map chrome**: MapLibre controls + popups dark-themed to the slate shell (rounded, bordered,
   shadowed) — the UI no longer breaks the dark map.
4. **Empty state**: planner shows example prompts ("Camden Market", plus code, lat,lon) when empty.
5. **States inventory**: loading (map spinner + Planning… button), error (map alert + planner error
   line + auth error), route fallback banner (haversine warning) — all pre-existing and re-verified.

## Next (post-launch polish lane, prioritized)
1. **Driver mode** (Waze lesson): during live navigation, collapse the planner sheet to a pill;
   instruction card with 44px+ type, next-turn icon, lane guidance when Valhalla arrives.
2. **Search sheet** (Google lesson): recents + "Home/Work" saved places (uses the existing
  `saved_routes` table), one-tap depart-from-here.
3. **Map onboarding**: first-tilt hint ("drag with two fingers") shown once when pitch control is
   first touched; cluster/3D building toggle in a layers sheet.
4. **Light mode**: Liberty is light; the shell is dark-only — add a slate/light palette pair with
   `prefers-color-scheme` and manual toggle (estate global-readiness bar).
5. **Micro-motion**: route line draw-in animation on plan (`line-dasharray` trick), marker drop
   easing on parking pins.

## 2026-12-10 — benchmark synthesis + refinements applied

Continues the 2026-10-25 read. Same journey, sharper lens: what the two market leaders do at each
step **Home → Search → Destination → Route → Navigation → Arrival**, and what SolidMaps was missing.

### Design-journey read

**Google Maps — the map is the stage; the sheet grows with intent.**
- Home is a search bar plus **two FABs — current location and directions** — over a bottom sheet of
  nearby places; the sheet collapses to a handle and expands as intent sharpens. Content that is not
  a map (attribution, links) keeps its own thin row at the very bottom, *below* the sheet.
- Location permission is asked **in context**, the first time it is actually needed — never at launch.

**Waze — attention-aware minimalism (the driving contract).**
- While guidance is live, everything except the next instruction and ETA disappears. Minimal mode =
  large turn cards, voice-only alerts, extras hidden.
- Driving affordances are sized for motion, not for a stationary thumb: primary type from ~24 pt,
  larger-than-usual targets (well past the 44 px stationary minimum), and clear spacing so a
  mis-tap cannot fire the wrong control.

**monid / Mobbin-style journey pass (method, not screenshots).** Walked the same six steps against
both apps: the map never leaves the screen; chrome retreats to a single row once the user is moving;
the origin is *assumed* (device fix) so the user only ever types a destination.

### Findings against the build (as shipped 2026-12-09)

1. **Overlap — the bottom link row was invisible.** The footer links (What's new · Privacy · Terms ·
   More apps, `bottom-4 right-4 z-10`) sat *underneath* the planner sheet (`bottom-3`, `z-20`). Google
   Maps keeps that row below the sheet; here it was covered.
2. **Driver view still had chrome.** While actively navigating, the "Where to?" bar still held the
   bottom of the screen — Waze removes everything non-essential during guidance.
3. **No current-location affordance.** The planner required a *typed* origin. Google Maps' second FAB
   is exactly this, and Waze defaults the origin to the device.

### Refinements applied (this round)

1. **Planner sheet clears the link row** — `components/RoutePlanner.tsx`: sheet moved
   `bottom-3 → bottom-14`, so the footer row (Google Maps attribution pattern) stays visible beneath
   it in both collapsed and expanded states (it grows upward from its anchor).
2. **Driver mode** — `components/ActiveNavigation.tsx` reports `navigating` up via
   `onNavigatingChange`; `app/page.tsx` holds it and passes `hidden` to `RoutePlanner`, so while
   guidance is live the instruction card is the only chrome (Waze lesson). Restores on Pause/End and
   whenever the route clears.
3. **"Use my location"** — `components/LocationInput.tsx` gained an optional crosshair action;
   tapping it fills the origin with **Your location** (a `RoutePlanner` sentinel resolved to the
   device fix, cached after the first read). Explicit opt-in only — the field never auto-prompts
   (Google Maps FAB + in-context permission pattern).

### Still on the polish lane (unchanged priority)
- Bigger navigation instruction card (24 pt+ type, next-turn icon, lane guidance) — remainder of #1.
- Search sheet: recents + Home/Work saved places from `saved_routes`.
- Light mode; micro-motion.

### References
- [Mobile Navigation UX Best Practices (2026)](https://www.designstudiouiux.com/blog/mobile-navigation-ux/)
- [Mobile Navigation Design: 8 Types & Examples (2026)](https://www.uxpin.com/studio/blog/mobile-navigation-examples/)
- [Navigation UX: Lessons from Google Maps vs Waze](https://codewithme.online/optimizing-ux-for-navigation-lessons-from-the-google-maps-vs)
- [Road Trip Mobile App Design Ideas (driving-mode targets)](https://www.saasfactor.co/blogs/road-trip-mobile-app-design-ideas)
