# Keepwise on Cloudflare Workers Free

Same pattern as JobGuard (`docs/operations/cloudflare-hosting.md` in that repo). Keepwise no longer deploys to Vercel (Ben, 25 Nov 2026): `deploy.sh` and `.vercelignore` are gone. Roll back by restoring the previous Worker version under the Worker's Deployments tab (or `wrangler rollback`).

- Set `KEEPWISE_RELEASE` (`r0`, `r0m` or `r1`) for every production build. Without it the build stops.
- Build: `npm run build:cloudflare` (OpenNext 1.20.12 runs `next build --webpack`, then makes `.open-next/worker.js`).
- Local check, no login and no deploy: put made-up values in `.dev.vars` (git ignores it), then `npm run preview:cloudflare`.
- Size: `npx wrangler deploy --dry-run` prints the upload and gzip size. Keep gzip within 3 MiB (Workers Free).
- `NEXT_PUBLIC_*` settings (brand, prices, seller details, app address) are baked in at build time. Set them as
  build variables, not only as Worker variables, or the site shows "to be confirmed" and checkout stays closed.
- Server settings (`APP_URL`, `SUPABASE_*`, `BILLING_MODE`, `STRIPE_*`, `MEMBERSHIP_ACCESS_DAYS`) live in the Cloudflare
  dashboard (plain values) and `wrangler secret put` (keys). `keep_vars` keeps them across deploys; `wrangler.jsonc` holds no settings.
- Workers Free allows 10 ms CPU per request. A build or local run cannot show CPU time: check Worker CPU stats on a
  hosted test-mode run before switching, and keep the switch pending if pages go over.
- Deploying (`npx opennextjs-cloudflare deploy` or connecting the repo) is Ben's step: it needs his sign-in.
