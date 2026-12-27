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

Deleting can't be undone. The person asking may not own the account, and someone they're afraid of may read its inbox.
Rehearse this with made-up people before sign-in opens: once from the account's address, once from another, and once for someone
who says their inbox isn't safe. Include a free year, an address that never signed in and a deletion stopped halfway.
**Hand over once safe contact is agreed.**

**1. Ask about safe contact first**

1. Write down the day the request arrived.
2. Someone else may read any inbox we write to. So the first reply never mentions an account or deleting, and never quotes their message.
3. If their message suggests someone else reads that inbox, checks their phone or controls the account, don't reply to it. Tell Ben.
   Write only to another address they've told us is safe. If there isn't one, wait, and delete nothing.
4. Otherwise, send it only to the address that asked: "Thank you for your message. Is this address safe for us to write to, or can anyone
   else read it? If it isn't safe, tell us a safe way to reach you. Please don't send passwords, sign-in codes or details about children."
5. If the account is at another address, don't write there yet. When the first address is safe, ask: "We can't say whether an
   account exists. Is it safe for us to write to the email address you'd have used for one? Can anyone else read it?"
   Send the same words whether or not there is an account.
6. If they say it isn't safe, or you aren't sure, never write to the account's address. Go to "Another check" below.
7. If nobody answers, delete nothing.

**2. Check that the account holder wants this**

1. If writing is safe, write a new email to the account's address, even if the request seemed to come from it. A sender's
   address can be faked, so don't press reply.
2. Put a new code in it: six random letters and numbers, used once. Write: "Someone asked us to delete anything KeepWise holds
   for this email address, including any account. If you want that, reply with yes and this code within 14 days. Deleting can't
   be undone. If there is an account, any free year or unused gift code ends with it. If you didn't ask, tell us and we won't
   delete anything." Send the same words whether or not there is an account, and don't look first. Don't add that they can
   delete it themselves at [`/account`](../../app/account/page.tsx) unless they ask how.
3. Go on only if the reply says yes and has the code.
4. If the answer is no, stop and tell Ben. If they say they didn't ask, tell them someone else may be using their inbox or account,
   and ask what is safe to do next. Don't tell them to change a password on a device someone else checks.
5. If nobody answers in 14 days, delete nothing and close the request. They can ask again at any time.

**Another check.** Use this when the address isn't safe or they can't use it. Ask for a few things only the account holder is
likely to know, such as roughly when they joined. A partner may know them too, so one is never enough,
and the joining date and an invitation together aren't enough either. Never ask for a passport
or for details about children. Ben decides every time. Write down what he approved and give it a reference with a number in it.
If there's any doubt, delete nothing.

**3. Keep to the deadline**

1. We have one month from the day the request arrived. If we need to check who they are, ask straight away.
   The month then starts when we have what we asked for.
2. If a request is complex, or they've sent several, we can take up to two more months. Tell them so, and why, within the first month.
3. Look at every open request once a week. Tell Ben about any that's two weeks old.

**4. Delete the account**

1. Open a terminal on your own computer that isn't being recorded or shared. Get the latest copy of the website's code.
   Run the command at the top of the [deletion script](../../scripts/delete-account.mjs).
2. It asks for the website's settings. Check the project's host against your own notes. Never put a key in the command, a file or chat.
3. Check the joining date and membership it shows against the request. It uses the same steps for an address that asked for a code and never joined.
4. Write down the reference before you type the address again. Nothing is deleted before that.
5. If it says NOT FINISHED or NOT CONFIRMED, wait a minute, run it again and type that reference,
   then the same address. Don't tell them it's done.
   A finished deletion's reference is cleared after a day or two. If the script no longer knows it, run it again and type new.
   If it finds no account or sign-in, only the forms are left to check.
6. If it finds a new sign-in at the same address, stop. That may be another person. It needs its own request and its own check.
7. Don't just remove the person in the Supabase dashboard. That leaves their address in our own records.

**5. Check the forms**

The script counts what this address sent through the website's forms, in the enquiries, plus_interest and quiz_responses tables.
Delete each record in Supabase, or write down why we keep it. Then give the script your answer. Do this even when there's no account.
Look at their other emails to us too. Delete them in the [monthly inbox task](PRIVACY_PROCEDURES.md), or write down why we keep them.

**6. If something holds it up**

1. A running membership, an unfinished payment, or a cancellation or refund that isn't finished stops the script.
2. Tell them what's holding it up and what happens next. If they can't sign in to end a membership, ask Ben.
3. A hold doesn't stop the clock. If it won't clear within the month, tell Ben, then use step 3 or step 7.

**7. If we say no, or keep something**

1. We keep payment records for six years from the end of the financial year they belong to, because tax and accounting law needs them.
   We take the person's address off them. Our payment provider keeps its own records.
2. We keep the dates of a free year, with nothing that links them to the person.
3. Within the month, tell them what we deleted, what we kept or refused, and why. If we couldn't confirm who they are, say that
   and don't say whether there's an account.
4. Always add: "If you're unhappy with this, you can complain to us by replying. You can also complain to the Information
   Commissioner's Office at ico.org.uk, or go to court."

**8. Tell them it's finished**

Write only when the script says you can tell them, and only to the safe address: "We've deleted your KeepWise account, your
sign-in and what you sent through our forms. We keep payment records for six years from the end of the financial year, without your address,
because the law asks us to. Plans saved on your own devices stay there until you clear them. If you're unhappy with this, you
can complain to us by replying, complain to the Information Commissioner's Office at ico.org.uk, or go to court." Leave out what doesn't apply, and add anything else we kept and why.

**If nothing is found.** Check that you typed the address correctly. If they replied with our code, send this to that address
only: "Thank you for confirming. There's nothing under this email address now, apart from our emails about this request. We can
only answer for this address. If you may have used another one, write to us from it and we'll check it in the same way. If you're
unhappy with this, you can complain to us by replying, complain to the Information Commissioner's Office at ico.org.uk, or go to
court." If their emails to us are still in the inbox, deal with those first. If they didn't reply with our code, use step 7 and
don't say what you found.

**9. Keep a small private record**

Write only this, where only Ben can see it: the day they asked, the script's reference, how we checked, any hold or extra time,
the forms answer, what we kept and why, the day we finished and the day we told them. Leave out the address, their messages and
anything about their family. Ben sets the day to delete the record.

**Deputy** Show that safe contact was agreed before any email to the account's address, how the request was checked, the date the month ends and what's still waiting.

**Expected outcome** Nothing is deleted without a yes and the code, or Ben's written approval. The person gets a true answer within the month, and a made-up request from another address learns nothing about the account.
