# iPhone submission dry run (for the day Ben's Apple account is ready)

**Status: a rehearsal script, nothing done.** No console has been opened, nothing has been signed, uploaded or
submitted. Every step comes from [SUBMISSION.md](SUBMISSION.md), [STORE-PACK-V1.md](STORE-PACK-V1.md) (sections 3, 5,
6 and 7), [STORE-HANDOFF.md](STORE-HANDOFF.md) section 3 (the manual Xcode route) and the submission packs
(`app-store/*.txt`, `SUBMIT-DAY.md`, `check.py`, kept with the store files outside the repo). Where these papers
disagree, they win over this file. No new wording is added here; reviewer lines stay pending Ben.

Base: joined d70257f9f. It includes 22d61c4b2 (the yearly plan's monthly figure) and bfc82f2ca (each plan's button
waits for its own "what it includes" line), which SUBMISSION.md requires in the build sent to Apple. On the day, use
the joined commit then current, provided it still contains both.

Key:
- **[BEN]**: a click or answer only Ben may make: agreements, declarations, attestations, approvals, secrets, Submit
  and Release.
- **Evidence**: what to screenshot or save at that step. Keep evidence in the project files (store-apps/), never in
  the repo. Never capture a secret, a reviewer code or a real person's details.
- **Time**: a rough estimate for a first run, not a promise.
- **Day before**: can be done the day before submission.

## Before the day: gates that must already be green

None of these is done by this script. Each is a hold in SUBMISSION.md or STORE-PACK-V1.md section 5:

- [ ] Apple organisation verification done, membership current, agreements accepted. **[BEN]** (section 5 step 2)
- [ ] Every SUBMISSION.md blocker (1 to 15) cleared, with its evidence. Most need Ben, Astra or the legal view.
- [ ] The listing text, captions and reviewer notes approved (blocker 6). `python3 check.py` in the pack passes.
- [ ] The purchase-screen lines approved, so that screen 6 and the review screenshots can be taken. These are
      CLM-393-001 to 013, 019, 021 and 022; CLM-400-238; CLM-400-243 to 249; and CLM-1227-059. Until then, the
      screen shows no box and no buy button.
- [ ] Help switches off together and `node scripts/build-offline-emergency.mjs` run, so the app's offline
      emergency page is the rebuilt one (RELEASE.md blocker; the release jobs check it). Only then build.
- [ ] Real-device test on the signed build, every step of STORE-PACK-V1.md section 6 (blocker 4).
- [ ] Production site live on keepwise.uk, with sign-in working, for the reviewer accounts. **[BEN]**

## The steps

