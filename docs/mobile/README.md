# KeepWise iPhone and Android apps (Team 13)

Lane: `mobile/**`, `docs/mobile/**`, `.github/workflows/mobile.yml`. Also the app shell and the share-to-check
entry (taken over from Team 1 on 7 Dec 2026, agreed with the coordinator). The Mac companion stays with Team 9.

## What the apps are

A Capacitor 9 shell (`mobile/`) with a home screen bundled in the app (`mobile/www/`) and the KeepWise website
opened inside the app for everything else. Only `keepwise.uk` can load inside the app (iOS app-bound domains,
Capacitor `allowNavigation`); other links open in the phone's browser.

What the apps do that the website can't (App Store rule 4.2, "minimum functionality"):

| Feature | iPhone | Android | Where |
| --- | --- | --- | --- |
| "Check with KeepWise" in the share sheet: share a text or link from Messages, WhatsApp, Mail, Safari and it opens in the scam checker | Share extension `CheckThis` | `SEND text/plain` alias | `ios/App/CheckThis/`, `MainActivity.java` |
| Family check-in reminder (off, monthly, every 3 months) as a local notification, no server | yes | yes | `www/app.js`, `www/logic.js` |
| Emergency contacts that work with no connection, with tap-to-call | yes | yes | `www/emergency.html` |
| Home screen that opens instantly and offline | yes | yes | `www/index.html` |

Planned next: share a screenshot into the checker (needs an in-memory hand-over agreed with Team 5, not a URL),
Face ID / fingerprint lock for the household plan, widgets.

## The share-to-check contract (agreed with Team 5, PR 41)

The app opens `https://keepwise.uk/library/check#share=<encodeURIComponent(text)>`. The text is in the fragment, so
it never reaches the server or its logs. Cut at 4,000 UTF-16 units. The checker fills the box without running the
check, then clears the address. iOS hands the text from the extension to the app through the app group
`group.uk.keepwise.app` (one item, read once, dropped after 10 minutes).

## No buying inside the apps

Apple still bans UK apps from linking to web payment (the CMA's steering rule was consulted on in July 2026 and is not
decided). So the apps never show prices or a way to buy: members buy on the website and sign in. Both apps:

- block `/checkout`, `/pricing` and `/api/billing` on KeepWise hosts (`StoreRules` in `KeepWiseBridge.swift` and
  `StoreRulesPlugin.java`), and
- hide every element marked `data-kw-buy` and add the class `kw-store-app` to `<html>`.

**Before the first store submission, the site owners must mark every price, buy button and "join" link with
`data-kw-buy`** (Team 2: `BuyBox`, pricing, checkout links; Team 1: `SiteHeader`, `SiteFooter`; Team 7: homepage;
others: `StartSafetyCheck`, `FirstPhonePlan`, `LibraryLocked`, `what-you-get`, `how-it-works`, `sample`, `checklist`,
`concierge`). `LibraryLocked` (the non-member page) must not say "buy on our website" inside the app either: the
`kw-store-app` class lets it show "Sign in to your membership" only. When the CMA rule lands, revisit.

## Privacy

- No analytics, no tracking SDKs, no ads. Plugins: `@capacitor/app`, `@capacitor/local-notifications` only.
- Reminder choice stays on the phone (`localStorage`). Shared text stays on the phone until the checker reads it.
- Android: no cloud backup or device transfer of app data (`allowBackup=false`, `data_extraction_rules.xml`).
- iOS: `ITSAppUsesNonExemptEncryption=false` (HTTPS only), so no export compliance paperwork.

## Building

```sh
cd mobile
npm ci
npm test                         # store rules, share link, reminders, offline page vs app/emergency
node scripts/configure.mjs       # store builds: https://keepwise.uk (default)
node scripts/configure.mjs https://keepwise-preview.ben2harwood.workers.dev   # test builds only; don't commit
npx cap sync
node scripts/icons.mjs           # redraw icons and splash from the KeepWise mark (needs Playwright)
```

CI (`.github/workflows/mobile.yml`) runs the tests, builds a debug APK (downloadable from the run for testing on an
Android phone) and an unsigned iPhone simulator build with Xcode 26 on GitHub's free macOS runner. Signed builds and
store uploads: `docs/mobile/RELEASE.md`.
