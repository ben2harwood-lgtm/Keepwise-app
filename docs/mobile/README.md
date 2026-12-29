# KeepWise iPhone and Android apps (Team 13)

Lane: `mobile/**`, `docs/mobile/**`, `.github/workflows/mobile.yml`. Also the app shell and the share-to-check
entry (taken over from Team 1 on 7 Dec 2026, agreed with the coordinator). The Mac companion stays with Team 9.

## What the apps are

A Capacitor 9 shell (`mobile/`) with a home screen bundled in the app (`mobile/www/`) and the KeepWise website
opened inside the app for everything else. Only `keepwise.uk` can load inside the app (iOS app-bound domains,
Capacitor `allowNavigation`); other links open in the phone's browser.

What the apps do that the website can't (App Store rule 4.2, "minimum functionality").
The sharing rows describe the enabled flow. The checker stays off in store builds.

| Feature | iPhone | Android | Where |
| --- | --- | --- | --- |
| "Check with KeepWise" in the share sheet: share a text or link from Messages, WhatsApp, Mail, Safari when enabled | `CheckThis` saves to the app group, then the user opens KeepWise | `SEND text/plain` alias | `ios/App/CheckThis/`, `MainActivity.java` |
| Family check-in reminder (off, monthly, every 3 months) as a local notification, no server | yes | yes | `www/app.js`, `www/logic.js` |
| Emergency contacts that work with no connection, with tap-to-call | yes | yes | `www/emergency.html` |
| Home screen that opens instantly and offline | yes | yes | `www/index.html` |
| Household plan opens with no connection (A4, off until the site sets `KEEPWISE_APP_OFFLINE=1`; see `docs/KW161.md`) | yes | yes | `lib/pwa/worker.js`, `components/household/SavedOnPhone.tsx`; native `openEmergency`, `setPlanSaved`, `planSaved`; and A3's `householdUnlocked` (true only while the lock is on and passed) |
| Home Screen widgets (A5): Who to contact, Next family check-in, Your family code word card. Home Screen only; they hold only the reminder choice and show no names, numbers or code word | not yet | yes | `Widgets.java`, `WidgetData.java`, `WidgetsPlugin.java` (`Widgets.update({ checkIn })` from `www/app.js`, bundled pages only) |
| Share a screenshot or photo into the checker | `CheckThis` accepts one image | `SEND image/*` | `SharedImageInbox`, `ShareImage.java` |

## Household lock (A3, Tier 2, held for review)

The existing in-repo Capacitor plugin `StoreRules` checks buying restrictions first, then checks
`/library`, `/library/household*` and the online `/code-word` tool. The bundle also routes Next client
transitions through document navigation. Only a native-held destination on the configured site can resume.
Emergency contacts and home work without authentication. The home padlock opens the setting.
Turning the setting off or back on requires device authentication.

- iOS uses LocalAuthentication with device-owner policy. Android 11+ uses the platform BiometricPrompt
  with strong biometrics or device credential. Android 8–10 use the system credential confirmation
  because the platform cannot enforce that combination. No new SDK or external plugin.
- With a device credential the plan lock defaults on. Without one the setting is off and the card is
  unavailable. The app stores only the preference in UserDefaults (CA92.1) or private SharedPreferences.
  The OS verifies the user. A session ends on cold start, after five minutes in the background, or after
  five minutes in front with no touch, key or D-pad press while unlocked. On iPhone and iPad, touches and typing both
  count: typing on a hardware keyboard in the page reaches the app through `KeyActivity`, a keydown listener in
  its own content world that only restarts the idle count, at most once every five seconds.
