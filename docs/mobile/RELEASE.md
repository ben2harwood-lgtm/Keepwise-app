# Releasing the apps

**Status (17 Dec 2026):** Apple Developer enrolled (organisation). Google Play sign-up in progress. Signed builds: see below. Still outstanding: Ben's real-device checks and an approved account deletion route are outstanding.
Do not submit the drafts or use the reviewer notes below while these holds remain.

## What Ben does (spends money or signs agreements)

1. Apple Developer Program, £79 a year. Enrol as the organisation named in `NEXT_PUBLIC_LEGAL_NAME`
   (needs a D-U-N-S number, free, 1 to 2 weeks) so the store shows the company name.
2. Google Play Console, US$25 once. Personal accounts made after 13 Nov 2023 must run a closed test with at least 12
   testers opted in for 14 days in a row before production. Organisation accounts (D-U-N-S) skip that.
3. Create the App Store Connect API key and the Play service account, and add them as GitHub environment secrets
   in `store-release` (names below). Claude can't hold these.

## Signed builds (`mobile-release.yml`)

Run **Mobile apps** on `ultimate` first. Both native jobs must pass on the exact commit to sign.
If path filters missed that commit, dispatch `mobile.yml` manually on `ultimate`. If the branch moves,
check the new commit before signing. The release guard uses `actions: read` to check that evidence.

Dispatch **Mobile release (signed)** manually on `ultimate` with a version such as `1.0` or `1.0.1`
(two or three dot-separated numbers). The guard runs tests and checks the committed native config
with the checker OFF. The signing jobs wait for Ben's approval in `store-release`. Upload defaults
to off. When selected, Android goes to Play internal testing as a draft and iOS goes to TestFlight.
The run number sets the version code and build number.

