# SolidMaps

Turn-by-turn navigation with automatic rerouting, live parking intelligence and
commercial HGV (height / weight / width / axle-load) routing across Great Britain
and Ireland. The Android app is a Trusted Web Activity (TWA) shell over the same
web app, so most changes ship as a web deploy — no AAB rebuild.

## Layout

| Path | Contents |
| --- | --- |
| `app/` | Next.js App Router pages (static export). `/` is the map, `/pricing` the plans. |
| `components/` | UI: map, route planner, pricing, modals. |
| `lib/` | Client helpers (auth, API client, Pro entitlement hooks). |
| `shared/` | Types, routing adapters and `plans.ts` — the single pricing source of truth. |
| `worker/` | Cloudflare Worker `solidmaps-api` (D1 + KV) and its `migrations/`. |

## Local development

```powershell
npm install
npm run dev            # http://localhost:3000
```

`npm run dev` and `npm run build` first run `sync:assets`
(`sync:routewasm` + `sync:maplibre-worker`).

## Checks

```powershell
npm run typecheck        # tsc --noEmit (app)
npm run typecheck:worker # tsc -p worker/tsconfig.json
npm run build            # static export -> out/
```

## Deploy

The site is a static export deployed to Cloudflare Pages, and the API is a
Cloudflare Worker. A `git push` does **not** deploy anything.

Production: **https://solidmaps.app** (Pages project `solidmaps-site`; the
`solidmaps` project mirrors the same output). The legacy `https://solidmap.app`
stays live and CORS-allowed during the cutover, then redirects to the canonical
domain — see the cutover note in `DEPLOY.md` §4.

See **[DEPLOY.md](./DEPLOY.md)** for the full runbook: D1 remote migrations,
worker deploy, the dual Pages deploy (`solidmaps` + `solidmaps-site`, both with
`--branch=main`), and the post-deploy live smoke checklist.
