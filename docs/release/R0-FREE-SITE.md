# Release card R0 — free site

**On hold.** Ben gives the release-specific go and a different owner makes the release change. This card switches nothing on. See master plan rev 3.2, sections 3, 3.1 and 7.4.

## Free routes

[`lib/release.ts`](../../lib/release.ts) defines the complete R0 page list.

- Exact paths (16) include `/`, `/start`, `/plan`, `/checklist`, `/sample`, `/emergency`, `/terms`, `/privacy`, `/code-word`, `/first-hour`, `/topics`, `/everything-we-cover`, `/guides`, `/trust`, `/what-you-get`, `/how-it-works`.
- Page families (4) include `/topics/*`, `/apps/*`, `/guides/*`, `/trust/*`.

Each family covers existing pages below its prefix. Only the exact list opens a family root, so `/apps` stays closed. Trailing slashes are ignored. Root static files such as `/robots.txt` and `/sitemap.xml` are separate from the page count.

## Switch and exclusions

Build with `KEEPWISE_RELEASE=r0`. Leave `KEEPWISE_PREVIEW`, `KEEPWISE_STUDY` and `LAUNCH_ALL` unset. Preview bypasses the R0 filter. [Next config](../../next.config.mjs) fixes the release at build time for both prerendered pages and [middleware](../../middleware.ts). A runtime change cannot switch the build.

- R0 returns 404 for other pages and APIs even with `LAUNCH_ALL=1`. Check `/pricing`, `/checkout/*` (including renewal), `/sign-in`, `/auth/*`, `/account`, `/account/*`, `/api/account/*`, `/api/billing/*`, `/api/events`, `/library` and `/library/*`.
- `/family-pact`, `/course`, Academy, the scam checker and all capability pages stay closed.
- Keep live charging closed. Pages hide purchase, library and account links and the price section. The first-phone answers stay in the browser and `/plan` skips account and membership lookups.
- Interest list, email reminders and search console submission remain outside R0. Keep the emergency signpost and `lib/signpost.ts` pinned.

## Evidence and rollback

Run `npx vitest run --maxWorkers=1 --minWorkers=1 tests/r0 tests/release-links.test.tsx` offline. The tests compare this list with both release constants, check middleware decisions and check rendered internal links against concrete routes, including a sample plan after `/start`. A passing render or the [December 5 walk](../qa/r0-free-site-2026-12-05.md) cannot certify a deployed build.

Keep the release on hold until the M0-FREE operator and independent checker record all three items for the same candidate.

| Evidence | Status | What to record |
|---|---|---|
| Free build | Pending | Commit, Cloudflare Worker version ID, verified URL and R0 settings |
| Enabled links | Pending | On that build, visit every exact page and every published descendant in all four families. Walk every enabled link, including mobile menus, footer, generated plan, fragments and external destinations. Record date, checker, pages, links and failures. Verify closed routes still return 404. Resolve failures before release and repeat after any rebuild. |
| Rollback build | Pending | Name the last verified free-only Worker version ID and commit. Confirm it is available and the disable switch works. |

For rollback, the M0-FREE operator restores the recorded version using the [hosting runbook](../launch/CLOUDFLARE_HOSTING.md). If no verified free build is available, use the hosting disable switch and keep the site offline. Never roll back by unsetting `KEEPWISE_RELEASE` and rebuilding. That selects the ordinary launch list and requires separate approval.

## Other checks before Ben’s go

| Item | Owner |
|---|---|
| Home page copy to the R0 contract, including worry choices, one adult example near the top, no dated "coming" promises, updated titles and search previews | FIN-HOME |
| Terms, privacy and company details wording approved for a free-only site, rehearsal and first-phone sale copy removed | Ben (G1) with legal/offer copy owner |
| Trust page v1 and claims register entries for every public claim | FIN-TRUST, FIN-CLAIMS, Ben approves |
| Free-site hosting on the verified domain with monitoring, alerts and disable switch | M0-FREE (needs Ben's domain and hosting steps) |
| X1 accessibility, X2 privacy, X3 sources and wording, X4 task walks on the enabled scope and defensive checks (KW151) | Independent checkers |
| `/checklist`, `/sample`, `/plan` proven on a phone, signed out, no email and print works | X4 |
