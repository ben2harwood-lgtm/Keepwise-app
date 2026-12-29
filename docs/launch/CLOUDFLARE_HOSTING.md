# Keepwise on Cloudflare Workers Free

Same pattern as JobGuard (`docs/operations/cloudflare-hosting.md` in that repo). Keepwise no longer deploys to Vercel (Ben, 25 Nov 2026): `deploy.sh` and `.vercelignore` are gone. Roll back by restoring the previous Worker version under the Worker's Deployments tab (or `wrangler rollback`).

- Set `KEEPWISE_RELEASE` (`r0`, `r0m` or `r1`) for every production build. Without it the build stops.
- Build: `npm run build:cloudflare` (OpenNext 1.20.12 runs `next build --webpack`, then makes `.open-next/worker.js`).
- Local check, no login and no deploy: put made-up values in `.dev.vars` (git ignores it), then `npm run preview:cloudflare`.
- Size and start: `node scripts/cloudflare/worker-limits.mjs` after a build. Cloudflare allows 64 MiB uncompressed and one second to
  start on every plan ([limits](https://developers.cloudflare.com/workers/platform/limits/)). It [dropped the 3 MB compressed limit](https://developers.cloudflare.com/changelog/post/2026-09-04-increased-worker-size-limit/)
  on 4 September 2026. The check warns from half of each limit.
- `NEXT_PUBLIC_*` settings (brand, prices, seller details, app address) are baked in at build time. Set them as
  build variables, not only as Worker variables, or the site shows "to be confirmed" and checkout stays closed.
- Server settings (`APP_URL`, `SUPABASE_*`, `BILLING_MODE`, `STRIPE_*`, `MEMBERSHIP_ACCESS_DAYS`) live in the Cloudflare
  dashboard (plain values) and `wrangler secret put` (keys). `keep_vars` keeps them across deploys; `wrangler.jsonc` holds no settings.
- Workers Free allows 10 ms CPU per request. A build or local run cannot show CPU time: check Worker CPU stats on a
  hosted test-mode run before switching, and keep the switch pending if pages go over.
- Deploying (`npx opennextjs-cloudflare deploy` or connecting the repo) is Ben's step: it needs his sign-in.
- The Worker has no public `workers.dev` or preview address (`wrangler.jsonc`), so a deploy shows nobody anything until
  keepwise.uk is added as a custom domain. Add www.keepwise.uk too: `middleware.ts` forwards it to keepwise.uk.

## Quiet opening

On keepwise.uk visitors get one "opening soon" page (`lib/holding.ts`) unless the Worker setting `KEEPWISE_HOLDING` is exactly
`off`. A missing or mistyped setting, or a rollback to a version without it, keeps the site closed. Sign-in, the privacy,
terms, trust, account, unsubscribe and invitation pages and urgent help stay open. The store apps and signed-in people get
the real site. Nobody can buy, upgrade or restart a cancelled renewal, and nothing is indexed. `KEEPWISE_HOLDING=1` shows
the page on any address, for testing.

**One full launch (Ben, 28 December 2026).** There is no separate free opening. Everything opens together once the iPhone app is
through. A build for keepwise.uk stops unless `npm run release:ready` has passed on that exact commit, with the build's own settings
(`KEEPWISE_RELEASE=r1`, `APP_URL` and `NEXT_PUBLIC_APP_URL` set to https://keepwise.uk). It runs every test, and checks that no
correction or launch feature is still switched off, the privacy notice is finished and buying is ready. A build without that pass
can't open keepwise.uk, whatever its settings say. The pass is for that commit and those exact settings, and lasts a day, so build
straight after it. Give the settings in the environment, not in an `.env` file. Only that build goes on keepwise.uk, so no old
words are ever on that address. Until then, test on another address, and don't add any other domain to the live Worker.

1. Before adding the domain, check that `KEEPWISE_HOLDING` is not `off` on the deployed version. The release is `r1`. Pages
   built in advance (the home page, the site header) can't tell that the page is up, so invited families and the app stores' reviewers
   see buying links that lead nowhere until the site opens. Tell them. The zone must have no "Cache Everything" rule for pages, which could keep a hidden page
   and show it to visitors, and no rule that forwards keepwise.uk to www.
2. Add keepwise.uk and www.keepwise.uk. Open both straight away in a private window: each must show the "opening soon" page.
   Check /emergency, /first-hour and /privacy as well, and /sign-in.
3. To open the site with sales, first switch on `SUBSCRIPTION_BILLING_READY` (Ben's paid release decision). Until then an `r1`
   build keeps the "opening soon" page on keepwise.uk whatever this setting says. Then deploy the `r1` build, then set `KEEPWISE_HOLDING` to `off` and deploy that change in
   the dashboard. The setting itself needs no rebuild. Opening is Ben's decision.
   **On the day, before setting it:** if this build's pass is more than a day old, run `npm run release:ready` again on the same
   commit with the same settings. If it doesn't pass, don't open. If anything had to change, build and deploy again first.
4. To close it again, delete the setting and deploy that change in the dashboard. After any rollback, open the site in a
   private window: a version from before this page existed (or one with the setting at `off`) shows the whole site. The same goes for going back to an older version that did pass: run `npm run release:ready` on its commit
   first, however lately it was the live site. Never put a version from before the opening-soon page back on the public address. If you can't, close the site as above until you can.