**Build number rule (each upload).** Every upload needs a build number higher than any already uploaded for that
version, or App Store Connect and Play refuse it. The signed archive step passes
`CURRENT_PROJECT_VERSION=<run number>` (and Android's version code), so start a **new** dispatch for every upload:
GitHub's "Re-run" keeps the old run number and its upload is refused. Never upload an archive made by hand from the
committed project, whose `CURRENT_PROJECT_VERSION` stays 1; if one is ever needed, raise `CURRENT_PROJECT_VERSION`
above the last uploaded build first.

Ben runs `mobile/scripts/setup-store-release.sh` on his Mac with GitHub CLI and `jq` installed.
Sign in as Ben and export `BEN_GITHUB_ID` using Ben's independently confirmed numeric GitHub user ID.
Do not derive it from the active CLI session. Setup reads back the sole required reviewer and checks
that the only deployment rule is the exact `ultimate` branch. Resolve any mismatch before retrying.
Keep all signing keys and passwords in environment secrets. Secrets never go in chat.

| Command | Sets |
| --- | --- |
| `android` | `ANDROID_KEYSTORE_B64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` (key made in `~/KeepWise-keys`; back it up offline) |
| `apple --key-file --key-id --issuer-id --team-id` | `ASC_KEY_P8`, `ASC_KEY_ID`, `ASC_ISSUER_ID`, `APPLE_TEAM_ID`. Create the App Store Connect key as STORE-PACK-V1.md section 5 step 11 says: App Manager first, and Admin only if cloud-managed distribution signing refuses it, then revoke the unused key (roll-92 Q03 J01-9) |
| `play --json-file` | `PLAY_SERVICE_ACCOUNT_JSON` (service account granted release rights in Play Console) |

Before an Android release, inspect the upload certificate locally with
`keytool -list -v -keystore ~/KeepWise-keys/keepwise-upload.jks -alias keepwise-upload`.
Enter the password at the prompt. Ben must independently approve the SHA-256 fingerprint of the
**upload** certificate. Save only that fingerprint as the GitHub Actions **repository variable**
`ANDROID_UPLOAD_CERT_SHA256` (64 hex digits, optionally separated into pairs by colons).
Setup never sets this value. A missing or mismatched pin blocks artifact publication and Play upload.
The Play helper accepts only `https://oauth2.googleapis.com/token` and refuses redirects.

The first bundle of a brand-new Play app may have to be uploaded by hand in the Console before the API accepts it.
The listing text, privacy answers and reviewer notes for version 1 are in `SUBMISSION.md`.

## Identifiers

- Bundle id / application id: `uk.keepwise.app`; share extension `uk.keepwise.app.CheckThis`
- Widget extension: `uk.keepwise.app.Widgets` (roll-112 Q02 J01-9)
- App group: `group.uk.keepwise.app` (register it in the Apple developer portal for the app and the widget extension, and for the share extension only in a checker build). The release workflow fails if `Widgets.appex` is missing from the archive or lacks the App Group
- iOS sharing stays off. In a future enabled build the share extension saves what was shared, shows
  "Tap Done, then open KeepWise." and never opens the app itself (Apple supports opening the app only from Today
  and iMessage extensions; review finding J01-13). The person taps Done and opens KeepWise; check pickup on cold
  launch and on return from the background. `keepwise://check` stays the only address that reaches the inbox.

## Store listing facts (drafts; copy goes through the claims and content rules)

- Name: KeepWise. Subtitle (30 chars max): "Family safety for the AI age".
- Category: Lifestyle (primary), Utilities (secondary). Age rating: no fixed rating. Answer Apple's and Google's
  questionnaires honestly and use the rating they give. The emergency page names services for sexual abuse,
  blackmail and self-harm, so expect "infrequent mature or suggestive themes", which Apple currently rates **9+**
  (review finding J01-5; Apple 2.3.6).
- Privacy labels (iOS) and Data safety (Play): use the recommended answers in
  "January launch answers" in [STORE-PACK-V1.md section 4](STORE-PACK-V1.md#4-privacy-answers-full-launch-inventory-provisional), which cover the
  website inside the app with household sharing and the checker off (roll-112 Q02 J01-2, Q03 J01-1). No tracking, no
  ads or analytics SDKs.
- **Privacy manifests (NOT YET ATTESTED).** `mobile/ios/App/App/PrivacyInfo.xcprivacy` and
  `CheckThis/PrivacyInfo.xcprivacy` declare seven collected data types from STORE-PACK-V1 section 4 (the app: email
  address, user ID, device ID, purchase history, product interaction, other usage data, other data types; the share
  extension, which ships only with the checker, has other user content in place of product interaction), each
  linked to the person, not used for tracking, purpose App Functionality. Ben attests them only after his provider
  checks; until this line says "attested on <date>", they are provisional and App Store Connect must not be filled
  from them. Required-reason APIs: UserDefaults CA92.1 for the app's own settings and 1C8F.1 wherever the App Group is read or written (the app and the widget extension; roll-92 Q03 J01-4), file timestamps C617.1, system boot time 35F9.1 (share deadlines and the
  household lock measure time between events).
- **Third-party SDK manifest.** Capacitor (`@capacitor/ios`) is on Apple's list of SDKs that need their own privacy
  manifest. It ships one (`Capacitor_Capacitor.bundle/PrivacyInfo.xcprivacy`, no collected data, no
  required-reason APIs). Before each submission, check it is inside the archive
  (`find App.xcarchive -name PrivacyInfo.xcprivacy` should list the app's and Capacitor's), then in Xcode
  Organizer use **Generate Privacy Report** on the signed archive and save the PDF in store-apps/. The report
  needs the Xcode app; there is no command-line equivalent.
- Support URL `https://keepwise.uk/trust` or a contact page; privacy policy `https://keepwise.uk/privacy`.
- Account deletion is built and awaiting device checks and Ben’s Apple/Play answers. In R1 the bundled
  page links to `https://keepwise.uk/account/delete` in the sign-in view. Only the website submits the form.
  Verify that public URL and the email request route before entering the Play answers.

## Real-device handoff (pending)

Record the build revision, device, OS, date, tester and result for each step on both iPhone and Android.
Keep the checker off unless the archive being tested is the separately approved checker build; then follow the checker steps and every checker hold below. Use no real account data, calls or messages.

1. Cold-start in airplane mode. Confirm the offline note, no paste box and no website tiles.
   Open **Who to contact**, check the numbers are readable, then return via **KeepWise**.
   Reading the page offline does not verify calls, texts or external websites.
2. Open **Delete my account** offline. Check the connection note, no local form and a working return link.
   Reconnect and tap **Continue to delete my account**. Check the signed-out instructions and email link.
3. On an R1 test build, sign in with a disposable test account. Verify the same session from home and
   Account. With an **active** membership, the deletion page must offer **an option to delete the account
   immediately** (Apple's account-deletion guidance for subscriptions; review finding J01-2). Deletion at the end of
   the paid period is offered only for a membership bought on keepwise.uk; an Apple membership is deleted straight
   away (roll-129 Q05 J01-2). The page must explain what happens to billing. A running membership must
   never block deletion, and support email alone is not enough. Walk every step through the app: confirmation,
   cancel, done and the POST to `/auth/delete-account` (the native guards allow all deletion child routes), then
   deletion and sign-out. Check for prices or buying links on each deletion screen. The one place an iPhone build shows prices and Subscribe is Apple's own purchase screen, "Membership in the KeepWise app" (STORE-PACK-V1.md section 2); anywhere else is a fault (roll-92 Q03 J01-10).
   Keep submission blocked until both devices pass and Team 2 and Ben verify the route and store answers.
4. Household plan offline (A4, only on an app configured with `--plan-offline` whose site has
   `KEEPWISE_APP_OFFLINE=1`; the plan opens offline only when A3's `householdUnlocked` answers true). Signed in with the test account,
   household lock on, and online, open **Plan**, then **Household**. Answer the first questions with made-up choices
   and wait ten seconds. Turn on airplane mode, force-quit the app and open it again. The home's Plan link must be
   live. Open it, pass Face ID or the fingerprint prompt: the plan must open with the same choices, the tab bar must
   work and, on preview builds, "Saved on this phone" and the offline note show. Tap **Help**, then go back and tap
   the emergency signpost at the top of the page: both must open the bundled contacts. Tap the **Plan** tab: it must
   show the household plan, not an error. Tick one action, then open the printable pack. Turn airplane mode off, reopen the household page and
   check the tick is still there.
   Then check it stays closed: cancel the lock prompt (no plan); switch the lock off in Settings (the plan must not
   open offline); set the phone's clock back an hour with automatic time off (the plan must not open offline); signed
   in without the 30-day tick, leave the phone offline past the hour (no plan); signed in with it, the plan must still
   open offline the next day, and not after 7 days offline; with airplane mode off, set the clock back a day, open the plan online,
   then go offline and set the clock right (no plan). Sign out, turn airplane mode on: the home's Plan link must be inactive.
   On Android also check that the plan opens offline after the app has been swiped away, since the app's own
   request handling sits in front of the website's offline worker there. Record any page that fails offline.

4. A6, on a test build: sign in with a disposable test account, close the app fully and reopen it within the
   hour. Check you are still signed in. After the hour, check the app asks you to sign in again if you signed in
   without the 30-day tick, and doesn't if you ticked it. On a preview
   build (the only one that shows the card until its wording is approved), start the course, tap Home, and check
   "Continue where you left off" opens the right session; forget progress, close the app, and check the card is
   gone. Offline lessons need a non-preview build with `KEEPWISE_PWA=1` and the course published: open a session
   once online, switch to airplane mode, and check it and the next session read, and that Help shows the contacts.

## Notes for Apple's reviewer (paste in App Review Information)

Withdrawn 28 Dec (outside review Q06, J01-17): the iPhone and iPad app sells the membership as an Apple
subscription, so "no sales offers" is no longer true there. Use the Apple and Google reviewer notes in
[STORE-PACK-V1.md section 3](STORE-PACK-V1.md#3-notes-for-the-reviewers) (pending Ben + Astra, CLM-9317 and CLM-9318).

## Checks before each submission

- [ ] **Sticky parts in the app (emergency thread 791131dce made them stick again).** On the smallest iPhone and a
      small Android phone, open one course session (controls and phone frame), a research topic (contents list) and the
      member menu: each sticks just under the status bar, with no header-sized gap and nothing under the clock. Also
      the quick exit on /first-hour and Something's happened stays in view while scrolling.
- [ ] **Offline emergency page rebuilt — submission blocker (roll-112 Q05 J01-10, J01-11).** Today's
      `mobile/www/emergency.html` is the old page and still has both faults Astra found. The rebuilt page is
      `mobile/held/emergency.html`. Before the store build: the five help switches in `lib/safety` (HOLDS in
      `scripts/build-offline-emergency.mjs`) come off together, `node scripts/build-offline-emergency.mjs` rewrites
      `mobile/www/emergency.html`, and the apps are rebuilt from that. Both release jobs fail until the page is the
      rebuilt one. Store checks read `mobile/held/emergency.html` until then.
- [ ] **HOLD CLM-8502 (release blocker):** the Shout line on the bundled emergency page (`mobile/www/emergency.html`,
      "Your child is distressed, or at risk of self-harm") changed its link in 16a7a8645 (a blank text to 85258, the
      visible words unchanged), so its approval lapsed and CLM-8502 is `pending-ben`. Ben must re-approve it himself
      (`node scripts/approved-wording.mjs CLM-8502`) before this reaches the website branch or any store build. Only
      Ben runs that command. `mobile/tests/emergency.test.mjs` keeps this line here while the claim is pending.
- [ ] **Camera and Photos journeys (roll-117 Q04 J01-8).** On the signed iPhone build, find and record the January
      journeys that use each string, then keep a string only if its journey is reachable: camera = a page with a
      picture upload (`<input type="file">` accepting images) in a launch feature: tap it, choose Take Photo, check
      the camera prompt shows the approved sentence; Photos = long-press a picture in a page and choose Save to
      Photos (WebKit's own menu; the app has no Photos code and Save to Photos is excluded from its share sheets).
      If no launch page has a picture upload, remove `NSCameraUsageDescription`; if the long-press menu is turned
      off, remove `NSPhotoLibraryAddUsageDescription` (then withdraw CLM-418-008 or CLM-418-009). Record the result here.
- [ ] **HOLD iOS permission strings CLM-414-003, CLM-418-008, CLM-418-009 (release blocker):** the Face ID,
      camera and Photos usage strings in `mobile/ios/App/App/Info.plist` (`NSFaceIDUsageDescription`,
      `NSCameraUsageDescription`, `NSPhotoLibraryAddUsageDescription`) are shown to users by iOS and are still
      `pending-ben`. Ben approves each one himself before any store build ships them; only Ben runs
      `node scripts/approved-wording.mjs`. `mobile/tests/ios-permission-holds.test.mjs` keeps this line here while
      any of them is pending, and names a new usage string that has no claim in the register.
- [ ] **HOLD "offers deletion now" (CLM-400-120, CLM-400-121, CLM-400-123) — submission blocker:** Apple requires
      an option to delete the account immediately beside any scheduled deletion (roll-112 Q01 J01-4, Q03 J01-10). The
      delete-now wording (CLM-400-120, 121 and 123, all `pending-ben`) and the Apple retention line must be approved
      and live, and the email-only rollback (`KEEPWISE_DELETION_ROLLBACK`) off. Don't cut the sentence: hold the
      submission until STORE-PACK-V1.md section 6 step 10 passes for a free account, a web member and an Apple
      sandbox member.
- [ ] For the OFF release, confirm there is no share entry on either platform, no Android SEND alias, no
      `CheckThis.appex` in the iOS archive, and no checker prompt on the home screen. The `keepwise://` scheme
      **must stay registered** (Home Screen widget taps use it): on the signed build, tap each widget and check it
      opens its own destination, and open `keepwise://check` from Safari and Notes and check the app ignores it
      while the checker is off (roll-117 Q02 J01-5). Keep share-to-check out of the listing.
- [ ] **Privacy manifests in the signed archive** (roll-117 Q02 J01-6): `find App.xcarchive -name
      PrivacyInfo.xcprivacy` lists the app's, the widget extension's (`Widgets.appex/PrivacyInfo.xcprivacy`,
      `NSPrivacyAccessedAPICategoryUserDefaults` with reason `1C8F.1`, no tracking, no collected types) and
      Capacitor's (`Capacitor_Capacitor.bundle`). Compare each with the repository copy and with the App Privacy
      answers, then save the Xcode Privacy Report PDF from the same signed archive.

Additional checks for a future checker-enabled release only

- [ ] `/library/check` (the scam checker, Team 5 PR 41, with its `kw:share-image` listener) is live and on the launch
      list of the site the build points at. Clear the holds below before configuring with `--checker-live`.
      Verify the Android SEND filters, iOS scheme and embedded extension, and both privacy manifests.
- [ ] Share from Messages, WhatsApp, Mail and Safari on a real iPhone and Android phone. iPhone: the extension
      says "Tap Done, then open KeepWise."; tap Done, open KeepWise yourself, and the checker opens with the text
      (the extension never opens the app itself). Android: the checker opens with the text
- [ ] Share a screenshot on a real iPhone and Android phone: it reaches the checker; a second share while the
      checker is open replaces the first; turning the phone off for a minute mid-share shows "couldn't check the
      picture" and never the old picture; a share that can't be read shows the home-screen note
- [ ] Text that isn't checked has its own home-screen line (CLM-418-007, pending). Ben approves CLM-418-007 and
      `SHARE_TEXT_FAILED_APPROVED` in `mobile/www/app.js` is set to true before `--checker-live` is switched on;
      until then a failed text share shows the picture line.


Named holds from Astra's PR 75 review (round 6). Each must be closed before `--checker-live` is switched on:

- [ ] **HOLD iPad B3:** run the [real iPad check](IPAD-B3.md) in Split View and Slide Over. With KeepWise
      still in the foreground and B unable to replace or remove the marker, A must never reach the checker.
- [ ] **HOLD Android S1:** run the [Android device check](ANDROID-S1.md). Confirm failure around 16 seconds,
      no late picture and an immediate failure note for the ninth share with all eight workers stuck.
- [ ] **HOLD S5:** confirm both native replacement tests in Mobile apps CI. The local checks below cover
      the indicated logic and wiring only. Neither device walk has been completed.
  - [x] Foreground B3 logic in a local Swift Foundation harness using the body of
        `SharedInboxTests.testForegroundFailureWithSurvivingMarkerDropsWaitingPicture`.
        Node checks the bridge wiring in “B3: the foreground poll and final script submission both require the current request”.
  - [x] Android saturation wiring in Node, “S5: Android wires eight workers with no queue and reports rejection on the home screen”.
  - [x] Shared JavaScript in Node, “S5: a failed replacement stops the old page timer even if its callback is already queued”.
  - [ ] iOS CI must pass `SharedInboxTests.testForegroundFailureWithSurvivingMarkerDropsWaitingPicture` in AppTests.
  - [ ] Android CI must pass `ShareReadsTest.ninthShareReportsFailureWhileEightProvidersIgnoreCancellation`,
        `uncooperativeProviderFailsAtSixteenSecondsAndLateResultIsDropped` and both callback-order tests.

Must-fix before the checker is switched on (outside review of 28 Dec, findings J01-8 to J01-12). Not built for the
January release, which keeps the checker off:

- [ ] **J01-8 (blocker): shared messages on a shared phone.** Returning to KeepWise consumes a waiting share outside
      the household lock, so the next person to open the phone can see it; shared text also travels in the address
      fragment. Ask for confirmation or authentication before showing a pending share, hand text over through a
      one-use, origin-checked handover like the picture flow, and clear pending and shown shares on sign-out.
- [ ] **J01-9 (blocker): a replacement share can lose the newest item or let an older picture through.** Ownership
      check and write are separate steps across processes. Coordinate replacement, ownership and publication so a
      stale writer can't touch a newer request and a failed replacement can't authorise an older delivery.
- [ ] **J01-10: the message around a link can be lost.** A share with both a link and text gives only the link.
      Collect text and links separately per item, then deduplicate and apply the length limit.
- [ ] **J01-11: the share extension can wait forever.** No deadline for an attachment provider that never answers,
      and Done stays hidden. Add a cancellable read deadline, an independent expiry for the pending picture, and
      always offer a way to close the extension.
- [ ] **J01-12: moving the clock back can revive an expired share.** Freshness checks accept negative ages. Reject
      future-dated records and use elapsed time for delivery deadlines.

Before store submission (with or without the checker):

- [ ] The web `/emergency` page matches the offline copy (PR 71: 999 first, 101 separate, threshold before listening
      services, police before school, NSPCC email hours).
- [ ] The live support, privacy and account-deletion contacts work (no "to be confirmed" placeholder).

- [ ] Every buy element on the site carries `data-kw-buy` (walk the app signed out and signed in: no £, no buy button).
      iPhone only: Apple's own purchase screen, "Membership in the KeepWise app", shows prices and Subscribe on purpose
      (roll-106 Q09 J01-5); it must be the only place. Android: none anywhere.
- [ ] Reminder fires (set the phone clock forward) and its tap opens the bundled family check-in (`check-in.html`), not the plan; plan reminders are not in the launch build (roll-112 Q02 J01-12)
- [ ] Airplane mode: home and emergency pages work, links say "You're offline"
- [ ] `npm test` green; offline page matches `app/emergency/page.tsx`
- [ ] Native unit tests green in CI (Android JUnit + Robolectric, iPhone AppTests)
- [ ] Screenshots: 6.9" iPhone and 13" iPad (iOS); phone only (Play). No Play tablet screenshots at launch: the app runs on tablets, but the Play listing doesn't market tablet layouts ([LISTING.md screenshots](LISTING.md#screenshots-the-one-specification-submissionmd-follows-it))

## Open items from the simulator device test (28 Dec 2026, not fixed yet)

Found in the iOS simulator pass (iOS 26.5). Each needs a fix or a decision before submission.

- [x] **Widgets claimed but not built on iPhone.** Retired (roll-92 Q03 J01-10): the iPhone widgets (N5, extension
      `uk.keepwise.app.Widgets`) are built. The widget lines stay in the listing and reviewer note only once
      STORE-PACK-V1.md section 6 step 9 passes on the signed iPhone and iPad build.
- [x] **Largest text size breaks the layout.** Fixed in the app's styles (commits a062a173's rules, then d305f61f8,
      7d90e99fb and 4d8c1ffaa: whole words, the tab bar at the page end at Accessibility sizes, 999 on its own line,
      the routes' titles fitting the narrowest iPad windows). Still to see on the signed build (roll-112 Q02 J01-3):
      AX1, AX5 and the largest standard size on iPhone and iPad, with VoiceOver on Home and Who to contact; that is
      section 6 step 11 and a submission blocker. Earlier note: At the largest accessibility text size words break mid-word
      ("KeepWis/e", tab labels "Hom/e"), the floating tab bar covers content and the "999" badge on Who to contact
      stacks as 9/9/9. At the largest standard size, the "Show" button breaks as "Sho/w". A CSS fix exists on
      another branch (a062a173); re-run the check at AX1 and AX5 once it is merged.
- [ ] **Nothing is shown when the site can't be reached — submission blocker (roll-112 Q02 J01-4, Q03 J01-12).**
      N6 is built: both apps return to Home with `#site-unreachable` on a failed main-frame load or no first paint in
      8 seconds. The note shows only once its line, CLM-418-001, passes (Astra's check is enough for this ordinary
      line), then `SITE_UNREACHABLE_APPROVED` in `mobile/www/app.js` is set true. iPhone: the 8-second timer must
      also cover a page that starts arriving and then stalls (the Mac job after roll-112). Test DNS failure, a stalled
      response, a 5xx and recovery after reconnecting on both apps. Earlier note: With the phone online but keepwise.uk unreachable,
      tapping Learn (or another website tab) does nothing: no page and no note. The offline note covers only "no
      connection". Planned as N6 (show the bundled note on a failed main-frame load or no first paint in 8 s).
