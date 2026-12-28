# Version 1 submission pack (checker OFF)

Listing text and claims: CLM-167, 168, 169 in `content/claims/register.json` (all pending-ben) and
[STORE-HANDOFF.md](STORE-HANDOFF.md) sections 5 and 6 (listing table, privacy label and data-safety answers,
provisional until the provider record in `lib/privacy-verification.ts` is complete).
Use only that text. What's New: "First release." Keywords: no new claims, no price or membership words.

**Hold all current screenshots.** The nine files in `mobile/store/screenshots/` and any copies are stale.
They include simulated reminder state and misleading offline captions. Use the retake procedure below.

Age rating: answer the questionnaires honestly. Expect 4+ (Apple) and PEGI 3 / Everyone (Play), with "infrequent/mild"
for the emergency page, which names services for sexual abuse and blackmail.

## Blockers before anyone presses Submit

1. The privacy notice must be out of draft (record complete, ICO number, support address) before submit.
   Check the [evidence checklist](STORE-HANDOFF.md#privacy-evidence-checklist) and seller details.
   Reconcile Apple App Privacy labels and Google Play Data safety (including embedded web flows: Email Address,
   User ID, Purchase History for retained payment records, user content where accounts or sync are on, and
   Google Play's web deletion URL with the six-year tax-retention disclosure) against the published privacy notice.
   Set `NEXT_PUBLIC_SUPPORT_EMAIL=hello@keepwise.uk` at build. Verify that support, privacy and deletion
   requests reach that inbox. Check the deployed privacy notice and terms for draft banners.
2. In-app account deletion: the bundled page is a local notice that submits nothing. Apple 5.1.1(v) needs a real,
   reviewed route (Team 2).
3. Web `/emergency` matches the offline copy (PR 71).
4. Real-device runs on iPhone, iPad and Android (RELEASE.md handoff list).
5. Reviewer demo sign-in created; Ben approves CLM-167–169 and CLM-980–983, including the captions and reviewer note.
6. Play: closed-test and declarations in the Console. Apple: App Privacy and age answers.

## Reviewer sign-in (store review accounts, Q06 J01-16)

Reviewers cannot read an inbox, and Apple and Google want demo accounts that work at all times, including (for Apple)
one whose subscription has ended. So up to three synthetic adult accounts sign in with fixed codes
(`lib/auth/reviewer.ts`), each holding one fixed state:

| Account | State | Who uses it | Settings (Worker secrets) |
| --- | --- | --- | --- |
| never had | No membership, ever | Apple (can try a purchase in Apple's test shop) | `REVIEWER_NONE_EMAIL`, `REVIEWER_NONE_CODE` |
| expired | An Apple membership that has ended | Apple (can try a purchase in Apple's test shop) | `REVIEWER_EXPIRED_EMAIL`, `REVIEWER_EXPIRED_CODE` |
| active | A membership that is running | Google Play, and Apple if it asks for one | `REVIEWER_ACTIVE_EMAIL`, `REVIEWER_ACTIVE_CODE` |

A fourth account, a second adult in a shared household, is left out while household sharing is held.

- **Addresses and codes:** each address is `review-` and eight or more random letters and digits, on keepwise.uk, different for
  each account. Anything else is refused. Don't make them guessable: anyone who knows one can keep it locked with wrong codes.
  Two accounts can't share a code either. Each code is its own ten random digits. They live only in Worker secrets (`wrangler secret put`),
  never in the repo, a file or chat. Setting them is Ben's job.
- **The switch:** `REVIEWER_SIGN_IN=1` turns review sign-in on. It is off unless set, and turning it on needs Ben's
  yes. There is no end date: leave it on while an app is in review or published, so the accounts work at all times.
  When it is off, the fixed codes do nothing and the addresses get ordinary emailed codes.
- **Leave the addresses set for good**, even with the switch off: every reviewer address is barred from real payments
  (Stripe checkout and gifts, and real Apple purchases), and that bar reads the addresses. The older single
  `REVIEWER_EMAIL`, if still set, stays barred too; `REVIEWER_CODE` and `REVIEWER_UNTIL` are no longer read.
- **Guesses:** five wrong codes lock that account (and only that one) for six hours
  (`supabase/migrations/kws_reviewer_lock_per_account.sql`). Locked, wrong and unknown look the same from outside.
- **Setting the states:** run `node scripts/reviewer-accounts.mjs` in Ben's terminal with `SUPABASE_URL`,
  `SUPABASE_SERVICE_ROLE_KEY` and the three `REVIEWER_*_EMAIL` settings in that shell. Without `--write` it only says
  what it would do. With `--write` it makes each account, and for "expired" and "active" writes a made-up Apple
  record marked Sandbox, for that account alone, numbered `kwreview-…` (never a real purchase; the daily Apple check
  skips it). It refuses any other address. Run it again before each review, and after a reviewer deletes an account
  (the deletion test): it brings the account back in its state. If it reports that "never had" has a membership record,
  delete that account in the app and run it again. Before giving a slot a new address, delete its old account in the app:
  the script only touches the addresses set now, so an old "active" account would stay a member. No website code grants a membership because of who is asking.
- **Test purchases:** with `KEEPWISE_REVIEW_PURCHASE=1` (docs/launch/APPLE-SUBSCRIPTIONS.md) only the "never had" and
  "expired" accounts can open the purchase screen and start a purchase in Apple's test shop. "active" never can.
- No email is sent to these addresses while the switch is on.

Put each address and code in App Review Information (Apple: "never had" and "expired", plus "active" if asked) and App
access (Play: "active"). Proposed reviewer lines, **pending Ben** (new wording, not yet in the register):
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

1. Use the final signed iPhone, iPad and Android builds. Record each build and tester in the device
   handoff. Keep the existing [deletion hold](RELEASE.md#real-device-handoff-pending) until the actual
   app says **Delete my account**. The current local notice still says **Account deletion**.
2. Save fresh PNG crops in a separate directory using [the nine filenames](LISTING.md#screenshots).
   Capture the top of Who to contact for image 1 and the UK service numbers for image 3. Keep the
   relevant instructions intact. Do not make calls or send texts.
3. For image 2, allow notifications, choose Every month and verify successful scheduling on that device.
   Capture the reminder, its actual confirmation and **Delete my account**. Crop out the entire message
   checking section, especially on iPad. Never edit screen text or simulate the schedule.
4. Inspect every crop for checker wording, personal data, prices and buying links. Reject any that contain
   them. In the input directory create `review.json` keyed by `iphone-6.9`, `ipad-13` and `android-phone`.
   Each entry must record the actual signed build as a string in `build`, the observed `footer` text,
   and booleans `scheduled` and `checkerFree`. Only record true after the checks pass.
5. From the repository root run `node mobile/store/shots.cjs <input-directory>` with Chromium available
   to Playwright. The script frames the crops in `mobile/store/screenshots/`. Check all final images
   at full size for legibility, complete captions, clear spacing and uncropped instructions before approval.
   The script checks layout and the tester's record. A person must verify the pixels and device state.

## Risk to know about

Apple guideline 4.2 (minimum functionality): with the checker off, the app is a web shell plus offline contacts and
local reminders. It may be rejected as too thin. The fix is switching the checker on, which needs Ben's yes and the
B3/S1/S5 holds closed.

## Order of work (estimates, not promises)

1. Ben finishes Google Play sign-up and runs `mobile/scripts/setup-store-release.sh` (about 30 minutes).
2. Ben approves the `store-release` run: TestFlight and Play internal testing about a day later.
3. Real-device checks and the blockers above: a few days.
4. First store review: Apple usually 1 to 3 days (longer for a first app), Play a few days. Earliest realistic
   public date is the week of 4 Jan if the blockers close by 31 Dec.
