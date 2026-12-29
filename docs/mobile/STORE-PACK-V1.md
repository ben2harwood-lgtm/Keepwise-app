# Store pack, version 1 (21 Dec 2026)

Everything the App Store and Google Play need for the first release of the redesigned app, pre-filled.
Listing text is in [LISTING.md](LISTING.md). Build history: RELEASE.md, SUBMISSION.md, STORE-HANDOFF.md.
Nothing here is submitted. Ben approves listing wording on claim cards and presses every button that signs,
pays, attests or submits.

Revised 28 Dec 2026 after the outside review Q06 (Astra, J01-1 to J01-21). Where this pack and an older paper
disagree, this pack and LISTING.md version 3 win. Where a finding needs Ben's attestation, a legal view, outside
evidence or a real device, it is a named checklist item in SUBMISSION.md, not something this pack claims is done.

## 1. What version 1 is: one January release

A Capacitor app (`uk.keepwise.app`) with its own glass home, offline "Who to contact", check-in reminders and
native features, and the keepwise.uk website inside it in app mode (no site header or footer, glass tab bar).

Requires iOS 17 or later (iPhone and iPad), the deployment target of the app, its widgets and its tests.

**One release, everything together (Q06 J01-19).** The website, the Android app and the iPhone and iPad app open
together in January, once Apple has approved the app and its subscriptions. There is no minimal fallback build, no
early-January store opening, and no separate later iPhone date. The public opening waits for Apple's approval; see
section 7 for how the stores' release controls allow that.

| Part of the January release | iPhone and iPad | Android | Proof needed (section 6) |
| --- | --- | --- | --- |
| Offline Who to contact, reminders, guides, code word | Yes | Yes | Steps 2 to 5 |
| Face ID, Touch ID or passcode lock (fingerprint, face or screen lock on Android) | Yes | Yes | Step 7 |
| Household plan readable offline | Yes | Yes | Step 8 |
| Home Screen widgets | Yes (N5, WidgetKit, in 2351a56b8) | Yes (A5) | Step 9 |
| Sign-in that stays, course resume | Yes | Yes | Steps 6, 5a |
| Household sharing (invite, approve, remove, leave) | **Off at launch** (Ben, 29 Dec): held in code (`lib/sync/held.ts`). No store text, screenshot, reviewer note or privacy answer describes it | Same | Not tested at launch (step 6a) |
| Membership | Sold as an Apple auto-renewing subscription in the app (A7, on the Apple subscriptions branch, see below) | Not sold: consumption-only. Members who joined on the web sign in | Steps 12, 13 |
| Account deletion: immediate for every account; at the end of the paid period also offered for a membership bought on keepwise.uk | Yes | Yes | Step 10 |
| Share-to-check | Off. No CheckThis.appex | Off. No share alias | SUBMISSION blocker 14 |

