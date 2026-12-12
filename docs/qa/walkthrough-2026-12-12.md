# First-phone and urgent-help walkthrough, 12 December 2026

Run against `ultimate` (dev server, headless Chromium). Mobile 375 px and desktop 1280 px, print emulation, offline reload. Source review only for the Mac and store apps. This is a source and browser check, not a test with a family.

## Route walked

Home → "A first phone" → /start questions (age band, child iPhone, adult Android, apps) → /plan.

- Every route returned 200 on mobile and desktop with no sideways scrolling: `/`, `/start`, `/plan`, `/first-hour`, `/emergency`, `/checklist`, `/code-word`, `/family-pact`.
- The Android adult with an iPhone child gets an up-front note: "Your Android phone, your child's iPhone", saying Apple's instructions only cover a parent using their own Apple device and giving the route on the child's phone. The plan states what the equipment allows before the steps start.
- "Something has happened" is now the first card on the home page, visible on a 375 px first screen, above the three choices.

## Gaps found (not fixed here)

1. **Web has no offline help.** The site has no service worker, so reloading /first-hour or /emergency offline fails (ERR_INTERNET_DISCONNECTED). Offline emergency help exists only in the store apps (`mobile/www/emergency.html`, Team 13). Owner: Team 1 (site shell) or Team 13.
2. **Print length.** Printed, /first-hour is 5 pages and /emergency is 4. A reprint should "still make sense without the screen" (12 Dec plan): add a one-page print summary for each. Owners: Team 6 (/first-hour) and the /emergency page owner (none in LANES.md).
3. **No bedtime-check step yet** ("Where will the phone charge overnight?", plan screen 2). /plan gives set-up steps, not the decision-and-print step. Owner: Team 3 (household plan).
4. **/emergency has no link to /first-hour** or to the print version of the numbers. Worth one calm line.
5. **/start and /plan share a heading** ("Four questions, then your first-phone plan") before answers; fine, but the plan page after answers uses "Before you hand it over".

Not walked: a real device combination (needs lab), the Mac companion, and screen-reader use.
