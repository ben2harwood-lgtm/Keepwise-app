# Store pack, version 1 (21 Dec 2026)

Everything the App Store and Google Play need for the first release of the redesigned app, pre-filled.
Listing text is in [LISTING.md](LISTING.md). Build history: RELEASE.md, SUBMISSION.md, STORE-HANDOFF.md.
Nothing here is submitted. Ben approves listing wording on claim cards and presses every button that signs,
pays, attests or submits.

## 1. What version 1 is

A Capacitor 9 app (`uk.keepwise.app`) with its own glass home, offline "Who to contact", check-in reminders
and native features, and the keepwise.uk website inside it in app mode (no site header or footer, glass tab bar,
no purchase offers or links to buy). Checker off.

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
| Apple 3.1.1 in-app purchase | **Medium to high.** The app shows member courses and the member library that are paid for on the website. Apple rejects apps that unlock paid digital content without offering it as an in-app purchase. Apple's exceptions: reader apps (books, video, audio, news), and free companion apps to a paid web tool (3.1.3(f)), with no purchase prompts. | Plan A: submit as a free companion with no purchase offers, no links to buy and no "subscribe on our website" text (all four guard layers already do this). A paying member's Account page in the app still shows past payment amounts: not a call to action, but a reviewer may read them as pricing, so hide the past-payment amount lines in app mode before submission. The renewal terms line and receipts stay readable, because they describe an existing commitment (STORE-HANDOFF.md, purchase audit exceptions). Reviewer note frames the household plan as the paid tool. Plan B, Ben's choice: add an Apple in-app purchase of the Family membership (Apple's Small Business Program takes 15%), or hide member-only content in the iPhone app. Decide before submission so a rejection costs days, not weeks. |
| Apple 5.1.1(v) account deletion | Required because the app lets people sign in to an account. | In-app route to `/account/delete` (built). Verify on devices with a test account. |
| Apple 2.1 reviewer access | Reviewers can't read an inbox for sign-in codes. | PR 321 (merged) gives one synthetic reviewer account with a fixed, expiring code. Create it a day before submission and paste it in App Review Information. |
| Apple 2.3 accurate metadata | Listing must match the build. | LISTING.md drops any section whose feature isn't live. |
| Apple Kids category, Play Families policy | Content is about children but the app is for adults. Choosing Kids or a child audience brings strict ads, data and parental-gate rules. | Apple: not Kids category, no "Made for Kids". Play target audience: 18 and over only; "not designed for children"; accounts are adult-only (privacy notice says so). |
| Age rating | Emergency and guide pages name sextortion, grooming and self-harm services. | Answer honestly: mature or suggestive themes and medical or treatment information, infrequent. Expect Apple 13+, Play PEGI 12 or Teen. |
| Play policy: billing | Google allows apps that only use content bought elsewhere, with no purchase links. | Same guards as Apple. |
| Play: new organisation account | Organisation accounts skip the 12-tester, 14-day closed test, but the console may still ask for testing evidence. | Check the console's Dashboard after verification; run internal testing either way. |

## 3. Notes for the reviewers

Apple (App Review Information):

> KeepWise is a free companion to the KeepWise household plan. Families set up and pay for their plan on keepwise.uk; the app has no purchase offers or purchase links.
> Native features: Face ID or passcode lock on the household plan and family code word; Home Screen widgets; offline "Who to contact" page with tap-to-call; local check-in reminders; offline reading of the plan and course lessons.
> "Who to contact" never needs unlocking and works without a connection. Calls, texts and websites need service.
> Demo sign-in: [reviewer email] and code [ten digits], valid until [date]. The account can be deleted in the app under Account, Delete my account; it is recreated on the next sign-in.

Google Play (App access): the same sign-in details, under "All or some functionality is restricted".

## 4. Privacy answers (pre-filled, provisional)

**Not yet attested.** Ben has not approved or attested these answers. They go to him only after his seven
provider checks below and the sharing-screen update (see the Shares gate) are done.

Source: the privacy notice (`app/privacy/page.tsx`), README Privacy, the reminder code. **Two things must be
true before Ben attests:** the provider record in `lib/privacy-verification.ts` is filled (PR 304; Ben checks
Cloudflare logs are off and the retention terms), and a test account confirms what sign-in sends.

Recommended answers (21 Dec, revised after two reviews). Rule used: when a data item could fit a label, declare it.
Household sharing rows apply if sharing can be reached in the app at submission; if it is still off, they can
drop, but declaring them does no harm. Everything below is linked to the account and none is used for tracking.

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
| Payments, renewal, receipts and the Founding free-year record | Purchases: Purchase history | Financial info: Purchase history (App functionality; Account management; Fraud prevention, security, and compliance) | Paid on the web, but the Account and Delete pages inside the app show this history and send cancel, refund and scheduled-deletion requests. Minimal payment records are kept six years for tax. |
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
| Purchases: Purchase history | Yes | App functionality | Paid on the web; viewed, cancelled and refunded in the app |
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
  join date, the locked plan, and when the household's membership runs until. "Shares: none" relies on Google's
  user-initiated transfer exception: the adult reads what is shared, then presses Start sharing, Ask to join or
  Approve. **Gate before submitting with sharing live:** the list shown before those buttons (`WhatIsShared` in
  `components/sync/SharingApp.tsx`) does not yet name each browser's short code and waiting or approved status,
  the household membership end date, or that adults approved later by someone else also see these details.
  Add those lines, with Ben's sign-off, first. If sharing is off at submission, this gate doesn't apply.