| # | Step (source) | Who | Evidence to save | Time | Day before |
| --- | --- | --- | --- | --- | --- |
| 1 | **Paid Applications Agreement**, bank and tax (section 5 step 3). Agreements, Tax, and Banking | **[BEN]** Account Holder | Agreements page showing Active (no bank details in shot) | 30 to 60 min, plus Apple's processing | Yes, days before |
| 2 | **App IDs** `uk.keepwise.app` and `uk.keepwise.app.Widgets`; `uk.keepwise.app.CheckThis` only if the checker ships. App Group `group.uk.keepwise.app` on each (section 5 step 4) | Ben or an Admin he names | Identifiers list | 20 min | Yes |
| 3 | **App record**: name `app-store/01-name.txt` (once Ben's name check is done), bundle `uk.keepwise.app`, SKU `keepwise-ios-1`, English (UK) (section 5 step 4; SUBMIT-DAY step 3) | **[BEN]** confirms name and developer name | App Information page | 10 min | Yes |
| 4 | **Subscriptions** (section 5 step 5; SUBMISSION.md top). Create the group (`in-app-purchases/00`), then **only** Family yearly and Family monthly: id, duration, price **[BEN approves price]**, localisation (`*-display-name.txt`, `*-description.txt`), tax category. Family Sharing off; billing grace period on. **Never** Family Plus; **never** promoted in-app purchases, offer codes or win-back offers | Engineering sets up; **[BEN]** commercial terms | Group page listing exactly two products; each product's page; the empty Promotions and Offer Codes areas | 45 min | Yes |
| 5 | Copy the final product ids back into `lib/apple-iap/config.ts` if they differ from the placeholders, then commit and pass CI (section 5 step 5; SUBMIT-DAY step 7) | Engineering | Commit id; CI run | 30 min | Yes |
| 6 | **App Store Server Notifications v2** URLs, as APPLE-SUBSCRIPTIONS.md sets them for review (SUBMIT-DAY step 7) | Engineering; **[BEN]** approves | App Information, server notification section | 10 min | Yes |
| 7 | **Prepare the build** (STORE-HANDOFF step 7): reviewed revision with green mobile CI; in `mobile/` run `npm ci`, `npm test`, `node scripts/configure.mjs --launch`, `npx cap sync`, Xcode 26 or later (`xcodebuild -version`). Check `https://keepwise.uk`, `KW_ACCOUNTS = true`, `KW_PLAN_OFFLINE = true` and checker false in `www/site.js`, KWCheckerLive false, KWAppleIAP **true** (roll-112 Q01 J01-1: the reviewer must be able to buy in the sandbox; real sales stay closed by the site's own switches), no live billing. Stop on any drift | Engineering | Terminal output of tests; `git status` clean; `site.js` contents | 30 min | Yes |
| 8 | **Archive** (STORE-HANDOFF step 8). Open `mobile/ios/App/App.xcodeproj`; Signing & Capabilities: Ben's team, automatic signing, group on each target; same version (1.0) and a new build number on every target. Scheme **App**, destination Any iOS Device, Product, Archive (the Archive action uses the Release configuration). Stop if the archive holds `CheckThis.appex` or the `keepwise` wake-up scheme while the checker is off | Engineering on Ben's Mac; **[BEN]** signs in to Xcode with his Apple account | Organizer showing the archive with version, build and date; the archive's contents list | 30 to 45 min | Yes |
| 9 | **Validate App** in Organizer; then the archive privacy report and manifests (blocker 13) | Engineering | Validation success sheet; privacy report PDF | 15 min | Yes |
| 10 | **Upload**: Distribute App, App Store Connect, Upload (STORE-HANDOFF step 10). Wait for processing | Engineering | Upload success sheet; TestFlight build row showing "Ready" | 15 min plus processing | Yes |
| 11 | **Export compliance** questions for the build (blocker 8). Info.plist already says no non-exempt encryption | **[BEN]** declarant | The answered questionnaire | 10 min | Yes |
| 12 | **TestFlight internal** group with team testers; install on iPhone and iPad; re-run section 6 on this exact build if not done (blocker 4) | Testers; Ben | Section 6 record (build, device, OS, date, result) | Half a day or more | Yes, days before |
| 13 | **Reviewer accounts** (SUBMISSION.md, Reviewer sign-in). Ben sets the address and code secrets; `REVIEWER_SIGN_IN=1` **[BEN's yes]**; Ben runs `node scripts/reviewer-accounts.mjs`, then `--write`, in his own terminal. Check each account signs in on the build. `KEEPWISE_REVIEW_PURCHASE=1` only with Ben's yes, and only during the Apple review | **[BEN]** | Script's dry-run and write output (no codes in shot); a signed-in screen for "never had" and "expired" | 30 min | Yes |
| 14 | **App Information** (SUBMIT-DAY step 4): subtitle `02`, categories Lifestyle and Education (never Kids), content rights **[BEN declares]**, age rating **[BEN answers]** from the full build (`14` is guidance only), licence agreement **[BEN chooses]**: recommended Apple's standard EULA, with its link in the description and on the purchase screen (roll-112 Q01 J01-2; LISTING.md). If Ben chooses a custom EULA instead, paste the subscription terms from /terms into App Store Connect's licence field | Team fills; Ben where marked | Each page after saving | 30 min | Yes |
| 15 | **App Privacy**: privacy policy URL `08`; the "January launch answers" in STORE-PACK-V1.md section 4 (household sharing and the checker off) | **[BEN attests]** | Privacy labels summary | 30 min | Yes |
| 16 | **Pricing and Availability**: free; **United Kingdom only** for the app and both subscriptions (the emergency numbers, terms and prices are UK only; roll-112 Q05 J01-14) | **[BEN]** | Page after saving | 5 min | Yes |
| 17 | **Version 1.0 page** (SUBMIT-DAY step 8): screenshots from the RGB folder (6.9" and 13" iPad); promotional text `03`; description `04` (or the widgets version once step 9 of section 6 passed); keywords `05`; support `06`; marketing `07` left empty; copyright `09`; no What's New | Team fills | The full version page, scrolled | 45 min | Yes |
| 17a | **Purchase-screen lines** (roll-112 Q01 J01-8): besides the base, Family, renewal and UK lines, the outcome lines CLM-393-014 to 018 and CLM-400-350 are approved, so Restore with nothing to restore, a refused start, another Apple account, a pending purchase and an uncertain payment each show a line. Test each in the sandbox on this build | Engineering; Astra | Screen recordings | 1 hour | Yes |
| 18 | **Review screenshot for each subscription** (one purchase-screen shot per product; SUBMISSION.md "Retake") | Team, after the screen-6 approvals | Both product pages showing the review screenshot | 20 min | Yes |
| 19 | **App Review Information**: sign-in required; the user name and password fields hold account 3 ("active"), and the notes list all four accounts and codes, typed by Ben from the Worker secrets (never stored); contact; notes from STORE-PACK-V1.md section 3 with every bracket filled from tested details (under 4000 bytes). Before pasting, sign in to all four on this build and check each state | **[BEN]** types the account details | The notes field and byte count (codes hidden) | 20 min | Partly: notes can be drafted |
| 20 | **Build**: pick the exact tested build (section 5 step 18) | Team; **[BEN]** confirms | Build selector | 5 min | No |
| 21 | **Version Release: Manually release this version** (section 7) | **[BEN]** | The release option shown selected | 2 min | No |
| 22 | **In-App Purchases and Subscriptions** on the version: add the group and the two Family subscriptions, nothing else (section 5 step 18) | Team | The version's in-app purchase section | 5 min | No |
| 23 | **Independent re-check** of the whole draft submission (section 5 step 19). Any blocker stops it | Independent reviewer | Their written result | 1 to 2 hours | Yes, the day before is best |
| 24 | **Add for Review, then Submit for Review** (section 5 step 20) | **[BEN]** only | Confirmation screen; status "Waiting for Review" | 5 min | No |
| 25 | **During review**: the reviewer accounts stay valid; answer any Apple message in Resolution Center. **[BEN]** approves any reply that makes a claim | Ben; team drafts | Each message and reply | Apple's timing | No |
| 26 | **After approval**: the version waits in **Pending Developer Release**. Ben releases it when the January opening is set; Apple says it can then take up to 24 hours to show in every storefront (section 7) | **[BEN]** releases | Status "Pending Developer Release", then "Ready for Distribution" | 2 min, plus up to 24 h | No |
| 27 | **After release**: `KEEPWISE_REVIEW_PURCHASE` off; Sandbox server notifications back to the test site (SUBMIT-DAY step 7); leave `REVIEWER_SIGN_IN` on while published | Engineering; **[BEN]** switches | Settings after the change | 15 min | No |

**Rough total:** about two working days of hands-on time for a first run, most of it on steps 12, 14 to 19 and 23,
plus Apple's processing and review time. Steps 1 to 18 and 23 can be done on earlier days. Submission day itself is
mostly steps 19 to 24, about an hour once everything before is green.

## Things that stop the run

- Any FAIL in `check.py`, or a claim still pending.
- The archive contains the checker extension while the checker is off, or the build lacks 22d61c4b2 or bfc82f2ca.
- A product other than Family yearly and Family monthly exists in the group, or any offer, promotion or offer code
  is switched on.
- A reviewer account fails to sign in on the build.
- The site shows the holding page or a draft banner on /trust, /privacy, /terms or /account/delete when opened
  signed out on a phone (SUBMIT-DAY section 0).
