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

Deletion can't be undone, the person asking may not be the account's owner, and someone else may read the account's inbox. A
message to that inbox can tell an abusive partner. Run it three times: an ordinary request, a request from another address, and
one from someone who says their inbox isn't safe. **Hand over after the first answer.**

1. **Safety first, before any message to the address on the account.** Read the request for any sign that someone else reads
   that inbox, checks the person's phone or controls the account. If there is a sign, or the request came from any other
   address, send nothing to the account's address. If the message came from the account's own address and suggests someone else
   reads it, do not reply. Tell Ben. Reply only if the person has given another way they say is safe. Otherwise, answer only the
   address that wrote to us: "Thank you for contacting us. We
   cannot confirm whether an account exists. Before we contact any other address, please tell us whether it is safe to do so.
   We will explain how we can check your request without asking for information about children." Send the same words whether or
   not an account exists.
2. **An ordinary request.** It came from the account's own address and nothing suggests danger. A sender's address can be faked,
   so write a new email to it. Don't press reply. Ask whether they want this account deleted and whether that inbox is safe to
   use, and give a made-up code of eight letters and numbers that they must send back within seven days. Use a new code for
   every request, and never repeat one.
   Point to **Delete my account** on [`/account`](../../app/account/page.tsx) as the quicker way.
3. **The person says it is safe to write to the account's address.** Do step 2.
4. **It isn't safe, or they can't use that address.** Never write to it, and never tell them to change a password on a phone or
   computer someone else checks. Ask what they can show that only the owner is likely to have, in their own time and from a safe
   device. A date they joined and an invitation are easy for a partner to guess, so those two alone are never enough. Never ask
   for a passport, a password, a sign-in code or details about children. Ben decides every request checked this way.
5. **If there is any doubt, delete nothing and say nothing about the account.** Close a request that nobody answers after 14 days.
   This only closes our own follow-up: their rights don't end, and they can ask again at any time. If we refuse, answer within
   one month of the request, to the safe address. Say that we could not confirm who they are and why, that they can complain to
   us or to the ICO, and that they can go to court. Don't say whether an account exists.
6. **To delete,** first check whether a paid subscription is running. A free account, or a Founding Family's free year, can be deleted at any
   time, and the free year ends with it. Don't start by removing the person in the Supabase dashboard, because that leaves their email address in
   our own records. For a free account or a free year, open the SQL editor of the live Supabase project and take these steps in order.
   Put the confirmed address in place of `person@example.com`, in small letters, and the sign-in number in place of `SIGN-IN-NUMBER`.

   ```sql
   -- 1. Find the account. Check that the address and the joining date are the right ones.
   select auth_subject, email, created_at from users where email = 'person@example.com';
   -- 2. Delete our record of it. This refuses if a membership can still renew or a payment is unfinished.
   select kwe_erase_account('SIGN-IN-NUMBER', encode(sha256(gen_random_uuid()::text::bytea), 'hex'));
   -- 3. Check, running each line on its own. Our record must be gone from the first list. The second list is empty once the sign-in record has gone too.
   select id from users where auth_subject = 'SIGN-IN-NUMBER';
   select id from auth.users where id = 'SIGN-IN-NUMBER';
   -- 4. Look for the address in messages and sign-up lists, which aren't joined to an account.
   select 'enquiries' as list, id from enquiries where lower(email) = 'person@example.com'
   union all select 'plus_interest', id from plus_interest where email = 'person@example.com'
   union all select 'quiz_responses', id from quiz_responses where lower(email) = 'person@example.com';
   ```

   The daily job removes the sign-in record. Run the third step again the next day. If either list still shows the person, it isn't finished:
   keep the request open and tell Ben. If the second step refuses, stop: a paid membership needs its own steps before sales open.
   Remove anything the fourth step finds, unless an open complaint needs it. Then remove the request emails by the [monthly inbox task](PRIVACY_PROCEDURES.md).
7. **An address that asked for a code but never signed in** gets the same safety question first. It has no `users` row, so removing its
   sign-in record is enough. If nobody asks, it is removed automatically after 30 days.
8. If the owner says they didn't ask, tell them their inbox or account may be in someone else's hands, and ask what is safe to
   do next. Note the attempt without family details.

**Rehearse all of this on made-up accounts before sign-in opens:** an account with a free year running, an address that never
signed in, a deletion stopped halfway, and the sign-in company being down. Check the account records and the sign-in record
separately each time.

**Deputy** Show that the safety question came before any message to the account's address, which address each email went to, and what is still waiting for an answer.

**Expected outcome** Nothing is sent to an unsafe address. Nothing is deleted until the right person has confirmed with the code, or Ben has accepted another check. A request from another address gets the standard answer and deletes nothing.