- Encrypted in transit: yes.
- Deletion: yes, in the app and at https://keepwise.uk/account/delete. That page already says a running
  membership must end first (deletion can be scheduled for the end of the paid period) and that minimal payment
  records are kept six years. Before submitting the URL, the page must show the name "KeepWise" in its visible text
  (Google requires the app or developer name); the membership thread owns that page.
- Not collected: location and diagnostics (both unless the provider record says otherwise), contacts, photos,
  messages, web browsing, health, advertising ID. The course-resume number (A6) stays on the phone, so it isn't collected.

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
5. **Ben:** device test (section 6) on iPhone, iPad and an Android phone.
6. **Ben:** take the final screenshots from the signed builds (SUBMISSION.md retake procedure).
7. **Ben:** do the provider checks in section 4, approve listing claims CLM-5402 to CLM-5413, fill App Privacy and Data safety, age rating,
   reviewer sign-in, then Submit for Review on both stores.

## 6. Real-device test script (both platforms; record build, device, OS, date, result)

1. Install from TestFlight or Play internal testing. Cold start: glass home appears, no purchase offers or links to buy anywhere.
2. Airplane mode: home opens; Who to contact opens and reads fully; website tabs show the offline note.
3. Back online: Who to contact numbers tap to the dialer (cancel the call). Help tab opens it from any screen.
4. Reminders: allow notifications, choose Every month, set the phone clock forward, the reminder fires and
   opens the check-in. Switch to Off: nothing more fires.
5. Learn tab: Courses, Guides and Research switch; open a guide; open a course session; back works.
6. Sign in with the reviewer account: Plan tab opens the dashboard; Account shows no purchase offers, upgrade or buy buttons, and (once hidden in app mode) no past-payment amounts; the renewal terms line and receipts still read;
   pricing, gift and checkout addresses are refused.
7. Face ID or fingerprint (A3): the plan and code word ask to unlock; cancel keeps them locked; Who to contact
   still opens; background the app for 5 minutes, it locks again.
8. Offline plan (A4): open the plan, go offline, reopen the app: the plan reads with the "Saved on this phone" note.
9. Widgets (A5): add all three; Who to contact buttons open the confirm-and-call sheet; the code word widget never
   shows the word; check-in shows the right days.
10. Delete my account: offline note when offline; online, the deletion flow completes and signs out.
11. Light and dark mode, largest text size, VoiceOver or TalkBack on home and Who to contact: everything reads
    and nothing overlaps.

## 7. Critical path to a late-January launch

**Learn Apple's 3.1.1 answer early.** Submit the real App Store version as soon as sign-in is live, with
"Manually release this version" selected. An approved version waits in Pending Developer Release, with no expiry
(Apple emails a reminder after 30 days), until Ben presses Release This Version; it can take up to 24 hours to
appear. A later build (widgets, final screenshots) is a new submission and needs another review, usually 1 to 3
days. TestFlight external review is no substitute: Apple describes it only as a review of builds for external
testers, and developers report it is lighter than App Store review, so a pass there doesn't tell us how
App Review will apply 3.1.1.

Early submission **Wed 6 Jan** (manual release), verdict by about **Fri 8 Jan**. If 3.1.1 is refused, build
Plan B 8 to 15 Jan and resubmit by **Fri 15 Jan**. Final build submission **Mon 18 Jan** either way,
approval by about **Fri 22 Jan**, release and public launch **week of 25 Jan**.

| Date | Must be done | Threat |
| --- | --- | --- |
| Tue 22 Dec | Apple verification (passport route) | If Apple needs a callback or more ID, every Apple step waits |
| Wed 23 Dec | Google Play ID and trader verification submitted | Google can take several working days; holidays slow both |
| 26 to 31 Dec | A2, A3, A4, A6 merged (bridge back 26 Dec; Gemini checks A3) | Codex/Astra out until 26 Dec; CI queue 40 to 60 min per push |
| Fri 1 Jan | Signing set up (step 3) and first TestFlight/Play builds | Needs steps 1 and 2 done |
| Tue 5 Jan | Sign-in live on keepwise.uk for the reviewer account; privacy record filled; deletion verified | Without sign-in the plan, course and deletion can't be reviewed, so the early verdict slips |
| Wed 6 Jan | Early App Store submission, manual release; Play internal testing | Needs App Privacy answers and the reviewer account |
| Fri 8 Jan | Apple's verdict on 3.1.1; Ben picks Plan B only if refused | Plan B (in-app purchase or hiding paid content) needs about a week |
| Mon 11 Jan | Device test passed on iPhone, iPad, Android; A5 widgets merged | Needs Ben's devices |
| Wed 13 Jan | Final screenshots, listing claims approved | |
| Mon 18 Jan | Final builds submitted on both stores | A 4.2 or other rejection costs 3 to 10 days |
| Week of 25 Jan | Ben releases both | |
