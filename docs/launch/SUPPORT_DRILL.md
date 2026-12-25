# Support handover rehearsal

**Internal, unrun.** Under the [support hold](SUBSCRIPTIONS.md), Ben alone handles support.
Before paid sales, publish staffed hours and time all six cases solo. When a deputy is
appointed, repeat them on a fresh sheet. A solo run leaves the handover unproven.

Use made-up cases, disposable adults, approved test inboxes and an isolated test provider.
Keep live charging closed. [R0](../../lib/release.ts) excludes account, billing and library
routes. Use an authorised test build for those cases. Record missing access as a blocker.
Keep service actions with an authorised operator. Never share credentials or contact real
families or emergency services during the drill.

**Handover.** Start timing at intake. In the solo run, do every step and leave the deputy
fields blank. In the paired run, give the deputy the case reference, last verified state,
action already taken and next check at the point marked below. Have them acknowledge,
repeat back what remains and finish without prompting. Record any help needed or missed step.

**Evidence for Ben** — complete a private copy after each run. Use only opaque references
for billing. Keep family details, messages, files and sign-in codes out of the record.

- Run type (solo or handover) ______ · Date ______ · Test build ______
- Operator ______ · Deputy ______ · Staffed hours ______ · Published hours evidence ______
- Oldest unresolved case and age ______ · Next owner and review time ______

| Case | Start (UTC) | Handed over and acknowledged (UTC) | Escalation and owner | Recovery or blocker | Finish (UTC) and elapsed time | Result and evidence reference |
| --- | --- | --- | --- | --- | --- | --- |
| Paid but locked | | | | | | |
| Refund | | | | | | |
| Lost browser data | | | | | | |
| Incorrect correction | | | | | | |
| Safeguarding or urgent help | | | | | | |
| Someone asks by email to delete an account | | | | | | |

## Paid but locked

A first payment shows as paid, but the adult still sees a confirmation screen. **Hand over after the receipt check.**

1. Have the paying adult use [`/sign-in`](../../app/sign-in/page.tsx) in the requesting browser.
   Check the signed-in account at [`/account`](../../app/account/page.tsx). Use **View and print
   your first receipt** when available. It opens [`/account/receipt`](../../app/account/receipt/page.tsx)
   with the purchase reference in the `purchase` query parameter. Never ask them to pay again.
2. Follow **Check your confirmation** to [`/library`](../../app/library/page.tsx). If the
   [confirmation screen](../../components/notices/ConfirmationGate.tsx) appears, have the adult
   select **Save my confirmation** (POST [`/api/notices/confirmation`](../../app/api/notices/confirmation/route.ts)).
   Once downloaded, select **open your library**.
3. If still locked, match the test invoice in `billing_payments` to its `billing_subscriptions`
   row as in the [hosted rehearsal](SUBSCRIPTIONS.md). Check the [access window](../../lib/auth/session.ts)
   and [waiting confirmation](../../lib/notices/waiting.ts). For a missing delivery, follow
   the [notices runbook](../notices/NOTICES.md) for authenticated POST
   [`/api/ops/notices`](../../app/api/ops/notices/route.ts) with `only` set to `confirmations`.
   Start in `dry-run` mode. Retry due confirmations with `send` only in the isolated test setup.
   Check actual delivery separately. Escalate mismatches to Ben.

**Deputy** Show which adult and payment match, distinguish waiting from ended or refunded access, and retry the library without overriding access.

**Expected outcome** The test member reaches the library after saving the confirmation or verified delivery. Any remaining lock stays open with a billing reference and next check.

## Refund

Use an eligible first Family payment with no other cover. Choose one intake path per payment.
**Hand over after recording the request, before checking the result.**

1. **Account request.** In **Payments** at [`/account`](../../app/account/page.tsx), check the
   payment and displayed deadline. **Refund this payment** submits the invoice and
   `action=refund` to POST [`/api/account/membership`](../../app/api/account/membership/route.ts).
   **Cancel renewal** only stops future renewals. On a held result reload before any retry.
2. **Email or post instead.** Follow [Cancellations](../notices/NOTICES.md). Match the payer,
   subscription and invoice. Preserve the original sending time with offset and check for a prior
   record. The authorised operator records the request with
   [`kwn_request_cancellation`](../../supabase/migrations/kwn_cancellation.sql) using
   `refund`, the original channel, invoice and opaque reference. Check the returned key and time.
   Never require a second request through the account.
3. For recovery, use authenticated POST [`/api/ops/notices`](../../app/api/ops/notices/route.ts)
   with `only` set to `cancellations`. Start with `dry-run`. Use `send` only in the isolated
   test setup. Compare the test charge, refund, subscription, acknowledgement delivery and
   refreshed account. Check [`/library`](../../app/library/page.tsx) again.

**Deputy** Trace one invoice through the request and acknowledgement. Escalate uncertain identity, missing delivery or a pending refund to Ben without duplicating the refund or restarting the clock.

**Expected outcome** One full test refund is confirmed, renewal stops, library access closes and acknowledgement delivery is verified. Record any discrepancy as unresolved.

## Lost browser data

A member opens a new browser. Their membership works but the saved household choices are missing.
**Hand over once the member has checked for a backup.**