**Where the Apple purchase code lives.** At 2351a56b8 none of it is in this branch. It is on the Apple
subscriptions branch (commit 0ccfd42ee), which joins the launch build before submission: the purchase screen
`/app/membership`; `appleIapEnabled()` (needs `KEEPWISE_APPLE_IAP=1`, and Ben's yes in the code) and
`appleSalesOpen()` (that, plus the release and holding-page checks, `lib/apple-iap/review.ts`); the reviewer purchase
route `KEEPWISE_REVIEW_PURCHASE` with the reviewer-only Account link "Membership in the KeepWise app"; and
docs/launch/APPLE-SUBSCRIPTIONS.md ("While Apple reviews the app"). A link to the purchase screen for ordinary buyers
once sales open is **not built yet**: it is an engineering dependency (in progress on the membership work, commit
1d461654c, on the Mac) and must be in the build before submission.

**The checker.** At 2351a56b8 the checker is built but off (`KWCheckerLive` false), and RELEASE.md's OFF check
requires that the iOS archive has no `CheckThis.appex` and Android has no SEND alias. **For January the checker is
OFF, and that is the only state** (roll-117 Q04 J01-5, Q05 J01-4): no extension in the archive, no Android share
entry or SEND alias, no reachable checker screen or "opens soon" note in the installed apps, nothing about it in the
listing or reviewer notes. Before submission, confirm on the signed builds that `CheckThis.appex` is absent and the
Android package has no share alias (`check-package.py` checks both).

*Later release only (not January):* turning the checker on needs the RELEASE.md checker holds closed, the checker
live for the reviewer, its inputs and any outside processing in the privacy answers, the listing and reviewer note
describing it (Apple 2.3.1 and 4.4) and section 6 testing it. An extension embedded but switched off is never allowed.

Which features need a membership, on each platform, is set by the build's access rules. Ben confirms the list
before LISTING.md version 3 is approved, and the reviewer note names it.

## 2. Review risks and what we do about each

| Rule | Risk | What we do |
| --- | --- | --- |
| Apple 4.2 minimum functionality | Low to medium with the full offering. A web view of a website is the classic rejection; Apple 4.2 asks for more than "a repackaged website". | Ship the native features (lock, widgets, offline pages, local reminders) and prove each on the signed build (section 6). Reviewer note lists them. Never submit the bare shell. |
| Apple 3.1.1 in-app purchase | **High if not met.** The app opens member courses and the member library. 3.1.1 says unlocking "access to premium content" must use in-app purchase. 3.1.3(f) does not fit KeepWise (section 2a). | **Decided 22 Dec (Ben): Plan B1.** The membership is sold as an Apple auto-renewing subscription on iPhone and iPad (A7). The purchase screen is `/app/membership`. Since 28 Dec the plan is one January release of everything once Apple approves (section 1); the older "Android late January, iPhone early February" split is withdrawn. |
| Apple 2.3.2 metadata for paid items | The listing must say which features need a purchase and that the membership is an auto-renewing subscription. | LISTING.md version 3 has a MEMBERSHIP section and Terms of Use and privacy links (pending Ben + Astra). |
| Apple subscription page and metadata | Apple asks for links to the Terms of Use and privacy policy in the app and in the App Store metadata, and a purchase screen that shows the product, period, benefits, full renewal price and how to restore. | Purchase screen (A7): Apple's price per period, the renewal terms line (CLM-393-002), Restore purchases, Manage subscription, and links to /terms and /privacy (`components/apple/ApplePaywall.tsx` on the Apple subscriptions branch (commit 0ccfd42ee)). Still missing: what each tier includes (CLM-393-019, 020), the UK pre-purchase information (CLM-393-021) and the renewal line by the buttons (CLM-393-022), which wait for Ben and the legal check; no buy button shows until they are approved. |
| Apple 5.1.1(v) account deletion | Required because the app lets people sign in. With a subscription, Apple accepts scheduled deletion only beside an option to delete the account immediately; Apple billing goes on after a KeepWise account is deleted unless the person cancels with Apple. | The deletion page must offer immediate deletion and, for a membership bought on keepwise.uk only, deletion at the end of the paid period, say that an Apple subscription must also be cancelled in Apple's settings (CLM-400-121, on the Apple subscriptions branch (commit 0ccfd42ee)), and link to managing it. RELEASE.md (commit c7ef4389) makes the immediate option a device-test requirement. The website deletion page at 2351a56b8 still offers "End my membership now and continue" or "Delete my account when my membership ends": the immediate route for an Apple subscriber, and the shared-plan treatment, are website work (Q04) and are tested in section 6, step 10. |
| Apple 2.1 reviewer access | Reviewers can't read an inbox for sign-in codes. | Up to four synthetic reviewer accounts (never had, expired, active, and deletion for the deletion test), each with its own fixed code, switched on with `REVIEWER_SIGN_IN` (SUBMISSION.md). Run `scripts/reviewer-accounts.mjs` a day before submission and paste the accounts in App Review Information and Play App access. |
| Apple 2.3 accurate metadata | Listing must match the build. | LISTING.md version 3: a section stays out until its section 6 step passes on the signed release build. |
| Apple Kids category, Play Families policy | Content is about children but accounts and purchases are for adults. Google judges the audience by who the app is designed for, its content and presentation, and supervised use does not by itself rule children out (roll-117 Q04 J01-7, Q05 J01-3). | Apple: never the Kids category, no "Made for Kids". Play target audience: **Ben decides, from an assessment written here before submission**, not fixed in advance. The assessment reads the January course, academy, emergency page, illustrations and language: adults sign in and buy; the household plan, guides and reminders are written to adults; but the family course and the academy include parts children read or answer themselves with an adult, and the emergency page speaks to children ("Tell an adult you trust now"). The two honest answers: **adults only** (18 and over, if the assessment finds no part designed for children to take part in) or **adults and children together** (add the matching younger age groups; then Google's Families policy applies before submission: no ads; identify and disclose the technical data collected from children and users of unknown age (page address, time, IP address and the location a processor infers, as the privacy notice "For children" and section 4 say); check that only permitted identifiers and SDKs are used; a neutral age question if any part is for adults only; and complete the Families declarations (roll-129 Q04 J01-7)). Record the answer and the assessment here: [Ben's answer, date] |
| Age rating | Emergency and guide pages name sextortion, grooming and self-harm services, and Who to contact gives crisis steps (when to call 999, keeping someone safe, overdose and self-harm routes). An adult tick is not age assurance. | **No predicted rating; use the rating the questionnaires give.** Ben answers both from the launch build as it is (household sharing off, Ben 29 Dec; answer again before sharing is ever switched on), using the full answer tables in "Age rating answers" below (roll-117 Q05 J01-2). Content-frequency answers follow a read of the whole January library, not this table alone. |
| Play policy: billing | Low. Google's Payments policy (answer 10281818): "Google Play allows any app to be consumption-only, even if it is part of a paid service." Google allows some explanatory wording without links in consumption-only apps. | We choose a stricter line than Google requires: nothing can be bought in the Android app, no links to buy, and the only membership wording is "Memberships can't be bought in this app." Android keeps the no-purchase guards (middleware, native URL blocks, store-guard.js, data-kw-buy tags). |
| Play: testing before production | Google's 12-tester, 14-day closed-test rule applies to new **personal** developer accounts, not to every organisation account. | Ben checks which account type the console shows. If it is an organisation account, the rule doesn't apply; run internal testing either way. If the console asks for testing, follow what it asks. |
| Apple build tools (checked 29 Dec 2026) | Since 28 April 2026 every upload must be built with Xcode 26 or later and the iOS 26 SDK; the deployment target (iOS 17) is fine. | Archive the release on the Mac with Xcode 26 or later; the upload is refused otherwise. |
| Apple age rating questions (checked 29 Dec 2026) | Since 31 January 2026 App Store Connect asks the updated age rating questions (new 13+, 16+ and 18+ bands). Updates are blocked until they are answered. | Ben answers the new questions in App Information from the launch build as it is, as the "Age rating" row says. |
| Play app content declarations (checked 29 Dec 2026; answers settled after roll-112 Q03 and Q05) | Play Console asks every app for App access, Ads, Content rating (unrated apps aren't allowed), Target audience, Data safety, Health apps, Financial features, Government apps and account deletion, and every app must be registered for Android developer verification. | App access: restricted, with the "active" and "deletion" accounts (section 3). Ads: No. Financial features: none (scam guidance is education, no financial service). Government apps: No, and the Play description says KeepWise is independent and where its contact details come from (CLM-9323, Google's government-information rule). Health apps: **Ben decides** (BEN list): recommended, tick both "Emergency and First Aid" (Who to contact routes to 999, overdose and crisis services) and "Mental and Behavioral Health" (self-harm and crisis signposting, wellbeing guides) (roll-117 Q05 J01-1); nothing else (no diagnosis, treatment, tracking or health data). With either ticked, the Play description must carry the medical disclaimer CLM-9325 (LISTING.md). The emergency thread owns any line on the emergency page itself. Data safety: section 4's January answers. Account deletion: Yes, with https://keepwise.uk/account/delete. Developer verification: check Play Console's Home shows `uk.keepwise.app` registered to the verified organisation. Target API 37 meets the 31 August 2026 rule. |
| Play trader status and availability (roll-112 Q05 J01-13, J01-14) | Google asks every developer account to declare trader status by 1 February 2027, UK-only apps included, and shows a trader's contact details on the listing. Play also needs a support email. | **Ben**: declare FRM SYSTEMS LTD a trader, with the company's registered address, hello@keepwise.uk and a phone number he is happy to publish. Play support email: hello@keepwise.uk. Availability: United Kingdom only on both stores (UK emergency numbers, UK terms and UK prices). Apple's EU trader rules don't apply to a UK-only app; answer Apple's account-level prompt truthfully. |
| Play: Android vitals from 15 February 2027 (roll-112 Q03 J01-8) | Apps over 10 MB of DEX code need R8 optimisation coverage, and memory thresholds apply. | R8 is on (`minifyEnabled`). After the first upload, record DEX size from App Bundle Explorer in this row; KeepWise has no native libraries (`check-package.py` fails a bundle with any), so 16 KB page sizes are met. Watch Android vitals memory after launch. |

### Age rating answers (roll-117 Q05 J01-2)

Recommended answers for both questionnaires, from the launch build (checker off, household sharing off). Frequency
answers stay subject to a read of the whole January library; answer the branch each console actually shows, and never
turn missing evidence into a "No".

**Apple (App Information, updated questions since 31 January 2026; bands include 13+, 16+ and 18+):**

| Question | Recommended answer |
|---|---|
| Parental controls | No. The household lock protects private material; there is no child-content management system. |
| Age assurance | No. An adult declaration is not age assurance. |
| Unrestricted web access | No, provided the signed build keeps browsing to KeepWise and opens other sites outside the app (section 6). |
| User-generated content | No. Private local answers are not distributed. |
| Social media; disabled for under-13s | No; not applicable. |
| Messaging and chat | No. The phone and Messages apps are not KeepWise messaging. |
| Shared location | No. |
| Advertising | No, subject to the SDK and network checks. |
| Profanity or crude humour | None. |
| Horror or fear themes | None, after checking the fictional course scenarios. |
| Alcohol, tobacco or drug references | Check the full library; the overdose route is the only reference known. |
| Dating and relationships | No. |
| Medical or treatment information | **At least infrequent** (emergency medical routes on Who to contact). |
| Health or wellness topics | **Presence question:** Yes if any guide gives lifestyle or self-care recommendations (wellbeing, screen time). Decide from the guides themselves. |
| Mature or suggestive themes | **At least infrequent** (abuse, sextortion, trauma and serious crime are subjects). Reassess frequency across the library. |
| Sexual content or nudity; graphic sexual content | None (safeguarding references are not depictions). |
| Cartoon, fantasy, realistic or prolonged violence | None, after checking fictional scenarios. |
| Guns or other weapons | None. |
| Gambling; simulated gambling; contests; loot boxes | No. |
| Made for Kids | No. |
| Higher age override | Use Apple's calculated rating unless the licence sets a higher minimum age or Ben deliberately chooses a higher supported rating. |

**Google Play (IARC questionnaire):**

| Question area | Recommended answer |
|---|---|
| Type | Non-game: educational or reference utility. |
| Violence | No graphic depictions. Disclose text references to harm and threats wherever the question includes them. |
| Sexuality and nudity | Non-graphic safeguarding references present; no sexual imagery. |
| Language | No offensive language. |
| Controlled substances | Check the whole library and the exact overdose wording on the live pages. |
| Gambling | No. |
| Fear, distress and mature subjects | Present: disclose the safeguarding and mental-health crisis content wherever asked. |
| User interaction; user content exchange | No (household sharing off). |
| Location sharing | No. |
| Digital purchases | No Android purchases; existing memberships give access. |
| Unrestricted internet | No, subject to the section 6 navigation test. |
| Advertising | No, subject to the final SDK check. |
| Health functionality | Answer through the Health apps declaration (row "Play app content declarations"). |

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
the app" is banned; account, privacy and help pages are fine if they don't lead to buying). Google's policy does
allow some explanatory wording without links in a consumption-only app; KeepWise chooses the stricter line on
purpose (section 2, Play billing row), so Android stays as it is.

**Plan B1: offer the membership as an Apple in-app subscription on iPhone and iPad.**

- What it is: the same Family memberships as auto-renewing subscriptions in one subscription group, bought
  through StoreKit in the app. Web members still sign in as now (allowed under 3.1.3(b) once the same thing is on
  sale in the app).
- Build: a native StoreKit 2 bridge in the Capacitor shell, or a maintained plugin. A paywall screen in app mode
  on iOS only. A server route for App Store Server Notifications v2 that grants and ends membership. Restore
  purchases. Merge Apple and Stripe entitlements, and stop a person paying twice. UK subscription wording, and
  cancel and refund paths that point to Apple's own settings. Sandbox and TestFlight tests. Tier 2 (payments), so
  it needs the outside check.
- Effort: about 2 to 3 weeks of build and test (estimate from 22 Dec). The submission date now follows the single
  January release (section 7).
- Ben's part: the Paid Applications Agreement, bank and tax forms in App Store Connect, enrolment in the Small
  Business Program, prices for each subscription, and sign-off on the paywall wording (price wording is
  sensitive).
- Cost (corrected 28 Dec, Q06 J01-21): Apple's commission is 30%, or 15% only (a) once KeepWise's Small Business
  Program enrolment is accepted and in effect, or (b) for a subscriber's paid service after their first year of
  continuous subscription. It is worked out on the price without tax. Ben confirms the effective date of any
  enrolment and budgets with the rate that really applies on launch day. Apple collects and pays the UK VAT on
  those sales. The Apple Developer Program has an annual membership fee; renew it before it lapses.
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

**Decision (Ben, 22 Dec 09:01): B1 now.** Brief A7 in the app briefs; the bridge builds it. The dates in that
decision (Android and web late January, iPhone early February) are replaced by the single January release of
everything once Apple approves (section 1 and section 7).

## 2b. Quiet opening (holding page on keepwise.uk from about 2 Jan)

keepwise.uk may show visitors one "opening soon" page from about 2 Jan, with the real sign-in, support, privacy,
terms and deletion pages working behind it. Apple's 2.1(a) refuses "placeholder text, empty websites, and other
temporary content", so:

- Listing URLs must be the real pages, never the home page. Apple Support URL: the real support page
  (https://keepwise.uk/trust today; use the path the quiet-opening PR keeps open). Apple Privacy Policy URL and
  Play privacy policy: https://keepwise.uk/privacy. Terms of Use (EULA) in the Apple description:
  https://www.apple.com/legal/internet-services/itunes/dev/stdeula/. Use Apple's standard EULA only. KeepWise
  subscription terms: https://keepwise.uk/terms. Play account deletion URL: https://keepwise.uk/account/delete.
  Leave Apple's optional Marketing URL and Play's website field empty while the holding page is up.
- Before submission, open each of those URLs signed out, on a phone, and check that each shows the real page and
  not the holding page.
- The app itself loads keepwise.uk in app mode. Check that the app (user agent "KeepWiseApp/") and the reviewer
  sign-in get the real site, not the holding page. Otherwise the review sees an empty app.
- Add this line to the reviewer notes while the holding page is up: "keepwise.uk shows a short holding page to
  visitors until our public opening. The app, the reviewer sign-in, and the support, privacy, terms and
  account-deletion pages are the full, live service."

## 3. Notes for the reviewers

Google Play (App access, "All or some functionality is restricted"). CLM-9318, pending Ben + Astra (registered as pending-ben). It is
not the base for Apple's note any more; Apple's is below.

> KeepWise helps UK families agree a household plan for online risks, with guides and a family course. Existing members sign in to use what they have. No purchases or purchase links are available in this Android app.
> Native features: fingerprint, face or screen lock on the household plan and family code word card; Home Screen widgets; an offline Who to contact page; local check-in reminders; offline reading of a previously opened household plan with the household lock on.
> Who to contact is bundled in the app and can be read without KeepWise sign-in or an internet connection. Calls, texts and websites need a suitable connection and device. Please don't place real calls or send messages during review.
> Sign-in, no inbox needed: on the app's home tap Sign in, enter the email below, tick the adult box and ask for a code, then type the ten-digit code below in "Code from the email". No email is sent to these accounts.
> Account with a running membership (all member pages): [active reviewer email], code [ten digits].
> To try account deletion, please use the separate account [deletion reviewer email], code [ten digits]: Delete my account is on the app's home and in Your account. Signing in to it again brings it back, so it is ready for every review.
> All details in these accounts are made up, and they work at all times.

Not part of the note (never paste this): this Play wording is for Google Play only, never Apple's note; include
each native feature only if it is in the submitted build. The lock is named with the Android lock words of the
Play listing (fingerprint, face or screen lock: `BIOMETRIC_STRONG` or `DEVICE_CREDENTIAL`); never Face ID, which is Apple's. The Play note's "offline reading of the plan and course
lessons" and "Home Screen widgets" (the line commit c7ef4389 also edits) stay only once section 6 steps 5a, 8 and 9
pass on the signed Android build; otherwise cut them.

Apple (App Review Information, Notes; at most 4,000 bytes). CLM-9317, pending Ben + Astra (registered as pending-ben); replaces
CLM-5413 for Apple. Fill every bracket with real, tested details before submission; never put the code or
contact details in the repo. The note is about 3,800 bytes before the brackets are filled, so after filling them,
count the final text (`wc -c` on a UTF-8 copy, or paste and check App Store Connect accepts it): it must be 4,000
bytes or fewer. If it is over, shorten the Widgets or Reminders lines, never the account, deletion or safety lines
(roll-117 Q05 J01-10).

> KeepWise helps adults and families in the UK agree a household plan for online risks, with guides and a family course. Accounts and purchases are for adults.
>
> The app has bundled screens with native device features (home, Who to contact, check-in reminders, the lock and Home Screen widgets) and shows keepwise.uk inside the app for the rest. Services: Cloudflare (hosting), Supabase (accounts and sign-in), [email sender] (sign-in emails), Stripe (memberships bought on our website), Apple StoreKit (memberships bought in this app).
>
> REVIEW ACCESS (no inbox needed)
> On the app's home tap Sign in, enter one of the emails below, tick the adult box and ask for a code, then type that account's ten-digit code in "Code from the email". No email is sent to these accounts, and they work at all times. All details in them are made up.
> 1. Never had a membership: [email], code [ten digits]. Use it to buy in the sandbox.
> 2. Membership ended (an expired Apple subscription): [email], code [ten digits]. Use it to subscribe again.
> 3. Running membership: [email], code [ten digits]. Every member page opens at once: Library, Courses and the household Plan.
> 4. For account deletion: [email], code [ten digits]. Signing in to it again brings it back, so the other three keep their states.
>
> SUBSCRIPTIONS
> Sign in with account 1 or 2, open Your account, then "Membership in the KeepWise app". It lists [product names and periods] ([final product ids]). Choose one to buy in the sandbox. After buying, open Library to see the member content. To restore, open Membership in the KeepWise app again and choose Restore purchases. Manage subscription is on Your account. Members who joined on keepwise.uk sign in to use what they have; the app does not send anyone to buy outside the app. Purchases use Apple's test environment and the app's ordinary sales open with our public launch, so until then only these review accounts see the Subscribe buttons.
>
> FEATURES
> Who to contact opens from the home screen without signing in and is bundled in the app. Please don't place real calls or texts.
> Lock: on the home, turn on the household lock. The plan and the family code word card then ask for Face ID, Touch ID or the device passcode. Turning the lock off opens them without it.
> Plan: signed in with account 3 and the lock on, open Plan, then the household plan. Within an hour of signing in, turn on airplane mode (check in Control Center that Wi-Fi is off too) and reopen the app: the saved plan still opens behind the lock. Review accounts aren't kept signed in, so after an hour it asks for a connection.
> Widgets: add KeepWise from the widget gallery. Who to contact opens the app at Who to contact; the code word widget opens the code word card, behind the lock when the lock is on.
> Reminders: on the home, under Next family check-in, choose Every month or Every 3 months and allow notifications.
> Course: Learn, Courses. Reopening a session starts it from the beginning. To test resuming at the exact step, first mark one session finished (progress is kept only after that), then open the next session, go a few steps in, leave, and reopen the app: Home shows Continue where you left off, which opens that session at the step reached.
> Account deletion: sign in with account 4, then Delete my account on the home or in Your account. It offers deletion now. Deleting at the end of the paid period is offered only for a membership bought on keepwise.uk; with an Apple membership, deletion happens straight away, and the page says the Apple subscription must also be cancelled in Apple's settings.
> [While the holding page is up: keepwise.uk shows a short holding page to visitors until our public opening. The app, the reviewer sign-in, and the support, privacy, terms and account-deletion pages are the full, live service.]
>
> Tested on [iPhone and iPad models, iOS and iPadOS versions, build number]. Available in the United Kingdom only.

Not part of the note (never paste this): the Widgets line, and "widgets" in the list of native screens, stay only
once section 6 step 9 passes on the signed iPhone and iPad build, as in LISTING.md; otherwise cut them. Immediate
deletion is a submission blocker, never a sentence to cut (roll-112 Q01 J01-4, Q03 J01-10): CLM-400-120, 121, 123 and
the Apple retention line must be approved and live, the email-only rollback off, and section 6 step 10 passed for a
free account, a web member and an Apple sandbox member, before either app is sent. Fill the four accounts and codes
in App Store Connect only, never here. Before sending, sign in to each of the four on a signed build and check its
state; if one fails, don't send.

Apple's contact fields (name, a monitored email, a phone number in international format) are filled in App Store
Connect by Ben, not here.

**Review accounts.** SUBMISSION.md "Reviewer sign-in" is the procedure (roll-106 Q09 J01-6): four made-up accounts, "never
had", "expired", "active" and "deletion", each with its own fixed code, switched on with `REVIEWER_SIGN_IN` and no end
date, so they work at all times. `scripts/reviewer-accounts.mjs` sets their states: run it before each review, and again if "expired" or "active" was
deleted by mistake. Reviewers try deletion on the "deletion" account, which signing in again recreates as it should be. The earlier one-address record is retired.

## 4. Privacy answers (full-launch inventory, provisional)

**Not yet attested.** The answers Ben enters for January are the "January launch answers" further down this
section; the table straight below is the full inventory, with later features, kept for reference only.
Ben has not approved or attested these answers. They are the working inventory for the
January release, covering Apple purchases, every other launch feature and household sharing (Q06 J01-8). At
2351a56b8 household sharing is held in code (`lib/sync/held.ts`: `sharingHeld` returns true) until the sharing work lands and Ben approves it; this is the full inventory. **Launch (Ben, 29 Dec): household sharing is off**, so the launch answers leave out every line that only sharing collects. The answers submitted
for a build are taken from it by what that build really collects and sends (roll-92 Q03 J01-3): the lines that only
sharing collects (household relationships, contacts, the encrypted shared plan and anything else marked sharing
below) are declared only if sharing is switched on in that release and section 6's sharing test passed on it.
Whatever is submitted, and no change after launch is exempt: if a later release, website-only
or not, changes what is collected or who can see it, these answers, both iOS privacy manifests and the privacy
notice are checked again and Ben re-attests before that change goes live. Both stores require the declarations to
be accurate; declaring something the app does not collect is not a safe default either.

**Before Ben attests, all of these are true:**
1. The provider checks below are done and recorded in `lib/privacy-verification.ts` (docs/launch/PROVIDER_RECORD.md).
2. A test account has signed in, bought (web and Apple sandbox) and deleted itself, and the
   server records were read to confirm what each step sends and keeps.
3. The published privacy notice says the same as these answers. The changes it still needs are listed for the
   privacy-notice owner in the Q06 privacy-notice change list (store-apps/q06-privacy-notice-changes.md in the
   project files); this pack does not edit the notice.
4. The signed iOS archive's privacy report and manifests match (see "SDKs and manifests" below).

Rule used: place each item by what it is and how it is used, using Apple's definitions
(developer.apple.com/app-store/app-privacy-details) and Google's (Play Console Help "Provide information for Google
Play's Data safety section"). Both stores count data collected through a web view the app controls. Google purpose
names are quoted exactly: App functionality; Account management; Developer communications; "Fraud prevention,
security, and compliance".

| Item | Apple label | Google label (purposes) | Notes |
| --- | --- | --- | --- |
| Adult's email address, including the partly hidden form other adults see | Contact info: Email address | Personal info: Email address (App functionality; Account management; Developer communications; Fraud prevention, security, and compliance) | Sign-in, account notices, legally required purchase and cancellation notices, security. |
| Account ID and sign-in session (up to an hour, or up to 30 days with "Keep me signed in") | Identifiers: User ID | Personal info: User IDs (App functionality; Account management; Fraud prevention, security, and compliance) | Membership, household, receipts, email choices. The Apple purchase is linked by `appAccountToken`, which is the account ID. |
| Per-browser device ID and public key (household sharing; not a hardware or advertising ID) | Identifiers: Device ID | Device or other IDs (App functionality; Account management; Fraud prevention, security, and compliance) | The four-character short code is worked out on each device and not sent. |
| **Visitor IP address** | **Collected.** Identifiers: Device ID where it is used to tell requests apart; App functionality (security) | **Collected, not ephemeral, required.** Device or other IDs (Fraud prevention, security, and compliance) | Corrected 28 Dec (Q06 J01-9): KeepWise's own code does read it. `lib/edge-guard.ts` keeps each IP with its request times in the Worker's memory across requests (a one-minute window, up to 5,000 addresses) to limit requests to /api and /auth. That is more than handling a single request. Cloudflare Security Events and Security Analytics, and Supabase (`auth.sessions.ip`, auth logs) may keep it too: see the provider checks. |
| Country or region worked out from the IP | Location: Coarse location, if kept or seen by KeepWise | Location: Approximate location, if kept or inferred | Cloudflare security records show a country. Decide from provider checks 4, 4a and 5. |
| Page requests, account activity, sharing actions and request counts (sharing ten-minute count; edge request count) | Usage data: Product interaction and/or Other usage data | App activity: App interactions or Other actions (App functionality; Fraud prevention, security, and compliance) | Add Analytics as a purpose only if any of it is used for analytics. |
| Household relationships: which accounts share a household, who invited or approved whom, waiting or approved, dates | **Contacts** (a social graph), with the identifiers above | **Contacts**, with the identifiers above | Added 28 Dec (Q06 J01-11): readable links between people are social-graph data on both stores. |
| Purchases: Stripe and Apple transaction references, plan, amounts, dates, renewals, cancellations, refunds; the Founding free-year record; the coded Apple reference kept after deletion | Purchases: Purchase history | Financial info: Purchase history (App functionality; Account management; Fraud prevention, security, and compliance) | Apple data comes from what Apple signs (transaction route, notifications, hourly catch-up). Android sells nothing; whether Android declares it depends on what leaves the phone, not on what it shows (section 6 step 6a; the January table decides). Minimal payment records are kept six years for tax (`lib/payment-retention.ts`; the notice must use that text). |
| Card or bank details | Not collected | Not collected | Only Stripe or Apple handle them. Confirm with one real web transaction and one sandbox Apple purchase. |
| Locked household plan and the locked recovery copy of the household key | User content: Other user content | App activity: Other user-generated content (App functionality) | Declared on both: KeepWise can't read the payload, but Google's exemption needs end-to-end encryption to be established, and the metadata around it is readable. |
| Recovery check value, key fingerprints and other security references | Other data: Other data types | Personal info: Other info, or Device or other IDs where it identifies a key or browser (Fraud prevention, security, and compliance) | Corrected 28 Dec (Q06 J01-11): security records made by the system are not user-generated content. |
| Email choices, opt-in dates and notice delivery records | Usage data: Other usage data; Other data types for delivery records | App activity: App interactions; Personal info: Other info for delivery records (Account management; Developer communications) | Used to retry notices and work out cancellation and refund deadlines. |
| "I am an adult signing in to my own account" tick | Not collected (checked, then discarded) | **Declare** as Personal info: Other info, and mark it ephemeral only if nothing else under that type is stored | Google counts data sent off the device even if discarded at once (Q06 J01-11). |
| Deletion receipts and account references kept after deletion | Identifiers: User ID or Other data types, where linkable | User IDs or Other info, where linkable | Account administration, security and legal compliance. |
| Kept only on the device: course progress and resume point, reminders and notification text, saved answers, incident notes, offline plan copy, widget data in the App Group | Not collected | Not collected | Only while nothing of it reaches KeepWise: confirm no backup, sync or telemetry sends it. The privacy notice still has to describe it (change list item P6). |
| Face ID, Touch ID, fingerprint | Not collected | Not collected | The system checks it; the app receives only yes or no (`deviceOwnerAuthentication` on iOS, `BIOMETRIC_STRONG` or `DEVICE_CREDENTIAL` on Android). |
| Checker inputs (shared text, pictures, links) | **NOT CHECKED** | **NOT CHECKED** | Only if Ben ships the checker (section 1). Then every input that leaves the phone, and any outside processing or AI provider, is assessed before attestation. |
| Support email from the phone's mail app | Not collected by the app | Not collected by the app | Correspondence is still covered in the privacy notice. Reassess if an in-app form is added. |
| Crash, performance and diagnostic data | Not collected, if the archive check shows no crash or analytics SDK and no log is used for diagnostics | Same | Security logs alone are not diagnostics. |

**Linked and tracking.** Apple's test is used throughout (roll-117 Q04 J01-10): data is "linked to you" if it can be tied
to the person through their account, their device or any other identifying detail. Traffic with no account (the IP
before sign-in) counts as linked unless there is evidence it is effectively de-identified; lacking an account name is
not enough. The January table answers Device ID as linked. Purpose is App functionality (security is part of
it for Apple), plus any other purpose the evidence shows. Tracking is answered **No** only after checking that
neither KeepWise nor any partner or SDK uses the data for tracking as Apple defines it. Household sharing is not
tracking.

**SDKs and manifests (Q06 J01-14).** The app is a Capacitor app, so it does contain a third-party SDK: Capacitor
(`@capacitor/ios`) is on Apple's list of SDKs that need their own privacy manifest and, where required, a signature.
Commit c7ef4389 adds the archive check to RELEASE.md (the Capacitor manifest must be inside the archive, and Generate
Privacy Report is saved). Before attestation, engineering on the Mac also:
- lists every SDK and plugin in the archive, with its manifest and signature where Apple requires one;
- checks the app's, the widget extension's (`Widgets/PrivacyInfo.xcprivacy`, in 2351a56b8) and, only if the checker
  ships, the share extension's manifests: collected types, required-reason APIs (UserDefaults for the App Group, file
  timestamps) and tracking domains;
- records every network connection the app and its web view make (proxy log on a test phone), so the "no tracking"
  and "no analytics" answers rest on evidence.
  Simulator evidence, 28 Dec (network-evidence-28-dec.md in the project files): every walk reached only our own site and
  the bundled pages, https only, no third party and no SDK calls. The one other connection is iOS's own Safe Browsing
  check, which Apple runs for WKWebView (isFraudulentWebsiteWarningEnabled); it is not data KeepWise collects. Still
  to do on real phones: Android, request bodies, and the live suppliers (Supabase, Stripe, the email sender, Cloudflare).
The app's manifest (`App/PrivacyInfo.xcprivacy`) now lists the January launch types below, marked not attested
(roll-112 Q04 J01-2/3): Email address, User ID, Device ID, Purchase history, Product interaction, Other usage data,
Other data types. Other user content is gone (with household sharing off nothing a person writes leaves the phone),
Contacts is not added (household relationships exist only with sharing). Coarse location is added only if the
provider checks below show a kept location. The share extension's manifest ships only with the checker.

**Provider checks for Ben (before he attests; they also fill `lib/privacy-verification.ts`, see
docs/launch/PROVIDER_RECORD.md).** Sign in once on keepwise.uk first, so the logs have a real request to look at.
The IP is collected in any case (edge request limit); these checks decide how long it is kept, by whom, and whether
a location comes from it.

1. Cloudflare, Workers & Pages, the keepwise Worker, Settings, Observability: Workers Logs and Traces are off, and
   no Tail Worker is attached. (Turning Workers Logs off does not settle the IP question on its own.)
2. Cloudflare, Analytics & Logs, Logpush (both the account and the keepwise.uk zone): no jobs.
3. Cloudflare, Analytics & Logs, Web Analytics: off for keepwise.uk. Zaraz: off.
4. Cloudflare, Security, Events: which rules are on (WAF managed rules, rate limiting, Bot Fight Mode). These events
   record the visitor IP and country for requests a rule acts on. Note how long Cloudflare keeps them for this plan.
4a. Cloudflare, Security, **Analytics** (Security Analytics): it covers all incoming traffic, including requests no
   rule acted on. Note what it shows (IP, country, path) and how long it is kept on this plan.
5. Cloudflare, Rules, Settings, Managed Transforms: "Add visitor location headers" is off. Network: note whether IP
   Geolocation is on (KeepWise code doesn't read it, but it means a location is worked out from the IP).
6. Supabase, Logs (Auth and API logs) and Authentication, Audit logs: look at the test sign-in. Is the IP shown
   the visitor's own, or a Cloudflare address? Note the plan's log retention. Also check the `ip` column in
   `auth.sessions` for the test session.
7. Email sender: confirm it records the recipient and delivery events only, not the visitor IP.
8. KeepWise's own edge request limit (`lib/edge-guard.ts`): recorded as above; nothing to switch.

### Who receives personal data, and on what basis (Apple 5.1.2(i); roll-117 Q04 J01-6)

Only transfers the January app, its web view and our server really make. Most are needed for the service the person
asked for; optional reminders rely on consent (row below). Each is described in the privacy notice ("Who else
handles it for us", "Emails we send", "What we get from Apple"). No blanket consent screen is added. Engineering
checks this table against the section 6 proxy log **and the server's own records** (the email sender's message log,
Apple's notifications, the database), and Ben confirms it with the privacy notice before he attests; a row either
contradicts is fixed before submission (roll-129 Q04 J01-6).

| Recipient | Data | Purpose | Basis (UK GDPR) | When | Permission needed? |
|---|---|---|---|---|---|
| Cloudflare (hosting and edge) | IP address, request details, security events | Serve keepwise.uk inside the app; block abuse | Contract (service); legitimate interests (security) | Every online request | No: needed to load any page. Refusal = use the bundled offline screens only |
| Supabase (accounts database) | Email, account ID, sign-in session, and what a signed-in person chooses to save to their account (list it from the section 4 inventory) | Sign-in and the member account | Contract | At sign-in and when a signed-in person saves | No: only after the person chooses to sign in |
| Email sender (sign-in codes and service notices) | Email address, the email, delivery events | Sign-in codes the person asks for; service notices about their account and membership (confirmations, cancellation and refund notices, renewal reminders the law requires) | Contract; legal obligation (required notices) | When the person asks for a code, or when the account event happens | No: part of the account the person opened |
| Email sender (optional reminders) | Email address, the choice and when it was made, delivery events | Check-in reminders the person chooses, where available | **Consent** | Only after the person opts in; we record the choice and when | **Yes**: asked when the person turns reminders on. Refusing changes nothing else; stopping (unsubscribe link or account setting) ends them at once |
| Stripe (web payments) | For memberships bought on keepwise.uk: payment reference, plan and status read by our server | Show the member's status and receipts | Contract; legal obligation (records) | Server side, when a web member opens Account | No: the app sends nothing to Stripe and offers no web purchase |
| Apple (App Store purchases, iPhone and iPad) | Outgoing: a random account number (`appAccountToken`) we give Apple with each purchase, so Apple's messages say whose payment it is. Coming back: signed transaction, product, original transaction ID | Buy, restore and check an Apple membership | Contract | When the person buys or restores | No: Apple's own purchase sheet asks the person |
| Google | Nothing from KeepWise (no Play Billing, no Google SDKs, no analytics) | | | | |

On-device only, never sent: the household lock, reminders, widgets data, the code word card and the offline plan copy.

### January launch answers (household sharing off, checker off): what Ben enters

These are the answers for the January release (roll-112 Q04 J01-1, J01-7; Q05 J01-2). Household sharing is off at
launch (Ben, 29 Dec; `lib/sync/held.ts`), so nothing only sharing collects is declared: no Contacts, no household
relationships, no partly hidden email other adults see, no sharing browser IDs, public keys, invitations, approvals,
encrypted shared plans, recovery copies or key fingerprints. The checker is off, so nothing it would collect is
declared. What the site collects at launch was checked against the launch routes (`lib/launch.ts`): `/api/events`
(measurement), `/api/sync` (sharing), `/api/concierge`, `/api/schools` and the quiz are not launch routes, so no
analytics events, no enquiry forms and no shared plans are collected. "Not attested" until Ben's provider checks.

Apple App Privacy, "Data linked to you", none used for tracking:

| Data type | Collected | Purpose | What it is at launch |
| --- | --- | --- | --- |
| Contact info: Email address | Yes | App functionality | The adult's own sign-in email; account and legally required notices |
| Identifiers: User ID | Yes | App functionality | Account ID and sign-in session; the Apple `appAccountToken` |
| Identifiers: Device ID | Yes | App functionality | The visitor IP, used to tell requests apart (`lib/edge-guard.ts`); not the advertising ID |
| Location: Coarse location | Only if provider checks 4, 4a or 5 show a country is kept | App functionality | Country worked out from the IP by Cloudflare's security records |
| Purchases: Purchase history | Yes | App functionality | Apple in-app subscriptions (StoreKit transactions sent to KeepWise) and web memberships shown in the account |
| Usage data: Product interaction | Yes | App functionality | Sign-in times, account changes, email choices and when they were made |
| Usage data: Other usage data | Yes | App functionality | Request counts for the edge request limit |
| Other data: Other data types | Yes | App functionality | Notice delivery records, deletion receipts and the coded Apple reference kept after deletion |
| Everything else (contacts, user content, health, financial info other than purchases, browsing or search history, sensitive info, diagnostics, advertising data) | No | | Diagnostics: No only once the archive and network check confirm no crash or analytics SDK |
| Tracking | No | | No ads, no data brokers, no tracking SDK; Capacitor has its own manifest and collects nothing |

Google Play Data safety (every answer, roll-112 Q04 J01-7):

| Question | Answer |
| --- | --- |
| Does the app collect or share user data? | Yes |
| Personal info: Email address | Collected; not shared; **not ephemeral** (the account address is stored); optional (the free parts work signed out); App functionality, Account management, Developer communications, Fraud prevention, security and compliance |
| Personal info: User IDs | Collected; **not ephemeral** (account identifiers are kept); optional; App functionality, Account management, Fraud prevention, security and compliance |
| Personal info: Other info | Collected; optional; the "I am an adult" tick, notice delivery records and deletion receipts; not ephemeral (delivery records are kept); Account management, **Developer communications** (delivery records are used to send and retry notices), Fraud prevention, security and compliance |
| Device or other IDs | Collected; **required** (the edge request limit applies to everyone); not ephemeral; Fraud prevention, security and compliance |
| Location: Approximate location | **Declare it if any processor handling the app's requests works out a location, including a country from the IP** (Cloudflare does, for its security features: provider checks 4, 4a and 5 confirm). Required (nobody can avoid it). Ephemeral only if every use meets Google's definition (real time, in memory only, never kept); Cloudflare's security records show a country, so answer **not ephemeral** unless check 4a proves otherwise. Purpose: Fraud prevention, security and compliance, plus any other use the checks show. Shared: answer by Google's own sharing definition once the checks confirm Cloudflare acts only on KeepWise's instructions (roll-117 Q04 J01-1). Apple's threshold is separate (the Apple table above) |
| Financial info: Purchase history | **Only if** the Android network check (section 6, step 6a) shows purchase information leaving the phone: the Android app sells nothing, and receiving a web purchase record the server already holds is not collection by the app. If it does leave: required for members' account pages, not ephemeral, Account management and App functionality. Record the result here before Ben attests: [result] |
| App activity: App interactions | Collected; **not ephemeral** (sign-in times and email choices are kept). Required or optional depends on ordinary page visits: if provider checks show that page requests by anyone (signed out too) are kept in a form that identifies a person or device, answer **required** and add Fraud prevention, security and compliance; if only aggregate anonymous counts remain, answer optional and write here why page visits fall outside. Purposes: App functionality, Account management. Analytics only if the data is used for analytics (it isn't at launch: `/api/events` is not a launch route) (roll-117 Q04 J01-2) |
| Contacts, Other user-generated content, Messages, Photos, Files, Audio, Health, Web browsing, Precise location, App info and performance | Not collected |
| Is data shared? | No, for **every type above**, once Ben confirms each supplier (Cloudflare, Supabase, the email sender, Stripe) acts only on KeepWise's instructions, which is Google's service-provider exception; otherwise mark that type shared. Apple plays no part on Android |
| Is data encrypted in transit? | Yes, once every connection (app, web view, sign-in, Stripe, each supplier) is checked as TLS; cleartext traffic is off in the app |
| Can people request deletion? | Yes: in the app (Delete my account on the home and in Your account) and at https://keepwise.uk/account/delete, which works without the app |
| Can people ask for some data to be deleted without deleting the account? (if Play Console asks) | Yes: email preferences and notices can be changed in Your account, and anything else by writing to hello@keepwise.uk (privacy notice, your rights). Enter https://keepwise.uk/privacy as the route |
| Independent security review | No (no qualifying assessment has been done; Astra's review doesn't count) |
| Account creation | Yes: email and a one-time code, on the website inside the app |

Deletion (both stores): a free account is deleted straight away; a membership bought on keepwise.uk can be deleted
straight away or at the end of the paid period; an Apple membership is deleted straight away (roll-129 Q05 J01-2).
The route must say that an Apple subscription goes on being billed until it is cancelled in Apple's settings, with a link, and say
what is kept: payment records for six years from the end of the financial year (`PAYMENT_RETENTION`), and for
Apple subscriptions the rule in `APPLE_RETENTION` (our Apple payment records deleted with the account; a coded
Apple reference and a date removed at the first clean-up after 24 months from deletion or from Apple's last
message, whichever is later). The bundled deletion page carries both. The page must show "KeepWise" in its text.

### Later: only when household sharing opens (not for January)

Before a release switches sharing on, these answers change and Ben attests again: Contacts (household
relationships) on both stores; the partly hidden email other adults see; sharing browser IDs and public keys
(Device ID); the encrypted shared plan and recovery copy (Other user content); key fingerprints and recovery check
values (Other data types); sharing actions and counts (usage). The screens before Start sharing, Ask to join and
Approve must say what other adults see (`WhatIsShared`), and SUBMISSION.md blocker 9 must pass. The share
extension's manifest is checked only for a checker release.

## 5. Release and signing (in order)

Corrected 28 Dec (Q06 J01-18): the Paid Applications Agreement and the subscription products come **before** any
sandbox purchase test; App IDs are registered **before** the app record; and the first subscriptions, their group
and the first app version go to Apple in the **same** submission. "Ben" means Ben as Account Holder or owner; Apple
reserves agreements, membership renewal and API key requests to the Account Holder.

| # | Step | Who |
| --- | --- | --- |
| 1 | Confirm the January feature list (section 1), the checker off (the only January state), what each membership includes, prices, supported devices (iPhone and iPad) and storefronts. Retire any paper that disagrees. | Ben approves |
| 2 | Finish Apple and Google organisation verification. Renew the Apple Developer Program membership if due. Accept current agreements. Confirm the Play account type (section 2, Play testing row). | Ben (Account Holder) |
| 3 | Activate the Paid Applications Agreement; bank and tax forms; apply for the Small Business Program and note the date it takes effect. | Ben, with any finance helper he names |
| 4 | Register the App IDs first: `uk.keepwise.app`, `uk.keepwise.app.Widgets` (not `uk.keepwise.app.CheckThis`: the checker is off in January); App Group `group.uk.keepwise.app` on each; the capabilities the build uses. Then create the app record: name KeepWise (once step 1 confirms it is free to use), bundle `uk.keepwise.app`, SKU `keepwise-ios-1`, English (UK), developer name checked. Create the Play app (KeepWise, English (UK), App, Free). | Ben or an Admin he names |
| 5 | Create the subscription group and every launch subscription: product IDs (they replace the placeholders in `lib/apple-iap/config.ts`), levels, periods, prices, availability, localisations, tax category, and any offers. Family Sharing off; billing grace period on (docs/launch/APPLE-SUBSCRIPTIONS.md). | Engineering sets up; Ben approves the commercial terms |
| 6 | StoreKit purchase and restore flow, signed-transaction checks, account matching, no paying twice, server notifications, hourly catch-up, refunds and expiry. | Engineering, then outside check (Tier 2 payments) |
| 7 | Founding Family route: an invitation code must not unlock paid features inside the iPhone app in a way Apple counts as an unlock outside in-app purchase. Ben decides the route. No Apple offer codes at launch (SUBMISSION.md: no offer codes, promoted purchases or win-back offers), so the route can't be an offer code. | Engineering and Ben |
| 8 | Provider checks, privacy inventory (section 4), UK subscription-rules check (SUBMISSION.md blocker 7), deletion route, content rights. Publish the finished privacy notice, terms (with the subscription terms) and deletion page; open every support and legal URL signed out. | Team prepares; legal view; Ben attests |
| 9 | Export compliance assessment and any documents (SUBMISSION.md blocker 8). Privacy manifests, SDK check, permission strings, archive privacy report (section 4). | Engineering prepares; Ben declares |
| 10 | Build and validate the signed release with the current Apple Xcode and SDK minimum and Google's current target API level for new apps (check both pages on the day). | Engineering |
| 11 | Signing secrets: Ben runs `mobile/scripts/setup-store-release.sh` (RELEASE.md). App Store Connect API key: use the narrowest role that works. RELEASE.md says cloud-managed distribution signing may refuse App Manager; try App Manager first, and use Admin only if signing fails with it, recording why, and revoke the App Manager key that wasn't used. The Play service account gets release rights for this app only. Ben approves the upload certificate fingerprint. | Ben |
| 12 | Upload to TestFlight and Play internal testing (CI, Ben approves `store-release`). Sandbox testers set up. Reviewer access set up and checked (section 3). | Release team, Ben approves |
| 13 | Real-device test of the signed build on iPhone, iPad and Android: section 6, every step, with offline use, failed and cancelled authentication, accessibility, account switching, local-data deletion. | Testers other than the builder, and Ben |
| 14 | Purchase tests: buy, renew, restore, cancel, expiry, refund, interrupted payment, Ask to Buy, no double subscription, web member signing in, immediate deletion with an active Apple subscription (section 6, steps 12 and 13). | Engineering and testers |
| 15 | Check the whole emergency directory against official sources and that the web and offline copies match; check every listing line against what was seen on the device. | Independent reviewer; Ben for any emergency wording |
| 16 | Final screenshots (LISTING.md), app icon, Play feature graphic, a purchase-screen review screenshot for each subscription; Ben approves every claim (LISTING.md version 3). | Team; Ben approves |
| 17 | App Privacy, Data safety, age-rating questionnaires, Play target audience (**Ben's decision from the assessment in section 2**, not set in advance), ads (none), content rights, copyright, availability, subscriptions, and Google's health and financial-features declarations. | Ben, or staff he authorises; Ben attests |
| 18 | In App Store Connect: pick the exact tested build; reviewer sign-in, notes and contact; **manual release**; add the version, the subscription group and every first subscription to the same submission. Play: pick the tested bundle, App access, and the release plan from section 7. | Release team |
| 19 | Independent re-check of the draft submissions, legal pages, reviewer access, subscription availability and release controls. Any blocker stops it. | Independent reviewer |
| 20 | Submit for Review. | Ben only (KeepWise's own rule; Apple would let an Admin or App Manager submit) |

## 6. Real-device test script (both platforms; record build, device, OS, date, result)

Run on the **same signed release build** that is submitted (Q06 J01-5). Record each step against the listing line
it proves (LISTING.md version 3); a line whose step fails or isn't run comes out of the listing.

1. Install from TestFlight or Play internal testing. Cold start: glass home appears. Android: no purchase offers or
   links to buy anywhere. iPhone and iPad: the only way to buy is the A7 purchase screen.
1a. Fresh-install guest test, before any sign-in, on iPhone, iPad and Android (roll-117 Q05 J01-9): read Who to
   contact offline; open and use the code word card without an account; set a reminder and cancel it; open a free
   guide; check the full guide library, member course lessons and the household plan each ask for the membership
   the listing names. Open the family check-in (`check-in.html`) and record whether it works without an account;
   the description treats it as free only if it does.
2. Airplane mode: home opens; Who to contact opens and reads fully without signing in; website tabs show the
   offline note. (Proves reading offline only; calls need service.)
3. Back online: Who to contact numbers tap to the dialer (cancel the call). Help tab opens it from any screen.
   iPad: record what tapping a number does on an iPad that can't place calls itself.
4. Reminders: allow notifications, choose Every month, set the phone clock forward, the reminder fires and
   opens the check-in. Repeat with **Every three months**. Switch to Off: nothing more fires.
5. Learn tab: Courses, Guides and Research switch. Courses shows Member courses, and the family course sessions
   only if the course is released; open a guide; open a session if shown; open a research card; back works.
5a. Course resume and offline reading (as the reviewer note says, roll-117 Q05 J01-5): reopening an unfinished
   session with no finished session starts it from the beginning. Then mark one session finished, open the next,
   go a few steps in, leave, close the app and reopen: Home shows Continue where you left off and it opens at the
   step reached. Count
   the sessions the build offers (the listing names no number until this is recorded). If offline lessons are to be
   claimed: open a lesson online, go offline, reopen it.
6. Sign in with a reviewer account (accounts 1 to 4, never kept signed in): Plan tab opens the dashboard; Account shows no purchase offers, upgrade or
   buy buttons (iPhone and iPad: none except the A7 purchase screen), and (once hidden in app mode) no past-payment
   amounts; the renewal terms line and receipts still read; pricing, gift and checkout addresses are refused (both
   platforms). Separately, with an **ordinary test account** (not a reviewer account): sign in with "Keep me
   signed in", close the app and reopen it the next day: still signed in. A reviewer account reopened after an hour
   asks to sign in again, as the note says.
6a. Android network check for purchase data (roll-117 Q04 J01-4): with a proxy log on the test phone, open the
   receipts, the account export, cancellation and account deletion, and any other page that carries a transaction.
   Look at the whole of every request that leaves the phone: address, query string, headers, cookies and body
   (roll-129 Q04 J01-4). Record whether any of them carries a purchase reference, amount, plan or transaction
   status, and whether a person can use the app without that request (required or optional). Write the result in
   the January Google table's Purchase history row.
6b. Not at launch: household sharing is off for launch (Ben, 29 Dec). Run this step only in a later release that
   switches sharing on. Household sharing with two test adults on two phones: start sharing, invite, ask to join, approve, see the
   other adult's details as the sharing screens say, remove, leave. Check the lines shown before each button match
   section 4's sharing gate.
7. Face ID, Touch ID or fingerprint: the plan and code word ask to unlock; cancel keeps them locked; failed
   biometrics falls back to the passcode or screen lock; Who to contact still opens; background the app for 5
   minutes, it locks again. Cold start with the lock off: signed in, turn the household lock off, force-quit the app
   (and on iPhone also restart the phone and unlock it), open it again: the lock is still off and the plan opens
   without asking (an empty first cookie read must not count as a sign-out).
8. Offline plan (A4), both sides of each limit (roll-117 Q05 J01-5). Reviewer account 3 with the lock on: open
   the plan, go offline within the hour, reopen: the saved plan opens behind the lock with the "Saved on this
   phone" note; after the hour, reopen offline: it asks for a connection. Ordinary test account with "Keep me
   signed in": open the plan, go offline, set the clock to day 6: the saved copy opens; set it past day 7: the copy
   is gone and the app asks for a connection.
9. Widgets, on iPhone and iPad (N5) and Android (A5): add all three; Who to contact opens the app at Who to contact; the
   code word widget opens the locked code word card; there is no Lock Screen or StandBy widget (left out on
   purpose: a shared phone's Lock Screen shows to anyone); check-in shows the right days.
10. Delete my account: offline note when offline. Online, with no membership: deletion completes and signs out.
    With an **active membership bought on keepwise.uk**: the page offers deletion **now** and at the end of the paid
    period; both complete. With an **active Apple sandbox membership**: the page offers deletion **now** only,
    explains that Apple billing continues until cancelled in Apple's settings and links to managing it, and deletion
    completes. Afterwards the Apple subscription is still visible in Apple's settings until cancelled (roll-129 Q05
    J01-2).
11. Light and dark mode, largest text size, VoiceOver or TalkBack on home and Who to contact: everything reads
    and nothing overlaps.
12. iPhone and iPad only (A7, sandbox Apple account): the purchase screen shows each product's name, period, full
    renewal price from Apple, what it includes, the renewal terms, Restore, and working Terms and privacy links;
    buy each subscription; access opens; Restore purchases on a second device opens it there; cancel in Apple's
    subscription settings, and access stays to the end of the period; let a sandbox subscription expire, and access
    ends; a member who paid on the web sees no purchase screen; a refund (sandbox) ends access.
   a. A StoreKit error after the parent confirms in Apple's sheet: the purchase screen currently shows the "try
      again" line (`copy.failed`), because StoreKit throws and the app reads that as nothing bought. Check on a
      device in the sandbox whether money can already have been taken at that point (for example a network drop just
      after confirming): note what the screen shows, whether Subscribe comes back, and whether the purchase later
      arrives through Restore or on reopening. If it can arrive later, "try again" is wrong there and invites a
      second purchase: raise it with the Apple client piece before submission.
13. UK subscription rules (once Ben and the legal check have set what applies; SUBMISSION.md blocker 7): for each
    channel (Apple, Stripe), check the pre-contract information, reminders, cancellation route, end-of-contract
    notice and cooling-off handling the legal view requires, and that the annual price is shown more prominently
    than any monthly equivalent.
14. iPhone only: saved choices survive Safari's 7-day storage rule. In Safari, WebKit deletes a site's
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
15. Saving and printing (A8): on a free tool (calendar date, set-up receipt), the household download and the recovery
   code page, every Save, Download, Add to calendar and Print control either opens a sheet or is not shown at all.
   Android: the save-to-file picker opens; save, and the file is in the chosen folder with the right name and
   contents; the page then says it was saved or prepared. iPhone: the share sheet opens; save to Files, and the
   file is there; the page then says it was shared or saved. Print opens the system print sheet on both. Cancel
   each sheet: no "saved", "prepared" or "ready" line appears. On an older build without A8, these controls are
   hidden, never dead. After saving the recovery code or privacy export, check no copy is left in the app's
   storage (iPhone: Settings, General, iPhone Storage, KeepWise, Documents and Data stays the same).

## 7. Release timing: one January opening, once Apple approves

Everything opens together in January once Apple has approved the app and its subscriptions (Ben, 28 Dec). The
dates below replace the older plan (Android and web late January, iPhone early February), which is withdrawn.

- **Apple:** choose **manual release**. After approval the version waits in "Pending Developer Release" until Ben
  releases it. Apple says it can then take up to 24 hours to appear in every storefront.
- **Google Play:** managed publishing can't be used for an app's first publication, so an approved first
  production release can go live as soon as Google approves it. So (roll-92 Q03 J01-7):
  keep Android in closed or internal testing until the public opening (roll-106 Q09 J01-2). Send the production
  release for review only after the App Store listing is visible and Ben has opened the public website, unless
  Google then offers a publishing control that has been checked to hold an approved first release back (roll-113
  Q04 J01-1). Android may therefore appear some days after the opening, while
  Google reviews it; it never appears before.
- **Website:** the holding page (section 2b) stays until Ben opens it, after the App Store shows the app.
- So no exact simultaneous minute can be promised. The services stay fully working for reviewers throughout.

Dates are Ben's to set, and depend on Apple and Google verification, the Paid Applications Agreement and the open
blockers in SUBMISSION.md. Nothing is submitted until section 5 step 19 passes.
