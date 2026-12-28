# Store pack, version 1 (21 Dec 2026)

Everything the App Store and Google Play need for the first release of the redesigned app, pre-filled.
Listing text is in [LISTING.md](LISTING.md). Build history: RELEASE.md, SUBMISSION.md, STORE-HANDOFF.md.
Nothing here is submitted. Ben approves listing wording on claim cards and presses every button that signs,
pays, attests or submits.

## 1. What version 1 is

A Capacitor 9 app (`uk.keepwise.app`) with its own glass home, offline "Who to contact", check-in reminders
and native features, and the keepwise.uk website inside it in app mode (no site header or footer, glass tab bar,
no purchase offers or links to buy; on iPhone and iPad the A7 in-app subscription is the one way to buy).
Checker off.

| Work | State on 21 Dec | Owner |
| --- | --- | --- |
| A1 app screens restyled | Merged (PR 362) | Bridge |
| A2 app mode, Learn hub, course pages | PR 363, waiting on CI | Bridge |
| A3 Face ID or fingerprint lock | PR 370, outside check by Gemini | Bridge |
| A4 household plan offline | Starts when 363 merges | Bridge |
| A5 Home Screen widgets | Starts when 370 merges | Bridge |
| A6 sign-in that stays, course resume | Starts when 363 merges | Bridge |
| Store pack (this file), listing, screenshots plan | This PR | Claude |

## 2. Review risks and what we do about each

| Rule | Risk | What we do |
| --- | --- | --- |
| Apple 4.2 minimum functionality | Low to medium with the full offering. A web view of a website is the classic rejection. | Ship the native features first (Face ID lock, widgets, offline pages, local reminders). Reviewer note lists them. Never submit the bare shell. |
| Apple 3.1.1 in-app purchase | **High.** The app opens member courses and the member library, which are paid for on the website. 3.1.1 says unlocking "access to premium content" must use in-app purchase. The free-companion exception, 3.1.3(f), names only paid web tools "for VoIP, Cloud Storage, Email Services, or Web Hosting", with no "such as", so KeepWise does not fit it. No other part of 3.1.3 fits (section 2a). | **Decided 22 Dec (Ben, card): Plan B1.** The membership goes on sale as an Apple in-app subscription on iPhone and iPad (brief A7, built by the bridge, critical). The iPhone app follows in early February; Android and the website launch in late January. The 6 Jan early submission is dropped. |
| Apple 5.1.1(v) account deletion | Required because the app lets people sign in to an account. | In-app route to `/account/delete` (built). Verify on devices with a test account. |
| Apple 2.1 reviewer access | Reviewers can't read an inbox for sign-in codes. | Up to three synthetic reviewer accounts (never had, expired, active), each with its own fixed code, switched on with `REVIEWER_SIGN_IN` (SUBMISSION.md). Run `scripts/reviewer-accounts.mjs` a day before submission and paste the accounts in App Review Information and Play App access. |
| Apple 2.3 accurate metadata | Listing must match the build. | LISTING.md drops any section whose feature isn't live. |
| Apple Kids category, Play Families policy | Content is about children but the app is for adults. Choosing Kids or a child audience brings strict ads, data and parental-gate rules. | Apple: not Kids category, no "Made for Kids". Play target audience: 18 and over only; "not designed for children"; accounts are adult-only (privacy notice says so). |
| Age rating | Emergency and guide pages name sextortion, grooming and self-harm services. | Answer honestly: mature or suggestive themes and medical or treatment information, infrequent. Expect Apple 13+, Play PEGI 12 or Teen. |
| Play policy: billing | Low. Google's Payments policy help page (answer 10281818, read 22 Dec): "Google Play allows any app to be consumption-only, even if it is part of a paid service." Nothing may be bought in the app, and no links or wording may lead to buying elsewhere. | Android keeps the no-purchase guards (middleware, native URL blocks, store-guard.js, data-kw-buy tags). Play's reviewer gets the reviewer sign-in. |
| Play: new organisation account | Organisation accounts skip the 12-tester, 14-day closed test, but the console may still ask for testing evidence. | Check the console's Dashboard after verification; run internal testing either way. |

## 2a. Apple 3.1.1: what the rules say, and Plan B

Read word for word on developer.apple.com/app-store/review/guidelines on 22 Dec 2026:

