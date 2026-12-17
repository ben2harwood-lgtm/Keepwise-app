# Version 1 submission pack (checker OFF)

Listing text and claims: CLM-167, 168, 169 in `content/claims/register.json` (all pending-ben) and
[STORE-HANDOFF.md](STORE-HANDOFF.md) sections 5 and 6 (listing table, privacy label and data-safety answers,
provisional until the provider record in `lib/privacy-verification.ts` is complete).
Use only that text. What's New: "First release." Keywords: no new claims, no price or membership words.
Screenshots: `mobile/store/screenshots/` (iPhone 6.9", iPad 13", Android phone, Play feature graphic). They show the
emergency page and the family reminder, with no checker, price or buy content. Regenerate with `node mobile/store/shots.cjs`.

Age rating: answer the questionnaires honestly. Expect 4+ (Apple) and PEGI 3 / Everyone (Play), with "infrequent/mild"
for the emergency page, which names services for sexual abuse and blackmail.

## Blockers before anyone presses Submit

1. The privacy notice must be out of draft (record complete, ICO number, support address) before submit.
   Check the [evidence checklist](STORE-HANDOFF.md#privacy-evidence-checklist) and seller details.
   Set `NEXT_PUBLIC_SUPPORT_EMAIL=hello@keepwise.uk` at build. Verify that support, privacy and deletion
   requests reach that inbox. Check the deployed privacy notice and terms for draft banners.
2. In-app account deletion: the bundled page is a local notice that submits nothing. Apple 5.1.1(v) needs a real,
   reviewed route (Team 2).
3. Web `/emergency` matches the offline copy (PR 71).
4. Real-device runs on iPhone, iPad and Android (RELEASE.md handoff list).
5. Reviewer demo sign-in created; Ben approves CLM-167..169 and the exact listing text.
6. Play: closed-test and declarations in the Console. Apple: App Privacy and age answers.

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
