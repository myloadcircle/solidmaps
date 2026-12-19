# Deploying SolidMaps

End-to-end runbook for shipping the SolidMaps web app and the `solidmaps-api`
worker. Everything below runs from the repository root unless stated otherwise.

Stack recap:

| Piece | What it is |
| --- | --- |
| `app/`, `components/`, `lib/` | Next.js 15 static export (App Router, `output: 'export'`). |
| `worker/src/index.ts` | Cloudflare Worker `solidmaps-api` (D1 + KV). |
| `worker/migrations/*.sql` | D1 migrations, applied to `solidmaps-db`. |
| `shared/plans.ts` | Single source of truth for pricing + entitlement. |

The pages are a pure static export, so **a `git push` does not deploy anything.**
Every change must be built and deployed with the steps below.

---

## 0. Prerequisites

```powershell
npm install
npx wrangler login          # once per machine
```

Secrets are set out-of-band and never committed (see `wrangler.toml`):

```powershell
npx wrangler secret put STRIPE_SECRET_KEY
npx wrangler secret put STRIPE_WEBHOOK_SECRET
npx wrangler secret put ROUTING_ENGINE_TOKEN
```

> On this workstation `npx` can stall on registry access. If it hangs, run the
> installed binaries directly instead of the `npx` form shown below:
> `node .\node_modules\wrangler\bin\wrangler.js <args>`,
> `node .\node_modules\typescript\bin\tsc <args>`,
> `node .\node_modules\next\dist\bin\next build`.

---

## 1. D1 remote migrations

Apply every pending migration to the production database:

```powershell
npx wrangler d1 migrations apply DB --remote
```

`0005_plans.sql` is the one that matters for billing. It widens the `users`
entitlement `CHECK` to the six plan tiers and creates the scoped `api_keys`
table. Verify both landed:

```powershell
# api_keys must exist
npx wrangler d1 execute DB --remote --command "SELECT name FROM sqlite_master WHERE type='table' AND name='api_keys';"

# users CHECK must list all six tiers
npx wrangler d1 execute DB --remote --command "SELECT sql FROM sqlite_master WHERE type='table' AND name='users';"

# 0005 must no longer appear as pending
npx wrangler d1 migrations list DB --remote
```

Expected in the `users` DDL:

```sql
CHECK (subscription_tier IN ('free', 'solo_pro', 'solo_lifetime', 'fleet', 'api_growth', 'api_scale'))
```

A legacy `pro` row is rewritten to `solo_pro` by the migration.

---

## 2. Worker deploy

The worker's single config is the repo-root `wrangler.toml`
(`name = solidmaps-api`, `main = worker/src/index.ts`, D1 binding `DB`,
KV binding `CACHE`), so the deploy runs from the repo root:

```powershell
npx wrangler deploy
```

If a worker-local config is ever added (`worker/wrangler.toml`), the equivalent
scoped form is:

```powershell
cd worker
npx wrangler deploy
```

---

## 3. Static export + dual Pages deploy

Build the static export, then publish it to **both** Pages projects — they host
the same output, and `solidmaps-site` owns the `solidmaps.app` DNS:

```powershell
npm run build
npx wrangler pages deploy out --project-name=solidmaps --branch=main
npx wrangler pages deploy out --project-name=solidmaps-site --branch=main
```

`--branch=main` is **required**. The git checkout is on `master`; without an
explicit `--branch`, wrangler publishes to a `master` **preview** environment
(`https://master.<project>.pages.dev`) while production keeps serving the last
`main` build — the site then looks stale after a "successful" deploy.

`npm run build` runs `prebuild` → `sync:assets` (route-wasm + MapLibre worker)
and writes the static site to `out/`. Next.js is configured with
`trailingSlash: false`, so routes export as `out/<route>.html`
(e.g. `out/pricing.html`, `out/privacy.html`).

---

## 4. Post-deploy live smoke checklist

Run against production (`https://solidmaps.app`, API at
`https://solidmaps-api.fbirele.workers.dev`).

> **Domain cutover.** `https://solidmaps.app` is the canonical production domain,
> served by the `solidmaps-site` Pages project. Until that project is attached to
> the domain and answers `200`, the same checks also pass against the legacy
> `https://solidmap.app`, which stays live (and CORS-allowed) during the cutover.
> Do **not** deploy the worker before `https://solidmaps.app` serves `200`: the
> Stripe `success_url`/`cancel_url` point there, and a `522` would strand a paying
> customer after checkout.

### 4.1 Pages / API health — expect `200`

```powershell
foreach ($p in '/', '/pricing', '/privacy', '/api/billing/plans') {
  $r = Invoke-WebRequest "https://solidmaps.app$p" -UseBasicParsing
  "{0} -> {1}" -f $p, $r.StatusCode
}
```

Confirm the landing page carries the pricing copy and the regional note:

```powershell
(Invoke-WebRequest 'https://solidmaps.app/' -UseBasicParsing).Content -match 'Ireland live'
```

### 4.2 Stripe Checkout — live mode, GBP amounts

`POST /api/billing/checkout` returns `checkoutUrl`, `amountMinor` and
`priceLabel`. The deployment bills in **live** Stripe mode, so the redirect
target is a `cs_live_…` session.

| Request | Expected `amountMinor` |
| --- | --- |
| `{ "planId": "solo_pro", "billingCycle": "monthly" }` | `999` |
| `{ "planId": "solo_lifetime", "billingCycle": "lifetime" }` | `5999` |
| `{ "planId": "fleet", "billingCycle": "monthly", "quantity": 5 }` | `9995` |

```powershell
$body = '{"planId":"solo_pro","billingCycle":"monthly"}'
Invoke-RestMethod -Method Post 'https://solidmaps.app/api/billing/checkout' -ContentType 'application/json' -Body $body |
  Select-Object amountMinor, priceLabel, checkoutUrl
```

Assert `amountMinor` matches the table, `checkoutUrl` contains `cs_live_`, and
the session carries `success_url` (back to `/`) and `cancel_url` (`/pricing`).

### 4.3 HGV entitlement gate

| Probe | Expected |
| --- | --- |
| `POST /api/route` with `"mode":"truck"` as free / anonymous | `403` |
| `POST /api/v1/hvg/route` with no `X-API-Key` | `401` |
| `POST /api/v1/hvg/route` with a valid metered key | `200` (Valhalla truck route) |
| `POST /api/v1/hvg/route` with an over-quota key | `402` (+ `X-402-*` headers) |

```powershell
# 401 — no key
Invoke-WebRequest -Method Post 'https://solidmaps.app/api/v1/hvg/route' `
  -ContentType 'application/json' -Body '{"origin":[-0.1276,51.5072],"destination":[-2.5879,51.4545]}' `
  -UseBasicParsing
```

**Always delete any temporary test key immediately after the smoke run:**

```powershell
npx wrangler d1 execute DB --remote --command "DELETE FROM api_keys WHERE key LIKE 'smk_test_%';"
```

---

## 5. One-shot sequence

```powershell
# 1. migrate
npx wrangler d1 migrations apply DB --remote
# 2. worker
npx wrangler deploy
# 3. build + dual Pages deploy
npm run build
npx wrangler pages deploy out --project-name=solidmaps --branch=main
npx wrangler pages deploy out --project-name=solidmaps-site --branch=main
# 4. verify (section 4) and clean up any temporary test keys
```