- Account change (Astra Q02 J01-1): the app watches the site's sign-in cookies natively (HttpOnly, so a page can't
  fake them). Each sign-in has its own `kw_adult_session-<id>`, `kw_adult_renew-<id>` and `kw_adult_kept-<id>`, and
  `kw_adult_current` names the one in use, by the website's own rule (`lib/auth/renewal.ts`, `signInHere`); the older
  fixed `kw_adult_session` and `kw_adult_renew` count only while no named cookie is present. It keeps only a SHA-256 of the signed-in account (the
  session token's `sub`) in memory, so the hourly renewal is not a change. A session that expires counts as
  signing out. On sign-in, sign-out or another adult:
  the household re-locks, a Face ID or credential prompt is cancelled, file tickets and print are dropped (and on
  iPhone an open share sheet or print preview closes), a picture waiting for the checker is dropped, plan-saved,
  course resume, the lock-off choice (the lock goes back on) and on Android the chosen save folder are cleared, and
  a protected page on screen is covered and replaced by Home (Android clears Back history once Home loads; iPhone
  can't clear it, so every Back and Forward page from before the change is recorded: a move to one, including a
  back-forward cache restore or the site's own Back link, goes to Home, and swipes stay off while any is left,
  in practice for the rest of the session). The page on screen at the change is recorded too.
  iOS: WKHTTPCookieStoreObserver, reading only HttpOnly cookies with path "/" on the configured site host; a site
  page is shown only after the cookies its response set have been read (so a sign-in that redirects to a protected
  page meets the lock), and again on return to the app. Android: CookieManager, read on each page start, page
  finish, in-page address change, navigation decision and return to the app (it can't see cookie flags).
  A code word or check-in widget tap still on its way is dropped too (emergency help is always kept: an expiring
  session counts as a change, and that page holds no account data), with only its own cover (Android
  widgetPage; iPhone the widget page waiting for the web view), and every widget tap moves the file generation.
  On Android the widget cover, a cover waiting for a page to draw and the safe Home screen all count as covered for
  every file ticket, save, Save as PDF and print check.
- The bundled family card requires a fresh unlock, even with the plan lock off. It shows the callback
  rule from `components/free-tools/CallbackCard.tsx` and links online to the existing tool. The family
  chooses its word aloud. There is no saved word in the household record or the website tool.
- Before release check both platforms with synthetic data. Try denied, cancelled and successful prompts,
  credential fallback, no credential, setting changes, cold start, direct and in-site navigation, Back,
  switching away for 299 and 300 seconds on the dashboard and household page, and the app switcher image.
  Verify that the card hides on leaving, and reach offline contacts from home and from the lock screen.
  Hold CLM-8800 through CLM-8815 for Ben and require independent Tier 2 review.

## The share-a-screenshot contract (agreed with Team 5, PR 41)

The app shrinks the image on the phone (longest side 2,000 px, turned upright, JPEG 0.85, at most 4 MB), opens
`/library/check#share-image` (no data in the URL), and once that page has loaded runs `www/share-handover.js`. That
script dispatches `window.dispatchEvent(new CustomEvent("kw:share-image", { detail: { type, dataUrl } }))` once the
page sets `window.__kwShareImageReady = true`, checking every 500 ms.

On iPhone the picture never waits inside the page: the app asks the page every 250 ms whether
`__kwShareImageReady === true`, and at the moment it says yes the app checks again that the picture's share request
is still the newest (a newer request, even one that failed in the share sheet, drops it), that the page is still the
checker and that the deadline hasn't passed, and only then runs the script, with a deadline a quarter of a second
away (never past the picture's own cutoff) so it dispatches at once or gives up (`ShareDelivery` in
`KeepWiseBridge.swift`, unit-tested in AppTests). Leaving the app while a picture is waiting drops it and shows the
"couldn't check" note on return, since sharing anything else means leaving the app.
Android runs the script at page load; a newer share reaches the same process at once and runs the cancel script.

- **Right page only:** only `https://<the app's own site>/library/check` gets it. The apps check scheme, host, path
  and `#share-image` before running the script, and the script checks `location.origin` and the path again. After
  any other page load (a redirect, an error, a different page) the waiting picture is dropped.
- **One-use id:** every delivery is `{ type: "image/jpeg", dataUrl, id }` with a fresh UUID, so the checker offers
  each picture once and ignores re-sends (PR 41, a401026).
- **Deadlines in real time:** each picture gets a deadline 30 seconds after the app takes it from the share sheet
  (on iOS also never more than 2 minutes after it was shared).
  The apps drop a waiting picture once its deadline passes (also when they come back from the background), and the
  script gives up after 10 seconds or at the deadline, measured by the clock rather than by counting timers, so a
  paused web view or a sleeping phone never delivers an old picture late. On giving up, the checker page shows
  "KeepWise couldn't check the picture you shared, and it wasn't kept"; if the app drops an expired picture itself,
  it shows the same message on its home screen.
- **Newest share wins:** any new share (text or picture) cancels a picture still waiting, in the app and in the
  page. If the checker is already open, the app runs the script straight away (a `#` change alone doesn't reload).
  On iOS each share request records a fresh request id before it reads anything and saves its result only while it
  is still the newest; the app cancels anything it is still waiting to deliver whenever a newer request has started,
  even one that then failed. So a failed share can never let an earlier picture through.
- The page must set `__kwShareImageReady = true` only after its listener is attached, and back to `false` when the
  checker unmounts (PR 41 does both).
- **Android** keeps the picture in memory only. It reads only `content://` pictures from other apps (no
  user-qualified authorities; never a provider KeepWise owns, checked by owner), reads each picture once with a
  40 MB cap, and does the work off the main thread; a newer share cancels an older read. **iOS** keeps it in one
  file in the app group's Caches folder (excluded from backup, file protection on, claimed by rename and deleted once
  read). A picture older than 2 minutes (text: 10 minutes) is never handed over, and is deleted the next time
  KeepWise starts or comes forward. If KeepWise is never opened, iOS may clear it with other caches.
- **Checker off.** Builds omit `--checker-live`. The home screen hides the checker, Android has no SEND alias,
  and the iOS archive has no share extension or wake-up scheme. Nothing is sent to the checker.
  If a stale intent reaches the app, Android reads shared text and the stream URI if present, then clears the intent before checking the flag
  (`SharedPayload.take` in `MainActivity.openShared`). With the flag off, it stops before reading image bytes.
  If an older extension still runs, iOS records a request ID and time locally (`ShareRequest.begin`) before checking the flag. The extension
  says "opens soon" and returns without reading the shared text or image.
  No shippable build may have the flag on until the checker is live. See RELEASE.md.
- If the picture can't be read, the app shows a note on its home screen ("KeepWise couldn't read that picture")
  rather than failing silently. The checker reads the picture with its own on-device OCR.

## The share-to-check contract (agreed with Team 5, PR 41)

The app opens `https://keepwise.uk/library/check#share=<encodeURIComponent(text)>`. The text is in the fragment, so
it never reaches the server or its logs. Cut at 4,000 UTF-16 units; a cut share adds `&cut=1` after the encoded text
(`#share=<encoded>&cut=1`), so the checker asks for the full message instead of answering "nothing matched" (PR 41,
7d427e5). Screenshots are always sent as `image/jpeg` with JPEG bytes (the checker accepts PNG and JPEG only). The checker fills the box without running the
check, then clears the address. iOS hands the text from the extension to the app through the app group
`group.uk.keepwise.app` (one item, read once, dropped after 10 minutes).

For the checker-enabled release (Q02 J01-8 to J01-12; the checker stays off until approved). All of this is on
iPhone; Android has the J01-8 parts, as noted:

- Shared text no longer goes in the address. The app opens `/library/check#share-text` (a marker only) and hands the
  text over in memory with `www/share-text-handover.js`: a `kw:share-text` event with `{ text, cut, id }`, a one-use
  id, only on the checker on the app's own site, before a deadline. It uses the same ready flag and cancel script as
  screenshots. Android does the same (`ShareLink.handOverScript`) and no longer builds a `#share=` link; the Home
  screen's own check box (`www/logic.js`) still does, for text typed there.
- A waiting share is shown only after the family answers "Check it" in the app (CLM-418-003 to 005, pending). "Not
  now", leaving the app, a newer share or an account change drops it. An account change or sign-out also clears the
  extension's folder and leaves a checker page that is on screen. Android asks the same question with the same
  approval switch (`ShareHold.APPROVED`), for text and pictures, and drops the held share on leaving the app, a newer
  share, emergency help, a widget or reminder tap, and an account change (which also leaves a checker page on screen).
- The extension and the app take a file lock (`share.lock`, flock) in the app group around starting a request and
  around checking and saving a result. An owner marker that can't be rewritten authorises nothing.
- The extension collects message text and links separately from every attachment, then removes repeats, then cuts
  to 4,000. Reading has a 20-second deadline, Done always shows, and a waiting share has its own expiry timer.
- Freshness uses elapsed time since boot (with the boot id), and records dated in the future are refused.

## No buying inside the apps

Apple still bans UK apps from linking to web payment (the CMA's steering rule was consulted on in July 2026 and is not
decided). So the apps never show sales offers or a way to buy: members buy on the website and sign in. Four layers, so it
fails closed:

1. **Server:** `middleware.ts` answers 404 to `/pricing`, `/checkout/*` and `/api/billing/*` for any request whose user
   agent carries `KeepWiseApp/` (`lib/store-app.ts`). Next's client-side `<Link>` navigations fetch through middleware
   too, so they get nothing.
2. **Native navigation:** `StoreRules` (Swift in `KeepWiseBridge.swift`, Java in `StoreRules.java`, unit-tested) cancels
   those paths however written (case, `//`, `..`, percent-encoding) and anything on `stripe.com`.
3. **Page guard:** `www/store-guard.js`, injected at document start (iOS `WKUserScript`, Android
   `addDocumentStartJavaScript`), hides `[data-kw-buy]`, BuyBox's `[data-buy]`, links to the buying paths or Stripe,
   and membership price text. It rechecks navigation and hydrated content. Only marked existing commitments
   on Account and its receipt page can retain a recurring amount.
4. **Tags:** mark sales quotes and buy elements `data-kw-buy`. The root layout sets the store class before
   first paint even when Android injects the guard after load. Keep `data-kw-commitment` on the member's
   own renewal or receipt sentence only. Never wrap a paid receipt link in a buy marker.

On Account, the server leaves the amounts of past payments out for the apps. Their dates and status, the renewal price and
terms, cancelling, refunds and the receipt links stay.

Before the first submission, walk the app signed out and signed in: no sales offers or buy buttons. Check existing renewals and receipts.

## Sign-in that stays and course resume (A6)

- **Sign-in survives a restart, for its own length only.** The website's sign-in cookie (`kw_adult_session`) is
  persistent: `lib/auth/complete.ts` sets it to expire when the sign-in token does, and never after one hour
  (`SESSION_MAX_AGE` in `lib/auth/policy.ts`). It is not renewed. iOS keeps the web view on the persistent
  `WKWebsiteDataStore.default()` (`KeepWiseBridgeViewController.webViewConfiguration`); Android writes cookies to
  disk with `CookieManager.flush()` whenever the app leaves the screen (`MainActivity.onPause`). Neither app sets,
  reads or extends a cookie. Sign-out still clears it on the website.
- **"Continue where you left off".** Course progress stays in the website's own storage (`COURSE_PROGRESS_KEY`).
  When the website's Home tab opens the bundled home, it passes only the number of the session to resume
  (`openHome({ course })`, 0 for none). Both apps accept only 0 to 10 and keep that one number natively
  (`CourseResume` in `KeepWiseBridge.swift`; `StoreRulesPlugin.java`, app-private preferences, never backed up).
  `www/course.js` asks for it (`courseResume`) and shows the card. "Forget progress on this device" also calls
  `forgetCourse`, which clears it at once. The wording is pending Ben's approval (CLM-9611, CLM-9612), so store
  builds hide the card until `APPROVED` is set in `www/course.js`.
- **Help works offline from website pages.** In the app, the web tab bar's Help opens the bundled
  `www/emergency.html` (`openEmergency`, a fixed page), so contacts show even on a lesson read offline. Older app
  builds without that method fall back to `/emergency`.
- **Offline lessons.** Inside the app, course pages and the Learn hub ask the website's offline worker
  (`app/kw-offline.js`) to keep the session to resume and the next one, each with its paper version. Only published
  sessions, fetched without cookies, and only while the offline worker is switched on (`KEEPWISE_PWA=1`).

## Known risks for the first version

Home Screen widgets and reminders (A5, PR 418). Accepted for the first version and written down here; each needs code
before it is closed.

- **J01-5: the countdown can drift from the reminders actually scheduled.** The check-in widget works its count out
  from the reminder choice and the last scheduled date, not from each scheduled reminder's own date. After a time zone
  change the count can be a day out, or end early, until the app home is opened and the reminders are checked again.
  The reminders themselves carry their own dates (each is checked by id and date, and rescheduled if its date changed).
- **J01-6: the widget can keep an old count if the app can't reach it.** The app home tries three times, a second
  apart, to hand the reminder choice to the widget, then stops without telling the family. Until the home is opened
  again, the widget can still show a countdown after reminders are switched off.
- **J01-13: with no screen lock, the code word card can't be opened.** The card needs the phone's own unlock. On a phone
  with no PIN, pattern or password, the code word widget opens a lock screen that says "Still locked. Try again." with
  no explanation of why. This is acceptable for a pilot on phones that have a screen lock; the explanation needs
  approved wording first.

When the site can't be reached (N6, PR 418). Accepted for the first version:

- **A CDN 5xx doesn't count as unreachable.** The app opens the bundled Home only when a load of the site fails at the
  network (no connection, the host can't be found or won't connect, a timeout, a broken secure connection) or gets no
  answer within 8 seconds. If the site's CDN does answer, with a server error page (a 5xx), that page shows instead.
  Treating a main-frame 5xx from the site as unreachable is a follow-up.

## Privacy

- No analytics, no tracking SDKs, no ads. Plugins: `@capacitor/app`, `@capacitor/local-notifications` only.
- Reminder choice stays on the phone (`localStorage`). With the checker off, neither app forwards shared content.
- Android: no cloud backup or device transfer of app data (`allowBackup=false`, `data_extraction_rules.xml` with
  `path="."` on every domain), no cleartext traffic, WebView file and content access off.
- iOS with the checker enabled: shared text waits in one file in the app group's Caches folder, capped at 4,000 units before writing, excluded
  from backup, file protection on, read once and gone after 10 minutes. Shared while offline: the app shows a note
  and drops the text rather than an error page holding it.
- iOS: `ITSAppUsesNonExemptEncryption=false` (HTTPS only), so no export compliance paperwork.

## Building

```sh
cd mobile
npm ci
npm test                         # store rules, share link, reminders, offline page vs app/emergency
node scripts/configure.mjs --launch   # the January store build: accounts, offline plan, Apple purchases on; checker off; don't commit
node scripts/configure.mjs       # the committed default: everything off
node scripts/configure.mjs <the preview host's https address>   # test builds only; don't commit the result
node scripts/configure.mjs --plan-offline   # A4: only once the site sets KEEPWISE_APP_OFFLINE=1; don't commit
npx cap sync
node scripts/icons.mjs           # redraw icons and splash from the KeepWise mark (needs Playwright)
```

The preview host is never written into the repo. Put its https address on the first line of
`mobile/preview-site.local` (git-ignored; copy `mobile/preview-site.local.example`) or set `KW_PREVIEW_SITE`.
`configure.mjs` allows it only then, and writes it into the iOS Info.plist (`KWSite`) and Android strings for that
test build; Android's Gradle build reads the same file (or `-PkwPreviewHost=<host>`) into `BuildConfig.PREVIEW_HOST`.
Store builds have neither, so only keepwise.uk is allowed. `tests/no-preview-host.test.mjs` fails if a
`<name>.<account>.workers.dev` address appears in tracked files.

CI (`.github/workflows/mobile.yml`) runs the tests, builds a debug APK (downloadable from the run for testing on an
Android phone) and an unsigned iPhone simulator build with Xcode 26 on GitHub's free macOS runner. Signed builds and
store uploads: `docs/mobile/RELEASE.md`.

Native unit tests (CI runs both; free runners, no emulator needed):

- Android: `cd mobile/android && ./gradlew testDebugUnitTest`. Plain JUnit for the pure rules (ShareImage, ShareLink,
  StoreRules, PendingShare) and Robolectric for the picture reader (ShareReader: stalled or cancelled providers, the
  40 MB cap, shrinking to 2,000 px, EXIF turning). Robolectric runs real Android classes on the JVM, so these cover
  what instrumented tests would without paying for an emulator.
- iPhone: the `AppTests` scheme (`xcodebuild -scheme AppTests test` on a simulator). ShareDelivery (who gets a shared
  picture, when, once), CheckerPage and ShareLink, the share inboxes and requests (a temporary folder stands in for
  the app group via `ShareStore.directoryOverride`), and shrinking in pixels. `scripts/add-app-tests.rb` made the
  target; add new test files to it in Xcode or re-create it.
