# January submission checklist (one release, both stores)

Revised 28 Dec 2026 after the outside review Q06 (Astra). This replaces the old "version 1 submission pack
(checker OFF)" and its minimal text (CLM-167 to CLM-169). There is one January release with the full feature set:
the website, Android, and iPhone and iPad with the Apple in-app subscription, opening together once Apple approves
(STORE-PACK-V1.md sections 1 and 7).

- Store text: [LISTING.md](LISTING.md) **version 3** only (pending Ben + Astra, CLM-9300 to CLM-9318). No "What's
  New" for 1.0. Keywords as listed there (no two-letter keywords).
- Privacy answers, reviewer notes, release order and device test: [STORE-PACK-V1.md](STORE-PACK-V1.md).
- Screenshots: the single specification in [LISTING.md](LISTING.md#screenshots-the-one-specification-submissionmd-follows-it).
  The nine files in `mobile/store/screenshots/` and any copies are stale and must not be used.
- Age rating: no predicted rating. Answer the questionnaires from the full build (STORE-PACK-V1.md section 2).

- App Store Connect subscriptions: create only the Family yearly and monthly products (no Family Plus). Never switch
  on promoted in-app purchases, offer codes or win-back offers: each lets someone subscribe without seeing the UK
  information on our purchase screen (CLM-393-021, CLM-393-022). Send Apple a build that includes membership commits
  22d61c4b2 (the yearly plan's monthly figure; earlier builds can't sell the yearly plan) and bfc82f2ca (each plan's
  button waits for its own "what it includes" line).

Each item below names who does it. Nothing here is claimed as done until its evidence is recorded.

## Blockers before anyone presses Submit

1. The privacy notice must be out of draft (record complete, ICO number, support address) before submit.
   Check the [evidence checklist](STORE-HANDOFF.md#privacy-evidence-checklist) and seller details.
   Reconcile Apple App Privacy labels and Google Play Data safety against the published privacy notice, using
   the full-launch inventory in STORE-PACK-V1.md section 4 (it covers the web view, household sharing, Apple and
   Stripe purchases, the IP request limit and household relationships).
   Set `NEXT_PUBLIC_SUPPORT_EMAIL=hello@keepwise.uk` at build. Verify that support, privacy and deletion
   requests reach that inbox. Check the deployed privacy notice and terms for draft banners.
   **Who:** the privacy-notice owner makes the changes in the Q06 privacy-notice change list
   (store-apps/q06-privacy-notice-changes.md in the project files); Ben does the provider checks and attests.
2. **Account deletion (Apple 5.1.1(v), Google).** The route must offer deletion **now** and, as an option, at the
   end of the paid period; a running membership never blocks it. It says that an Apple subscription goes on being
   billed until cancelled in Apple's settings, links to managing it, and says what is kept (six-year payment
   records; a coded Apple reference for 24 months). It settles what happens to the departing adult's details and
   entries in a shared plan that other adults keep. The web route at https://keepwise.uk/account/delete stays for
   Google. **Who:** website team (Q04) builds it; RELEASE.md (commit c7ef4389) makes the immediate option a device
   test; testers run STORE-PACK-V1.md section 6 step 10; Ben signs off.
3. Web `/emergency` matches the offline copy (PR 71), and the whole emergency directory is checked against
   official sources. **Who:** an independent reviewer; any wording change goes to Ben.
4. **Real-device evidence** on the signed release build, iPhone, iPad and Android: every step of STORE-PACK-V1.md
   section 6, recorded with build, device, OS, date and result, and each listing line ticked against its step.
   **Who:** testers other than the builder, and Ben. A line without a passed step comes out of the listing.
5. **Reviewer access** (STORE-PACK-V1.md section 3): the reviewer sign-in stays valid through the whole Apple
   review and any resubmission, and at all times on Play while the app is published; review accounts for the
   states Apple asks for (a lapsed subscription; active and shared membership) or a note saying which can't be
   shown; `KEEPWISE_REVIEW_PURCHASE=1` only with Ben's yes and only during the Apple review. **Who:** engineering
   (more than one reviewer address; whether the 45-day limit is lifted) and Ben (settings, decisions).
6. **Claims.** Ben and Astra approve LISTING.md version 3 (CLM-9300 to CLM-9316), the screenshot captions and the
   reviewer notes (CLM-9317, CLM-9318). Ben decides each line in "Emergency wording held for Ben" in LISTING.md;
   nothing in these papers changes emergency wording. **Who:** Ben, Astra.
7. **UK subscription rules for contracts from 1 January 2027.** For each way to pay, write down who the trader is
   and how each duty is met: pre-contract information, reminders, easy cancellation, end-of-contract notices,
   cooling-off and refunds, and the annual price shown more prominently than any monthly equivalent. Apple is the
   seller of the in-app subscription (docs/launch/APPLE-SUBSCRIPTIONS.md on the Apple subscriptions branch (commit 0ccfd42ee)), but Apple taking the
   payment does not by itself show every duty is met. Ben decided on 22 Dec to send no renewal reminders to people
   who pay Apple; whether any duty stays with KeepWise needs the legal answer. The UK pre-purchase information on the purchase screen
   is drafted (CLM-393-021, CLM-393-022, CLM-400-243 to 249). None of it shows, and there is no buy button, until all of it
   is approved. Stripe (web) purchases are KeepWise's own contracts. Then test both channels
   (STORE-PACK-V1.md section 6 step 13). **Who:** Ben with a legal view; engineering for the tests. Not done.
8. **Export compliance.** `mobile/ios/App/App/Info.plist` sets `ITSAppUsesNonExemptEncryption` to false
   (pinned by `mobile/tests/export-compliance.test.mjs`). Engineering's evidence (Q06 J01-20, 28 Dec), for the app,
   its two extensions and the website it shows:
   - **Network:** HTTPS only, through the operating system (WKWebView, URLSession, StoreKit). No VPN, no custom
     TLS, no own transport encryption.
   - **Native iOS:** Apple's CryptoKit `SHA256` in `HouseholdLock.swift` (salted hash of the sign-in mark; a hash,
     not encryption) and `SecRandomCopyBytes` from Security in `HouseholdLock.swift` and `FileSave.swift` (random
     salt and file names). Face ID and the passcode go through LocalAuthentication; the app holds no keys of its
     own. The CheckThis and Widgets extensions import no crypto. The test above fails if any Swift file imports
     a module outside the listed Apple frameworks.
   - **In the web view:** the browser's built-in Web Crypto: AES-GCM to lock the household plan and recovery copy
     on the device (`lib/household/backup.ts`) and SHA-256 in `lib/sync/client.ts`. The evidence workspace uses
     `@contentauth/c2pa-web` to read and verify content credentials on pictures (signature checks for
     authenticity, not secrecy); confirm it at the assessment.
   - **No crypto library** of our own in either package.json (confirm c2pa-web's bundled signature checks at the assessment), and none in the
     Android sources beyond the system `MessageDigest` (SHA-256 and constant-time compares).
   - **Why this points to "exempt":** everything above is encryption built into Apple's operating system or the
     browser, used for HTTPS, local data protection, hashing or authentication, with nothing proprietary or
     non-standard. Apple's guidance treats that as exempt, so the value is false.
   Ben, as declarant, still answers Apple's export questionnaire himself in App Store Connect, confirms the
   assessment, and records any document (including Apple's France declaration if France is a storefront) before
   upload. Re-check before each submission if a crypto source is added (including the share extension if the
   checker ships). **Who:** engineering (evidence done), then Ben. Not done.
9. **Household sharing disclosures and children's data.** Sharing is held in code (`lib/sync/held.ts`) until the
   sharing work lands and Ben approves it. If it ships in January this is a blocker; otherwise it must pass before
   sharing opens. The screens shown before
   Start sharing, Ask to join and Approve must say what other adults see, that adults approved later by someone else
   also see it and can invite others, and that changes are sent automatically. The children's section of the notice
   needs a child-readable line about this. Sharing stays optional and off by default for each household. The
   children's privacy impact assessment (docs/launch/KW152-childrens-privacy-assessment-DRAFT.md) is completed for
   this arrangement. **Who:** sharing team and the privacy-notice owner draft; Ben approves; Astra reviews. Not done.
10. **Content rights.** Inventory every guide, illustration, screenshot, third-party name or logo, branded resource,
    embedded service and external page in the app; record permission or the lawful basis for each use (Apple
    5.2.1 and 5.2.2), and answer the App Store Connect content-rights question to match. Keep the inventory in the
    project files (store-apps/). **Who:** team prepares; Ben declares. Not done.
11. **Name, developer name, terms.** Ben confirms "KeepWise" is free to use in both stores (an unrelated
    "Keepwise" reminder app is on Google Play), the developer name, and the License Agreement choice; /terms holds
    the subscription terms before purchase testing. **Who:** Ben, with the legal view for the terms.
12. **Questionnaires.** Age ratings (both stores), Play target audience (18 and over), the user-generated-content
    assessment (private household sharing: written down, including how a person reports, removes or leaves a
    household; and, before sharing is ever switched on, Google's user-generated-content rules: an in-app way to report
    objectionable content and users, to block a person so they can't invite or reach you again, terms that forbid such
    content, and who answers reports and how fast. Sharing stays off until these pass and section 6 tests them;
    roll-92 Q03 J01-5), ads (none), Google's health and financial-features declarations. **Who:** Ben, or staff he
    authorises; Ben attests.
13. **SDKs and manifests.** Archive privacy report, app and widget extension manifests (and the share extension's if
    the checker ships), Capacitor's manifest and signature, required-reason APIs, and a record of every network
    connection (STORE-PACK-V1.md section 4). **Who:** engineering on the Mac; Ben attests the labels after.
    - **Signed archive check.** After Ben signs, check the signed app and every extension in it:
      `codesign -d --entitlements - App.app` and the same for `App.app/PlugIns/*.appex`. Pass: `get-task-allow` is
      false or absent; the only app group is `group.uk.keepwise.app`; `aps-environment` is absent (the app has no
      push, only local reminders; it appears only if push is ever added). Record the output with the build number.
      **Who:** engineering on the Mac, on Ben's signed build.
14. **Checker decision.** Off (no extension in the archive) or on (holds closed, disclosed and tested); never
    embedded and hidden (STORE-PACK-V1.md section 1). **Who:** Ben.
15. Play: App content declarations in the Console; internal testing; follow what the console asks for testing
    (the 12-tester rule applies to new personal accounts). Apple: App Privacy and age answers. **Who:** Ben.

## Reviewer sign-in (store review accounts, Q06 J01-16)

Reviewers cannot read an inbox, and Apple and Google want demo accounts that work at all times, including (for Apple)
one whose subscription has ended. So up to four synthetic adult accounts sign in with fixed codes
(`lib/auth/reviewer.ts`), each holding one fixed state:

| Account | State | Who uses it | Settings (Worker secrets) |
| --- | --- | --- | --- |
| never had | No membership, ever | Apple (can try a purchase in Apple's test shop) | `REVIEWER_NONE_EMAIL`, `REVIEWER_NONE_CODE` |
| expired | An Apple membership that has ended | Apple (can try a purchase in Apple's test shop) | `REVIEWER_EXPIRED_EMAIL`, `REVIEWER_EXPIRED_CODE` |
| active | A membership that is running | Google Play, and Apple if it asks for one | `REVIEWER_ACTIVE_EMAIL`, `REVIEWER_ACTIVE_CODE` |
| deletion | Never had a membership; the account reviewers delete | Both stores, for the deletion test | `REVIEWER_DELETION_EMAIL`, `REVIEWER_DELETION_CODE` |

A fifth account, a second adult in a shared household, is left out while household sharing is held.

- **Addresses and codes:** each address is `review-` and eight or more random letters and digits, on keepwise.uk, different for
  each account. Anything else is refused. Don't make them guessable: anyone who knows one can keep it locked with wrong codes.
  Two accounts can't share a code either. Each code is its own ten random digits. They live only in Worker secrets (`wrangler secret put`),
  never in the repo, a file or chat. Setting them is Ben's job.
- **The switch:** `REVIEWER_SIGN_IN=1` turns review sign-in on. It is off unless set, and turning it on needs Ben's
  yes. There is no end date: leave it on while an app is in review or published, so the accounts work at all times.
  When it is off, the fixed codes do nothing and the addresses get ordinary emailed codes.
- **No real payments, ever:** every address of the form `review-…@keepwise.uk` is barred from real payments (Stripe checkout
  and gifts, and real Apple purchases), with the switch on or off and whether or not a setting names it. The older single
  `REVIEWER_EMAIL` is barred while it is set; `REVIEWER_CODE` and `REVIEWER_UNTIL` are no longer read.
- **Guesses:** five wrong codes lock that account (and only that one) for six hours
  (`supabase/migrations/kws_reviewer_lock_per_account.sql`). Locked, wrong and unknown look the same from outside.
- **Setting the states:** run `node scripts/reviewer-accounts.mjs` in Ben's terminal with `SUPABASE_URL`,
  `SUPABASE_SERVICE_ROLE_KEY` and the four `REVIEWER_*_EMAIL` settings in that shell. Without `--write` it only says
  what it would do. With `--write` it makes each account, and for "expired" and "active" writes a made-up Apple
  record marked Sandbox, for that account alone, numbered `kwreview-…` (never a real purchase; the daily Apple check
  skips it). It refuses any other address, and leaves an account that already holds a different state as it is. Run it again before each review, and after a reviewer deletes an account
  (the deletion test): it brings the account back in its state. If it reports that "never had" has a membership record,
  delete that account in the app and run it again. Before giving a slot a new address, delete its old account in the app:
  the script only touches the addresses set now, so an old "active" account would stay a member. No website code grants a membership because of who is asking.
- **Test purchases:** with `KEEPWISE_REVIEW_PURCHASE=1` (docs/launch/APPLE-SUBSCRIPTIONS.md) only the "never had" and
  "expired" accounts can open the purchase screen and start a purchase in Apple's test shop. "active" never can.
- No email is sent to these addresses while the switch is on.

The fourth account, "deletion", never has a membership. It is the one
reviewers delete to try account deletion (roll-92 Q03 J01-2), so "never had", "expired" and "active" keep their states for
every review. Signing in again recreates it as it should be, with nothing to restore. It can't start a test purchase.

Put each address and code in App Review Information (Apple: "never had" and "expired", plus "active" if asked, and
"deletion" for the deletion test) and App access (Play: "active", and "deletion" for the deletion test). Proposed reviewer lines, **pending Ben** (new wording, not yet in the register):
"Sign in with this address; type the 10-digit code shown here instead of an emailed code." and, for Apple, "Account 1
has never had a membership. Account 2's membership has ended. Purchases use Apple's test environment; nothing is
charged."

**The reviewer's path to the iPhone purchase screen** (`/app/membership`, for the App Review notes; iPhone only):
sign in with the "never had" or "expired" review account, then **Account** (the account page) and the link under the membership section.
While Apple sales are closed that link exists for those two review accounts alone and reads as the purchase screen's heading
(`app/account/page.tsx`, `reviewScreen`). Once sales are open in the app it reads **See the membership**, for anyone
signed in with no membership or an ended one (`lib/apple-iap/link.ts`); the locked library (**Library** while signed
in without a membership) shows the same link as a button. Android never links there. The wording of the note itself
still needs Ben's approval with the other reviewer notes above.

## Retake and check the screenshots

1. Use the final signed iPhone, iPad and Android release builds. Record each build and tester in the device
   handoff. Use the reviewer or a test account with made-up household details only.
2. Capture the six screens per device in the order of [the screenshot specification](LISTING.md#screenshots-the-one-specification-submissionmd-follows-it).
   Who to contact: the top of the page; do not make calls or send texts. Family code word: locked or hidden, never
   a word. A member-only course session: its caption marks it as member content.
3. iPhone and iPad image 6: the Apple purchase screen with a sandbox account, showing Apple's price, period,
   renewal terms and the Terms and privacy links. Also save one purchase-screen review screenshot per subscription
   for App Store Connect. Android image 6: allow notifications, choose Every month and verify the reminder really is
   scheduled on that device. Never edit screen text or simulate a state.
4. Inspect every crop for personal data, a code word, checker wording (unless the checker ships), Android prices or
   buying links, and anything unsuitable for a general audience. Reject any that contain them.
5. `mobile/store/shots.cjs` still frames the old three-image set and checks the old `review.json` fields. Engineering
   updates it to the six-image set and approved captions first. Until then, frame nothing for the stores. After
   framing, check every final image at full size for legibility, complete captions and uncropped instructions. The
   script checks layout and the tester's record; a person checks the pixels and the device state.

## Risk to know about

Apple guideline 4.2 (minimum functionality): the full release has native screens, the lock, widgets, offline pages,
reminders and the in-app subscription, which lowers the risk of a "web view of a website" rejection, but only if each
works on the reviewed build (blocker 4). The checker is a separate decision (blocker 14), not a fix for 4.2.

## Order of work

See STORE-PACK-V1.md section 5 (release order) and section 7 (one January opening once Apple approves). The old
dates in this file (an early-January public date) are withdrawn.