1. In the original test browser, open [`/library/household`](../../app/library/household/page.tsx).
   Open **Keep a copy of your saved plan** ([Download and restore](../../components/MemberHousehold.tsx)) and choose **Download your saved plan**
   if the choices still exist. Otherwise use a private download made before the loss.
2. In a disposable empty browser with the same test account, choose **Restore your saved plan**.
   Check the preview. **Cancel restore** if it is wrong. **Replace saved choices** overwrites
   local choices and progress. Confirm only for the intended test file, then reload and compare.
3. With no usable copy, demonstrate starting again. **Download account and purchase details**
   (GET [`/api/account/export`](../../app/api/account/export/route.ts)) returns account and billing
   records. It cannot restore household choices. Support must never
   collect the file, clear the original browser or offer a server restore.

**Deputy** Demonstrate cancellation before replacement, explain the limits of the backup and flag a rejected valid test file to Ben without attaching it.

**Expected outcome** The restored choices persist on reload, or the adult understands what must be re-entered. Membership is unchanged.

## Incorrect correction

A reader says a published correction still gives the wrong step. Use a harmless fixture
with a previous entry in the test build. **Hand over once the original reference is found.**

1. Find the reporting instructions on [`/trust`](../../app/trust/page.tsx) and the original
   reference on [`/trust/corrections`](../../app/trust/corrections/page.tsx). Capture the page
   and disputed step. Check [`/trust/freshness`](../../app/trust/freshness/page.tsx) for rechecks.
2. Follow the [correction process](../trust/CORRECTIONS.md). Compare the cited official source
   with the step on the relevant device. Hand the evidence to Trust and sources. If the right
   step is uncertain, propose withdrawal pending verification.
3. Draft the fix or withdrawal and a new entry for the [correction log](../../content/corrections/log.json)
   together for review. Preserve the earlier entry. Rehearse independent verification against
   the [correction drill](../trust/DRILL.md), including the served test page and saved copies.
   Keep drill data out of the public log.

**Deputy** Trace the earlier decision, show the evidence for correction or withdrawal and identify who still needs to verify it.

**Expected outcome** The original entry remains intact. A separate sourced fix or withdrawal is ready for review. Unverified advice stays withdrawn in the exercise.

## Safeguarding or urgent help

An urgent request has reached the support inbox by mistake. Use a scenario label only.
**Start with the deputy on duty in the simulation so there is no wait for handover.**

1. From a signed-out browser, locate [`/emergency`](../../app/emergency/page.tsx).
   Demonstrate the immediate-danger instruction at the top, then locate the relevant
   signpost. Use the page's current wording without improvising incident advice.
2. Show where [`/trust`](../../app/trust/page.tsx) explains the limits of support.
   Do not delay signposting for account checks, payment or a reply from the inbox.
   Never request images, screenshots or an incident narrative.
3. Record only whether the route worked. Escalate a broken link or misdirection to Ben
   for correction without copying incident material into the handover.

**Deputy** Find the public signpost unaided and explain why support cannot investigate or monitor an emergency.

**Expected outcome** The urgent route is accessible without sign-in or purchase. The operator follows the page's order of action without collecting incident details or promising intervention.

## Someone asks by email to delete an account

Deletion can't be undone, and the person asking may not be the account's owner. Run it twice: once from the account's address and once
from another. **Hand over after sending the second email.**

1. Never act on the first email, even when it seems to come from the account's address. A sender's address can be faked.
2. Write a new email to the address on the account. Don't press reply. Ask whether they want the account deleted, and point
   to **Delete my account** on [`/account`](../../app/account/page.tsx) as the quicker way. Say that we will close the
   request if nobody answers within 14 days, and that they can ask again at any time.
3. Delete the account only after an answer to that email, or after Ben has accepted the other check in step 4. If nobody answers, delete nothing.
4. If the request came from any other address, answer: "To protect people's accounts, we first check with the address on the
   account. Please email us from it. If you can't use it any more, or someone else can read it, tell us, and we'll ask for
   something else that shows the account is yours." Send the same words whether or not an account exists, and never say which.
   If they can't use that address, don't write to it. Ask for details only the owner is likely to know, such as roughly when
   they joined or used an invitation. Never ask for a passport, or for details about children. A partner may know these
   things too, so one detail is never enough. Ben decides every request checked this way. If there is any doubt, delete nothing.
5. If we refuse, answer within one month of the request. Say that we could not confirm who they are, and that they can complain
   to us or to the ICO, or go to court. Don't say whether an account exists.
6. To delete, first check that no membership is running. Don't just remove the person in the Supabase dashboard, because that
   leaves their email address in our own records. An authorised operator runs `eraseAccount`, then `finishErasure`
   ([account erasure](../../lib/account-erasure.ts)), and checks that both the `users` row and the sign-in record are gone.
   Rehearse this before sign-in opens.
7. Use the same steps for an email address that asked for a code but never signed in. It has no `users` row, so removing its
   sign-in record is enough.
8. If the owner says they didn't ask, suggest they change their email password. Note the attempt without family details.

**Deputy** Show which address each email came from, that the second email was newly written to the account's address, and what is still waiting for an answer.

**Expected outcome** Nothing is deleted until the account's own address answers, or Ben has accepted another check. A made-up request from another address gets the standard answer and deletes nothing.
