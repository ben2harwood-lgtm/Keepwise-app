# January submission checklist (one release, both stores)

Revised 28 Dec 2026 after the outside review Q06 (Astra). This replaces the old "version 1 submission pack
(checker OFF)" and its minimal text (CLM-167 to CLM-169). There is one January release with the full feature set:
the website, Android, and iPhone and iPad with the Apple in-app subscription, opening together once Apple approves
(STORE-PACK-V1.md sections 1 and 7).

- Store text: [LISTING.md](LISTING.md) **version 3** only (pending Ben + Astra, CLM-q06-001 to CLM-q06-019). No "What's
  New" for 1.0. Keywords as listed there (no two-letter keywords).
- Privacy answers, reviewer notes, release order and device test: [STORE-PACK-V1.md](STORE-PACK-V1.md).
- Screenshots: the single specification in [LISTING.md](LISTING.md#screenshots-the-one-specification-submissionmd-follows-it).
  The nine files in `mobile/store/screenshots/` and any copies are stale and must not be used.
- Age rating: no predicted rating. Answer the questionnaires from the full build (STORE-PACK-V1.md section 2).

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
6. **Claims.** Ben and Astra approve LISTING.md version 3 (CLM-q06-001 to CLM-q06-017), the screenshot captions and the
   reviewer notes (CLM-q06-018, CLM-q06-019). Ben decides each line in "Emergency wording held for Ben" in LISTING.md;
   nothing in these papers changes emergency wording. **Who:** Ben, Astra.
7. **UK subscription rules for contracts from 1 January 2027.** For each way to pay, write down who the trader is
   and how each duty is met: pre-contract information, reminders, easy cancellation, end-of-contract notices,
   cooling-off and refunds, and the annual price shown more prominently than any monthly equivalent. Apple is the
   seller of the in-app subscription (docs/launch/APPLE-SUBSCRIPTIONS.md on the Apple subscriptions branch (commit 0ccfd42ee)), but Apple taking the
   payment does not by itself show every duty is met. Ben decided on 22 Dec to send no renewal reminders to people
   who pay Apple; whether any duty stays with KeepWise needs the legal answer. The purchase screen slots for the UK
   pre-purchase information and renewal line (CLM-393-021, CLM-393-022) stay empty, and no buy button shows, until
   that wording is approved. Stripe (web) purchases are KeepWise's own contracts. Then test both channels
   (STORE-PACK-V1.md section 6 step 13). **Who:** Ben with a legal view; engineering for the tests. Not done.
8. **Export compliance.** `mobile/ios/App/App/Info.plist` sets `ITSAppUsesNonExemptEncryption` to false. That
   stands only if a written assessment confirms it for the whole app and its libraries. Inventory found so far:
   HTTPS through the operating system; in the web view, the browser's built-in Web Crypto (AES-GCM for the locked
   household plan and recovery copy, `lib/household/backup.ts`; SHA-256 in `lib/sync/client.ts`); Apple's
   CryptoKit in `HouseholdLock.swift`. No separate JavaScript or native crypto library was found in package.json or
   the Android sources. Engineering completes the inventory (including the share extension if the checker ships);
   Ben, as declarant, records the answer and any document (including Apple's France declaration if France is a
   storefront) before upload. **Who:** engineering, then Ben. Not done.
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
    household), ads (none), Google's health and financial-features declarations. **Who:** Ben, or staff he
    authorises; Ben attests.
13. **SDKs and manifests.** Archive privacy report, app and widget extension manifests (and the share extension's if
    the checker ships), Capacitor's manifest and signature, required-reason APIs, and a record of every network
    connection (STORE-PACK-V1.md section 4). **Who:** engineering on the Mac; Ben attests the labels after.
14. **Checker decision.** Off (no extension in the archive) or on (holds closed, disclosed and tested); never
    embedded and hidden (STORE-PACK-V1.md section 1). **Who:** Ben.
15. Play: App content declarations in the Console; internal testing; follow what the console asks for testing
    (the 12-tester rule applies to new personal accounts). Apple: App Privacy and age answers. **Who:** Ben.

## Reviewer sign-in (store review account)

Reviewers cannot read an inbox, so a synthetic adult account signs in with a fixed code (`lib/auth/reviewer.ts`).
Set three server settings: `REVIEWER_EMAIL` (an address on keepwise.uk, for example app-review@keepwise.uk),
`REVIEWER_CODE` (ten random digits, never written in the repo or chat) and `REVIEWER_UNTIL` (an ISO date; the code
allows at most 45 days ahead and then switches itself off).

- Apple says the demo account must not expire, and Google needs access at all times. So set `REVIEWER_UNTIL` to
  cover the whole Apple review and any resubmission, renew it before it lapses, and keep it on while the Android
  app is published (Ben, each time). Whether to lift the 45-day limit for this account is open (blocker 5).
- No email is sent for it. It starts with no membership. If a reviewer deletes it (the deletion test) it is created
  again on the next sign-in, without any subscription state it had.
- During the Apple review only, and with Ben's yes, `KEEPWISE_REVIEW_PURCHASE=1` lets this account, and nobody else,
  start a sandbox purchase while sales are closed (docs/launch/APPLE-SUBSCRIPTIONS.md, "While Apple reviews the
  app"). This route is on the Apple subscriptions branch (commit 0ccfd42ee), which joins the launch build before submission. Take it off when the review ends; keep `REVIEWER_EMAIL` set so a real payment never counts for that account.
- Put the address and code in App Review Information (Apple) and App access (Play), with the notes from
  STORE-PACK-V1.md section 3.

**The reviewer's path to the iPhone purchase screen** (`/app/membership`, for the App Review notes; iPhone only):
sign in with the review account, then **Account** (the account page) and the link under the membership section.
While Apple sales are closed that link exists for the review account alone and reads as the purchase screen's heading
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
