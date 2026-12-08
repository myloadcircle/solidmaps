# SolidMaps monetisation plan — 2026-10-25 (wiring status refreshed 2026-12-08)

## Principles (from the estate's wellness/pricing doctrine)
Small nudges over big features; a free tier that is genuinely useful (the funnel); never price the
core journey out of habit; price references: TruckRoute Pro $9.99 one-off flip, CertPocket £19.99/yr,
Quashkit £6.99 once, Mindfulness $29.99/mo is the anti-pattern.

## Tiers

### SolidMaps Free (the funnel, forever free)
- Turn-by-turn navigation, voice, rerouting
- Car / walk / transit modes
- Parking lookups (basic: nearest bays + names)
- Unlimited searches (rate-limited fairly)

### SolidMaps Pro
| Feature | Status today | Pro shape |
|---|---|---|
| Truck mode (HGV/van profiles) | Gated, engine = OSRM (warnings only) | Valhalla-backed height/weight-aware routing (Phase 6 unlocks this honestly) |
| Height / weight / axle warnings | Coded (warnings) | Included |
| Advanced parking intelligence | Parking exists for all | Pro: max-stay + restriction filters, "compliant for my vehicle" check |
| Offline regions | Not built | Pro: download a region's tiles + routing cache for dead zones |
| Multi-stop routing | Not built | Pro: up to 10 waypoints per route |

## Recommended pricing
- **£4.99/month or £24.99/year** (annual = the anchor; 4 months free vs monthly).
  Rationale: sits between Quashkit (£6.99 once, single-purpose drafter) and CertPocket (£19.99/yr,
  business-critical wallet). Truck drivers get daily utility — subscription is defensible — but the
  market reference (Google Maps/Waze free, TruckRoute Pro $9.99 once) caps tolerance. Launch offer:
  **£19.99 first year** (TRUCKLAUNCH-style).
- One-time lifetime £39.99 as a grandfather option (estate precedent: pro_lifetime in sibling apps).
- Pro is purchasable (Stripe Checkout shipped 2026-12-08). Entitlement is recorded on `users`:
  `subscription_tier` ('free' | 'pro'), `stripe_customer_id`, `stripe_subscription_id`,
  `pro_since`, `pro_until`; `resolveTier()` soft-expires via `pro_until` so renewals re-flip the row
  without a hard downgrade. The truck-routing guardrail still holds: charge only where the app can
  honestly deliver Valhalla height/weight routing (Truck mode stays gated until Phase 6).

## Wiring status — Stripe Checkout shipped 2026-12-08

Stripe Checkout lives in the **existing** worker (`worker/src/index.ts`); there is no separate billing
worker. Same account/CORS boundary as `/api/live/*`.
1. `POST /api/billing/create-checkout` → creates a Stripe `mode=subscription` session for
   `STRIPE_PRICE_ID` and returns `{ checkoutUrl }`. `success_url` is
   `{origin}/?checkout_session_id={CHECKOUT_SESSION_ID}`, `client_reference_id` carries the signed-in
   `users.id`, and `returnUrl` is allow-list checked (`safeReturnOrigin`, no open redirect).
2. `POST /api/billing/entitlement` → `{ sessionId }` verifies the completed session against Stripe,
   flips the user to Pro and mints a token; `{ token }` validates a token against D1 (reload
   persistence); `{}` is an anonymous probe. Always returns `{ isPro, token?, priceLabel }`
   (`priceLabel` = `PRO_PRICE_LABEL`, currently `£4.99/month`).
3. `POST /api/billing/webhook` (alias `/api/stripe/webhook`) → verifies `stripe-signature`, is
   idempotent via the `stripe_events` table, and flips Pro on `checkout.session.completed` /
   revokes on subscription lapse.
4. `POST /api/entitlement/revcat` → native Android exchange against RevenueCat for the same Pro tier.

Client: `lib/useSolidMapsPro.ts` — Web/PWA = Checkout redirect + token hydration; native
Android = Capacitor + RevenueCat (`solidmaps_pro`).

Required secrets/vars: `STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID`, `STRIPE_WEBHOOK_SECRET`,
`APP_ORIGIN`. Tokens are signed with the worker's existing `AUTH_SECRET` (not a separate
`ENTITLEMENT_HMAC_SECRET`), so no extra signing secret is needed.

Still later: Play Billing one-product `solidmaps_pro_yearly` (estate RC/console pattern), price
NET of VAT in console (estate rule), currency gate before any upload.