- 3.1.1: "If you want to unlock features or functionality within your app, (by way of example: subscriptions,
  in-game currencies, game levels, access to premium content, or unlocking a full version), you must use in-app
  purchase."
- 3.1.3(f): "Free apps acting as a stand-alone companion to a paid web-based tool for VoIP, Cloud Storage, Email
  Services, or Web Hosting do not need to use in-app purchase, provided there is no purchasing inside the app, or
  calls to action for purchase outside of the app." Four named kinds of tool, and no "for example". KeepWise is
  none of them.
- 3.1.3(a) reader apps: "magazines, newspapers, books, audio, music, and video". Courses, guides and a family plan
  are not on that list, and a reader app may not unlock tools.
- 3.1.3(b) multiplatform: web purchases may unlock content "provided those items are also available as in-app
  purchases within the app". That is Plan B1.
- 3.1.3(c) enterprise and (d) person-to-person services don't fit a consumer family membership.
- The United States storefront exceptions don't apply to a UK app.

Other evidence: Apple's developer forums show the same pattern. A B2B SaaS app with existing accounts only and
no purchases in the app was refused under 3.1.1 (thread 811018). A courses app that wanted web-only buying got no
answer from Apple (thread 759766). None of this is an Apple ruling on KeepWise, but nothing found supports Plan A.

