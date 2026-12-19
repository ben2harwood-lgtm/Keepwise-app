# KW162 spike: can a web page read a family filter?

Team 9 Device checks · 7 December 2026 · plan of record rev 4 (KW162 browser protection test, KW163 home network check)

## Question

Can a plain web page, on any phone, tablet or laptop, tell whether a family DNS filter blocks the provider's published
harmless test addresses, and separate a block from an ordinary failure? If not, the capability is dropped.

## Answer: yes, for filters that block Cloudflare's published test sites, with stated limits

**How.** Cloudflare publishes two test URLs for 1.1.1.1 for Families (`https://malware.testcategory.com/` and
`https://nudity.testcategory.com/`) and says a filtered lookup answers `0.0.0.0`
([set-up guide](https://developers.cloudflare.com/1.1.1.1/setup/), checked 7 Dec 2026). Without the filter, both serve a
small Cloudflare test page whose logo is at `/static/gateway-logo.svg`. A page can load that logo as an image (no
CORS needed, nothing read from it) and see only whether it loaded and how fast.

**Telling a block from an ordinary failure.** A failed load counts as "blocked" only when all of these hold:

1. KeepWise's own image loads before and after (the connection works);
2. a neutral image on another site (`https://check.keepwise.online/control.svg`, KeepWise's own Cloudflare Pages site; was Wikimedia Commons until Dec 2026) loads before and after, so an extension,
   ad-blocker or network that stops all other-site images isn't read as a filter;
3. the browser says it is online;
4. both tries of the test image fail, half a second apart, and fail fast (within 1 s; simulated blocks took 1 to 17 ms;
   real-device runs must confirm the limit): a `0.0.0.0` answer, a not-found answer or a refused address fails at
   once, while a broken or slow network times out;
5. KeepWise's server fetched the same test image as a plain SVG within the last minute (20 s after any problem)
   (`/api/set-up-check/reference`), so an outage or error page at the test site is never read as a block.

Any load means "reached", which is conclusive on its own: one load and one failure is still "reached" (often a second
DNS address that doesn't filter), and the result says so. Everything else is "Couldn't verify", with the reason.

**Result words** (plan of record): "Block observed in this browser on this network", "Expected block absent",
"Couldn't verify", plus "No block observed for Cloudflare's test sites" when the adult chose "Another filter, or I'm not
sure" (no expectation, so no "expected" claim). Every result shows the browser, the adult's own network label and the
time. It never claims the whole device, other apps or other networks.

## Evidence so far

`tests/device-checks/spike/spike.mjs` runs the real probe and classifier in headless Chromium, with DNS answers
simulated by `--host-resolver-rules` (no real filter, no internet). Run 7 Dec 2026 after the Neon review fixes, all 9
scenarios as expected:

| Scenario | Result | Test image tries |
| --- | --- | --- |
| Filter on (DNS answers 0.0.0.0) | Block observed | failed 5 ms, failed 3 ms |
| Filter off (test site reachable) | Expected block absent | loaded 6 ms, loaded 5 ms |
| Test site down for everyone (503), server sees it down | Couldn't verify | failed 6 ms, failed 3 ms |
| Test site down, server reference unavailable | Couldn't verify | failed 2 ms, failed 2 ms |
| Address refused at once (no route or firewall reject) | Block observed | failed 17 ms, failed 4 ms |
| Test site never answers | Couldn't verify | timed out, timed out (16.5 s) |
| Not-found answer (NXDOMAIN-style block) | Block observed | failed 2 ms, failed 2 ms |
| Blocker stops all other-site images | Couldn't verify | failed 4 ms, failed 3 ms |
| Connection lost (KeepWise image fails too) | Couldn't verify | failed 2 ms, failed 6 ms |

Unit tests (`tests/device-checks/browser-check.test.tsx`, 70 tests) cover every classifier branch, the home network
comparison, the saved-results parser and the server reference cache.

## Limits (shown to the adult)

- Only this browser on this network. Other browsers and apps, other devices and other networks are not checked.
- Filters that use their own block lists (many broadband and mobile network filters) may not block Cloudflare's test
  sites even when on. So "Expected block absent" is only claimed when the adult says they set up a Cloudflare filter.
- A browser's own secure DNS, a VPN or iCloud Private Relay can make this browser differ from other apps. The result
  then truthfully describes this browser.
- Blocking these test sites doesn't mean every harmful or scam site is blocked. An extension or ad-blocker that lists
  the test sites themselves, or a work or school network, can also cause a block; the result says so.
- Anything on the network that refuses the test site at once reads as a block on this network. That is true, and the
  copy never says which filter did it.
- Residual risk: the test site failing fast for this browser only while KeepWise's server reaches it (for example a
  regional fault at the test site). Two spaced tries, the other-site control and the one-minute reference keep this rare; it would show as "Block
  observed" for that run.

## Still needed before release (the capability stays `dark`)

- **Real devices** (G-MAC / G-ADULTS style gate): on at least one iPhone (Safari), one Android phone (Chrome) and one
  laptop, run filter on (1.1.1.3), filter off, and broken connection, on home Wi-Fi and on mobile data. Free: no device
  purchase, uses a family's own phones. Antigravity's device and browser matrix walk can record the laptop runs.
- **Adults** try it and explain the result and its limits back.
- **Hosting:** `/library/x/browser-check` and `/api/set-up-check/reference` join the launch list only at release
  (owners of `lib/launch.ts`).
- **Privacy page** line for the test-site image loads (Team 2 owns `app/privacy/**`).

## Home network check (KW163)

Runs on home Wi-Fi and mobile data in the same browser are compared (latest of each, kept in this browser only):
filtered on both → probably set on the phone; home only → probably the router or broadband; mobile only → probably
the mobile network; neither → no block observed. Always worded as an inference, never as an observed setting. The
router walkthrough is dated (sources checked 7 Dec 2026), every tick reads "Marked complete by you", and it warns
that some broadband hubs don't allow DNS changes.