**Google Play is different.** Its Payments policy help page (support.google.com/googleplay/android-developer/
answer/10281818, read 22 Dec) says "Google Play allows any app to be consumption-only, even if it is part of a
paid service": a user may sign in and use content paid for elsewhere, as long as nothing can be bought in the app
and nothing leads to buying elsewhere ("language that encourages a user to purchase the digital item outside of
the app" is banned; account, privacy and help pages are fine if they don't lead to buying). Android stays as it
is.

**Plan B1: offer the membership as an Apple in-app subscription on iPhone and iPad.**

- What it is: the same Family memberships as auto-renewing subscriptions in one subscription group, bought
  through StoreKit in the app. Web members still sign in as now (allowed under 3.1.3(b) once the same thing is on
  sale in the app).
- Build: a native StoreKit 2 bridge in the Capacitor shell, or a maintained plugin. A paywall screen in app mode
  on iOS only. A server route for App Store Server Notifications v2 that grants and ends membership. Restore
  purchases. Merge Apple and Stripe entitlements, and stop a person paying twice. UK subscription wording, and
  cancel and refund paths that point to Apple's own settings. Sandbox and TestFlight tests. Tier 2 (payments), so
  it needs the outside check.
- Effort: about 2 to 3 weeks of build and test. Started 26 to 31 Dec, it is ready for an App Store submission
  around 25 Jan (section 7).
- Ben's part: the Paid Applications Agreement, bank and tax forms in App Store Connect, enrolment in the Small
  Business Program, prices for each subscription, and sign-off on the paywall wording (price wording is
  sensitive).
- Cost: Apple keeps 15% of each in-app payment under the Small Business Program. Apple collects and pays the UK
  VAT on those sales. No upfront spend.
- Effect: iPhone users get the full offering Ben asked for. The highest chance of approval. Adds a second billing
  system to run, and refunds for Apple purchases go through Apple, not KeepWise.

**Plan B2: hide member-only content in the iPhone and iPad app.**

- What it is: in app mode on iOS only, the member library, member courses and member tools are not reachable.
  Signed-in members see the free parts: home, Who to contact, check-in, code word, guides, free course
  sessions, research, emergency help. Nothing in the app may say where to get the rest. That would be a call to
  action, and it is forbidden.
- Build: add the member routes to the store-app block list for iOS user agents only (lib/store-app.ts and
  middleware), make the Plan tab and Learn tab show only free items on iOS, and add tests. Tier 2 (it touches
  access rules).
- Effort: about 3 to 5 days.
- Ben's part: approve the reduced iPhone offering, and decide whether the household plan counts as member-only.
- Cost: nothing.
- Effect: fast and cheap, but paying members get less on iPhone than on Android and the web, which goes against
  Ben's "full offering" decision. A thinner app also raises the 4.2 minimum-functionality risk.

**Decision (Ben, 22 Dec 09:01): B1 now.** The iPhone app ships with the in-app subscription in early February.
Android and the website launch in late January. Brief A7 in the app briefs; the bridge builds it.

## 2b. Quiet opening (holding page on keepwise.uk from about 2 Jan)

keepwise.uk may show visitors one "opening soon" page from about 2 Jan, with the real sign-in, support, privacy,
terms and deletion pages working behind it. Apple's 2.1(a) refuses "placeholder text, empty websites, and other
temporary content", so:

- Listing URLs must be the real pages, never the home page. Apple Support URL: the real support page
  (https://keepwise.uk/trust today; use the path the quiet-opening PR keeps open). Apple Privacy Policy URL and
  Play privacy policy: https://keepwise.uk/privacy. Play account deletion URL: https://keepwise.uk/account/delete.
  Leave Apple's optional Marketing URL and Play's website field empty while the holding page is up.
- Before submission, open each of those URLs signed out, on a phone, and check that each shows the real page and
  not the holding page.
- The app itself loads keepwise.uk in app mode. Check that the app (user agent "KeepWiseApp/") and the reviewer
  sign-in get the real site, not the holding page. Otherwise the review sees an empty app.
- Add this line to the reviewer notes while the holding page is up: "keepwise.uk shows a short holding page to
  visitors until our public opening. The app, the reviewer sign-in, and the support, privacy, terms and
  account-deletion pages are the full, live service."

## 3. Notes for the reviewers

Google Play (App access, "All or some functionality is restricted"), and the base for Apple's notes:

> KeepWise is a free companion to the KeepWise household plan. Families set up and pay for their plan on keepwise.uk; the app has no purchase offers or purchase links.
> Native features: Face ID, fingerprint or passcode lock on the household plan and family code word; Home Screen widgets (Google Play note only; never in Apple's note); offline "Who to contact" page with tap-to-call; local check-in reminders; offline reading of the plan and course lessons. (Include each only if it is in the submitted build: widgets are Android only for now.)
> "Who to contact" never needs unlocking and works without a connection. Calls, texts and websites need service.
> Demo sign-in: [reviewer email] and code [ten digits], valid until [date]. The account can be deleted in the app under Account, Delete my account; it is recreated on the next sign-in.

Apple (App Review Information), with the A7 in-app subscription: replace the first line above with one that
says the KeepWise membership can be bought in the app as an auto-renewing subscription, and that members who
joined on keepwise.uk can sign in to use what they already have (Apple 3.1.3(b)). Draft it with the A7 purchase
screen; it goes to Ben with the prices and the purchase-screen wording, and replaces CLM-5413 for Apple. The
Apple submission needs **two demo accounts**, both listed in App Review Information: one with no membership, so
the purchase screen shows and can be used in the sandbox, and one with a membership, so the reviewer can open
member content (a member never sees the purchase screen). Name in the note which account does what. Today there is one
reviewer sign-in (`lib/auth/reviewer.ts`), with no membership: A7 must add the second one, re-grant its
membership whenever it is recreated after a deletion, and accept sandbox purchases only from reviewer accounts and a
named list of internal test accounts (the TestFlight testers in step 12 and the test iPhone in step 13). Apple reviews
purchases in the sandbox even on the production build, so the server must accept them from the reviewer accounts
during review. Check both before every submission.

## 4. Privacy answers (pre-filled, provisional)

**Not yet attested.** Ben has not approved or attested these answers. They go to him only after his seven
provider checks below are done. When they go to him, tell him in one line that the labels list more than the
launch-day privacy notice shows (sharing is off at launch, so the notice hides its household section), and that a
matching sharing-off version (end of this section) is ready if he prefers it.

Source: the privacy notice (`app/privacy/page.tsx`), README Privacy, the reminder code. **Two things must be
true before Ben attests:** the provider record in `lib/privacy-verification.ts` is filled (PR 304; Ben checks
Cloudflare logs are off and the retention terms), and a test account confirms what sign-in sends.

Recommended answers (21 Dec, revised after two reviews). Rule used: when a data item could fit a label, declare it.
Decision (22 Dec): the first builds go in with household sharing held off (PR 384), but these full answers and
the full privacy manifest are kept, so sharing can be switched on later by a website release (the sharing PR
removes `lib/sync/held.ts`), without a new app build or a second attestation. No store review sees that release,
so the gate below is the only check. Neither store penalises declaring data the app is built to collect;
under-declaring is what breaks the rules. Everything below is linked to the account and none is used for tracking.

How each item was placed (Apple: developer.apple.com/app-store/app-privacy-details; Google: Play Console
Help "Provide information for Google Play's Data safety section", both read 21 Dec). Google purpose names are
quoted exactly: App functionality; Account management; Developer communications; "Fraud prevention, security, and
compliance".

| Item | Apple label | Google label (purposes) | Why |
| --- | --- | --- | --- |
| Email address (sign-in codes, account notices, legally required purchase, cancellation and renewal notices) | Contact info: Email address | Personal info: Email address (App functionality; Account management; Developer communications; Fraud prevention, security, and compliance) | Kept to run the account and send notices the law requires. |
| Partly hidden email shown to other adults in a household | Covered by Email address | Covered by Email address; not "shared" (see Shares below) | Apple's label has no person-to-person sharing question. |
| Account ID and the sign-in session (one hour today; 30 days once that change lands) | Identifiers: User ID | Personal info: User IDs (App functionality; Account management; Fraud prevention, security, and compliance) | Used on every signed-in request: membership, household sharing, receipts, email choices. Session length changes how long a device stays signed in, not what is collected. |
| Per-browser device ID (a random ID made on the device when starting or recovering, or by the server when joining; not a hardware or advertising ID) and public key, for household sharing | Identifiers: Device ID | Device or other IDs (App functionality; Account management; Fraud prevention, security, and compliance) | Apple: "other device-level ID". Google: identifiers that relate to a device, browser or app. The four-character short code is worked out on each device from the public key and is not sent. |
| IP address (Cloudflare serves every page; KeepWise code never reads or stores it) | Depends on the provider record (blank today; see the checks below). If nothing keeps the visitor IP beyond the request: not collected. If anything keeps it: Identifiers: Device ID, plus Diagnostics if it sits in logs, plus Coarse location if location is worked out from it | Depends on the provider record. If kept: Device or other IDs, marked required, plus Approximate location if location is worked out from it, and Diagnostics if kept in logs | Apple and Google both map a kept IP by how it is used. Google's "processed ephemerally" and "optional" answers cover the whole Device or other IDs type, so that type can never be marked ephemeral while the household device IDs sit under it. If the IP is kept, the type must be marked required, because Cloudflare serves pages to everyone, with or without an account. |
| Payments, renewal, receipts and the Founding free-year record | Purchases: Purchase history | Financial info: Purchase history (App functionality; Account management; Fraud prevention, security, and compliance) | Paid on the web, or on iPhone by Apple in-app purchase once A7 ships (recheck these labels and the privacy notice in A7), but the Account and Delete pages inside the app show this history and send cancel, refund and scheduled-deletion requests. Minimal payment records are kept six years for tax. |
| The locked household plan, and the locked recovery copy of the household key | User content: Other user content | App activity: Other user-generated content (App functionality; Fraud prevention, security, and compliance) | Google exempts end-to-end encrypted data KeepWise can't read; Apple's page has no such exemption. Declared on both to be safe. |
| Recovery check value and the key fingerprint | Other data: Other data types | App activity: Other user-generated content (as above) | Derived from codes and keys the user makes; they stop a stolen session swapping keys. Neither lets KeepWise unlock anything. Google's closest type is Other user-generated content. |
| Sharing details: who shares a household, browsers per adult, dates added, waiting or approved, plan made and changed dates, invitations (scrambled code, maker, expiry, use) | Usage data: Other usage data | App activity: App interactions (App functionality; Account management; Fraud prevention, security, and compliance) | Records of what the user did in the sharing feature. |
| Count of recent sharing requests (ten-minute window) | Usage data: Other usage data | App activity: App interactions (as above) | Kept to stop misuse. |
| When the account was made and last signed in | Usage data: Other usage data | App activity: App interactions (as above) | Last sign-in also drives the planned 24-month automatic deletion. |
| Email choices and when the member opted in (/library/emails) | Usage data: Other usage data | App activity: App interactions (as above) | Settings the user chose in the app. |
| Membership-notice delivery records (message reference, sent, delivered, failed) | Other data: Other data types | App activity: App interactions (as above) | Used to retry notices and work out cancellation and refund deadlines. |
| "I am an adult signing in to my own account" tick | Not collected | Not collected | Checked when a code is asked for and then discarded; nothing is stored. PR 381 corrects the privacy notice to say so. |
| Support email | Not collected by the app | Not collected by the app | A mailto link: the phone's own mail app sends it, and the email is handled outside the app. |

**Provider checks for Ben (before he attests; they also fill `lib/privacy-verification.ts`, see
docs/launch/PROVIDER_RECORD.md).** The answer for IP depends on these. Sign in once on keepwise.uk first, so the logs have a
real request to look at.

1. Cloudflare, Workers & Pages, the keepwise Worker, Settings, Observability: Workers Logs and Traces are off, and
   no Tail Worker is attached.
2. Cloudflare, Analytics & Logs, Logpush (both the account and the keepwise.uk zone): no jobs.
3. Cloudflare, Analytics & Logs, Web Analytics: off for keepwise.uk. Zaraz: off.
4. Cloudflare, Security, Events: which rules are on (WAF managed rules, rate limiting, Bot Fight Mode). These events
   record the visitor IP and country for requests a rule acts on. Note how long Cloudflare keeps them for this plan.
5. Cloudflare, Rules, Settings, Managed Transforms: "Add visitor location headers" is off. Network: note whether IP
   Geolocation is on (KeepWise code doesn't read it, but it means a location is worked out from the IP).
6. Supabase, Logs (Auth and API logs) and Authentication, Audit logs: look at the test sign-in. Is the IP shown
   the visitor's own, or a Cloudflare address? Note the plan's log retention. Also check the `ip` column in
   `auth.sessions` for the test session.
7. Email sender: confirm it records the recipient and delivery events only, not the visitor IP.

How to read the result: if checks 4 to 6 show the visitor's own IP kept at all beyond the request, IP is collected.
Declare it as the IP row says. If every check shows nothing kept, IP is not collected on Apple. On Google it
still isn't marked ephemeral, because of the household IDs.

Apple App Privacy, "Data linked to you", none used for tracking:

| Data type | Collected | Purpose | Notes |
| --- | --- | --- | --- |
| Contact info: Email address | Yes | App functionality | Includes the partly hidden email other adults see |
| Identifiers: User ID | Yes | App functionality | Account ID and sign-in session |
| Identifiers: Device ID | Yes | App functionality | Per-browser device ID and public key for household sharing, and IP address if the provider record shows it is kept (not the advertising ID) |
| Purchases: Purchase history | Yes | App functionality | Paid on the web or, once A7 ships, by Apple in-app purchase; viewed, cancelled and refunded in the app |
| User content: Other user content | Yes | App functionality | Locked household plan and recovery copy; KeepWise can't read them |
| Usage data: Other usage data | Yes | App functionality | Sharing details, request count, account dates, email choices (Apple's App functionality includes "prevent fraud, implement security measures") |
| Other data: Other data types | Yes | App functionality | Recovery check value, key fingerprint, notice delivery records |
| Usage: product interaction, advertising; diagnostics and location (both unless the provider record says otherwise); contacts; health; browsing; search; sensitive info; financial info other than purchases | No | | No analytics, no crash SDK, no ads |
| Tracking | No | | No third-party SDKs, no ads, no data brokers |

**Before archiving the iOS build:** fill `NSPrivacyCollectedDataTypes` in
`mobile/ios/App/App/PrivacyInfo.xcprivacy` with the same seven types (linked, not tracking, App functionality).
It is an empty list today, which contradicts these answers. Do it once Ben approves the table.

Google Play Data safety:

- Collects: Email address, User IDs, Device or other IDs, Purchase history, Other user-generated content and
  App interactions, with the purposes in the table above. Optional: the app works without an account and without
  sharing, except that Device or other IDs becomes required if the provider record shows the visitor IP is kept.
  None is marked processed ephemerally: Device or other IDs holds stored household IDs.
- Shares: none. Service providers acting for KeepWise don't count. Inside a household, the other adults see the
  partly hidden email, each browser's device ID, public key (and the short code worked out from it), status and
  join date, the locked plan, and, for an adult whose library access comes from the household, the date that
  access runs until (worked out from the member's membership, without saying whose it is). "Shares: none" relies on Google's
  user-initiated transfer exception: the adult reads what is shared, then presses Start sharing, Ask to join or
  Approve. With sharing off, nothing reaches other adults, so "Shares: none" holds without the exception.
  **Gate before sharing is switched on for app users:** the list shown before those buttons (`WhatIsShared` in
  `components/sync/SharingApp.tsx`) does not yet name each browser's short code and waiting or approved status,
  the access end date a covered adult sees, or that adults approved later by someone else also see these details.
  Three lines are drafted and go to Ben with the other sharing lines; they must be live first. The sharing PR's
  checklist must carry this gate, so it can't be missed when the switch happens away from the stores.
- Encrypted in transit: yes.
- Deletion: yes, in the app and at https://keepwise.uk/account/delete. That page already says a running
  membership must end first (deletion can be scheduled for the end of the paid period) and that minimal payment
  records are kept six years. With A7, that page's "must end first" wording has to change for Apple payers, who also
  get "delete now" (new wording goes to Ben). Before submitting the URL, the page must show the name "KeepWise" in its visible text
  (Google requires the app or developer name); the membership thread owns that page.
- Not collected: location and diagnostics (both unless the provider record says otherwise), contacts, photos,
  messages, web browsing, health, advertising ID. The course-resume number (A6) stays on the phone, so it isn't collected.

**Sharing-off version (on file, only if Ben prefers labels that match the launch-day notice exactly).** He would
then re-attest, and ship a new iOS build with a matching manifest, before sharing is switched on.

| Store | Declare with sharing off |
| --- | --- |
| Apple | Email address; User ID; Purchase history; Other usage data (account dates, email choices); Other data types (notice delivery records); Device ID only if the provider record shows IP is kept. Not Other user content. |
| Google | Email address; User IDs; Purchase history; App interactions; Device or other IDs only if IP is kept (then required). Not Other user-generated content. Shares: none. |

## 5. Release and signing (in order)

1. **Ben:** Apple Developer verification complete, then App Store Connect: create the app (bundle
   `uk.keepwise.app`, SKU `keepwise-ios-1`, name KeepWise, primary language English (UK)). Register App IDs
   `uk.keepwise.app`, `uk.keepwise.app.CheckThis` and, for A5, `uk.keepwise.app.Widgets`; App Group
   `group.uk.keepwise.app` on all three.
2. **Ben:** Google Play verification tasks, then Play Console: create the app (KeepWise, English (UK), App,
   Free), complete App content declarations from section 2 and 4.
3. **Ben, about 30 minutes on the Mac:** create the App Store Connect API key (Admin role) and the Play service
   account, then run `mobile/scripts/setup-store-release.sh` (RELEASE.md) to store them as GitHub secrets.
   Approve the Android upload certificate fingerprint.
4. **Claude/bridge:** run Mobile apps CI on the release commit, then dispatch "Mobile release (signed)" with
   version 1.0 and upload on. **Ben** approves the `store-release` environment. TestFlight and Play internal
   testing builds appear within about a day (Play's first bundle may need a manual upload in the console).
5. **Ben:** device test (section 6) on an Android phone by 11 Jan, then on iPhone and iPad with the A7 build
   (including the subscription steps) around 25 Jan.
6. **Ben:** take the final screenshots from the signed builds (SUBMISSION.md retake procedure).
7. **Ben:** do the provider checks in section 4, approve listing claims CLM-5402 to CLM-5413, fill App Privacy and Data safety, age rating,
   reviewer sign-in, then Submit for Review: Play on 18 Jan. For the App Store (around 25 Jan) also create the
   subscription group and subscriptions with their review screenshot, attach them to the version (Apple's first
   subscription is reviewed with an app version), and use the Apple reviewer note from section 3.

## 6. Real-device test script (both platforms; record build, device, OS, date, result)

1. Install from TestFlight or Play internal testing. Cold start: glass home appears. Android: no purchase offers or
   links to buy anywhere. iPhone and iPad: the only way to buy is the A7 purchase screen.
2. Airplane mode: home opens; Who to contact opens and reads fully; website tabs show the offline note.
3. Back online: Who to contact numbers tap to the dialer (cancel the call). Help tab opens it from any screen.
4. Reminders: allow notifications, choose Every month, set the phone clock forward, the reminder fires and
   opens the check-in. Switch to Off: nothing more fires.
5. Learn tab: Courses, Guides and Research switch. Courses shows Member courses, and the family course sessions
   only if the course is released; open a guide; open a session if shown; open a research card; back works.
6. Sign in with the reviewer account: Plan tab opens the dashboard; Account shows no purchase offers, upgrade or buy buttons (iPhone and iPad: none except the A7 purchase screen), and (once hidden in app mode) no past-payment amounts; the renewal terms line and receipts still read;
   pricing, gift and checkout addresses are refused (both platforms).
7. Face ID or fingerprint (A3): the plan and code word ask to unlock; cancel keeps them locked; Who to contact
   still opens; background the app for 5 minutes, it locks again.
8. Offline plan (A4): open the plan, go offline, reopen the app: the plan reads with the "Saved on this phone" note.
9. Android only (A5; there are no iPhone widgets): add all three widgets; Who to contact buttons open the confirm-and-call sheet; the code word widget never
   shows the word; check-in shows the right days.
10. Delete my account: offline note when offline; online, the deletion flow completes and signs out. With an
    Apple subscription (A7), the page offers both "delete now" and deletion at the end of the paid period (our
    choice: Apple requires that deletion can be started in the app and that people are told how billing and
    cancellation work), with the warning that Apple billing must be cancelled in Apple's settings
    shown first. Test both. A web member today gets scheduled deletion only; a "delete now" choice for them is a
    pending follow-up in the membership thread. Test it once it lands.
11. Light and dark mode, largest text size, VoiceOver or TalkBack on home and Who to contact: everything reads
    and nothing overlaps.
12. iPhone and iPad only (A7, sandbox Apple account): buy each subscription from the purchase screen; access opens;
   Restore purchases on a second device opens it there; cancel in Apple's subscription settings, and access stays
   to the end of the period; let a sandbox subscription expire, and access ends; a member who paid on the web sees
   no purchase screen; a refund (sandbox) ends access.
   a. A StoreKit error after the parent confirms in Apple's sheet: the purchase screen currently shows the "try
      again" line (`copy.failed`), because StoreKit throws and the app reads that as nothing bought. Check on a
      device in the sandbox whether money can already have been taken at that point (for example a network drop just
      after confirming): note what the screen shows, whether Subscribe comes back, and whether the purchase later
      arrives through Restore or on reopening. If it can arrive later, "try again" is wrong there and invites a
      second purchase: raise it with the Apple client piece before submission.
13. iPhone only: saved choices survive Safari's 7-day storage rule. In Safari, WebKit deletes a site's
   browser storage (localStorage, IndexedDB) after seven days of Safari use with no interaction on that site,
   and members' household choices, ticked steps and progress live only there. Apple documents no such rule for
   apps. WebKit says tracking prevention is on by default in WKWebView apps, and its 2020 post says Home Screen
   web apps keep their own day counter. WebKit also exempted app-bound domains from this deletion in 2020
   (bug 210674), and keepwise.uk is our app-bound domain, so keep it in WKAppBoundDomains. A pass is likely,
   but nobody at Apple has confirmed it, so test it. Our worst case: someone who opens the app every day but
   uses only the bundled home (Who to contact). That home is not keepwise.uk, so keepwise.uk sees no
   interaction.
   a. Soak test (the real proof): on a TestFlight build, once sign-in is live on keepwise.uk (latest Fri 8 Jan),
      sign in on the test iPhone and save household choices, tick two steps and finish one course session; note
      them (day 1). On days 2 to 10 open the app and use only the bundled home (tap Who to contact, read it,
      close). Never open Plan, Learn or any keepwise.uk page. On day 11 open Plan, Learn and the household page;
      if the sign-in has run out, sign in again with the same account. Don't sign out, delete the app or use
      another account during the soak: those clear the saved data on purpose and would look like a failure.
      Pass: everything is still there. Must finish before the App Store submission (about 25 Jan).
   b. Safari control, same phone, same days: on day 1 save choices at keepwise.uk in Safari and close the tab.
      On days 2 to 10 use Safari only on other sites, tapping something each day. On day 11 check keepwise.uk.
      If Safari lost them, the rule was live and (a) counts. If Safari kept them, (a) proves nothing: repeat
      both, or tell the coordinator.
   c. Quick clock check (rough only): run it only after (a) and (b) are recorded, with freshly saved choices in
      the app and in Safari. Turn off automatic date and time, then move the clock forward one day at a time for
      8 days, opening only the bundled home each day, and doing the same in Safari as a control. Use the result
      only if the Safari control lost its data; otherwise the clock change didn't trigger the rule. Set the
      clock back afterwards.
   If the app loses data in (a) or (c), stop the iPhone submission and tell the coordinator. The fixes are Ben's
   choice: a server copy of the plan (Tier 2, privacy notice change), or the app's own on-device backup.
14. Saving and printing (A8): on a free tool (calendar date, set-up receipt), the household download and the recovery
   code page, every Save, Download, Add to calendar and Print control either opens a sheet or is not shown at all.
   Android: the save-to-file picker opens; save, and the file is in the chosen folder with the right name and
   contents; the page then says it was saved or prepared. iPhone: the share sheet opens; save to Files, and the
   file is there; the page then says it was shared or saved. Print opens the system print sheet on both. Cancel
   each sheet: no "saved", "prepared" or "ready" line appears. On an older build without A8, these controls are
   hidden, never dead. After saving the recovery code or privacy export, check no copy is left in the app's
   storage (iPhone: Settings, General, iPhone Storage, KeepWise, Documents and Data stays the same).

## 7. Critical path: Android and web late January, iPhone early February

Ben chose Plan B1 on 22 Dec, so there is no early App Store test submission. Android goes to Play on the
original dates. The iPhone app waits for the in-app subscription (A7). Apple's first subscription must be
submitted for review together with an app version, so the iPhone submission carries both.

TestFlight external review: send one build with the purchase screen to external testers once Ben's Apple
account is verified and he agrees to that submission. It checks the build runs for testers; it is not a 3.1.1
verdict.

Live sign-in, latest safe date: **Fri 8 Jan**. On the store side, Android needs it for the device test (Mon
11 Jan: sign in, Plan tab, account deletion) and for Play's reviewer sign-in at submission (Mon 18 Jan). Ben's
setup takes about three days to sign-in working, so it can move from 2 Jan to **Tue 5 Jan** at the latest. Other
threads (quiet opening, membership) may need it earlier; ask them before moving it.

| Date | Must be done | Threat |
| --- | --- | --- |
| Tue 22 Dec | Apple verification (passport route) | If Apple needs a callback or more ID, every Apple step waits |
| Wed 23 Dec | Google Play ID and trader verification submitted | Google can take several working days; holidays slow both |
| 26 to 31 Dec | A2, A3, A4, A6 merged; A7 plan agreed and build started (bridge) | Codex/Astra out until 26 Dec; CI queue per push |
| As soon as Apple verifies | Ben: Paid Applications Agreement, bank and tax forms, Small Business Program | Subscriptions can't be tested in the sandbox until the agreement is active |
| Fri 1 Jan | Signing set up (step 3), first TestFlight and Play internal builds | Needs steps 1 and 2 done |
| Tue 5 Jan | Latest day for Ben's sign-in setup | Later than this squeezes the device test |
| Fri 8 Jan | Sign-in live on keepwise.uk; reviewer account; privacy record filled; deletion verified; start the iPhone storage soak (section 6 step 13a, 11 days) | Without it Android can't be device-tested or reviewed |
| Mon 11 Jan | Android device test passed; A5 widgets merged | Needs Ben's Android phone |
| Wed 13 Jan | Android screenshots, listing claims approved | |
| Mid Jan | A7 built and checked by Gemini and Dot; Ben approves iPhone prices and purchase-screen wording; TestFlight external build | A7 is critical (payments) and is 2 to 3 weeks of work |
| Mon 18 Jan | Android submitted to Play production | A rejection costs 3 to 10 days; first Play review can take up to a week |
| Week of 25 Jan | Android and website launch (Ben releases) | |
| About Mon 25 Jan | iPhone and iPad device test with sandbox purchases; App Store submission with the subscriptions | IAP review adds questions; a rejection costs 3 to 10 days |
| Early February | Apple approval; Ben releases the iPhone app | |
