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
   and disputed step. Check [`/trust/report`](../../app/trust/report/page.tsx) for the latest source checks (the freshness page is closed until its wording is signed).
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

Deleting can't be undone. The person asking may not own the account, and someone they're afraid of may read its inbox or notice
that the account has gone. Rehearse this with made-up people before sign-in opens: once from the account's address, once from another,
and once for someone whose inbox isn't safe. Include a free year, an address that never signed in and form records we must keep.
**Hand over once it's clear how we may write to them.**

**1. Decide how we may write to them**

1. Give the request a case number, such as D-12, and write down the day it arrived. The month in step 3 is already running.
2. Someone else may read any inbox we write to. So the first reply never mentions an account or deleting, and never quotes their message.
3. If anything suggests that someone else reads or controls the inbox, checks their phone or controls the account, or if you aren't sure,
   the inbox is **unsafe**. Write that in the private record. From then on, send nothing to it: no code, no reply, no result and no
   "please sign in", because signing in sends an email there too. Tell Ben and go to "Another check".
4. If the request came from the account's own address and nothing worries you, go to step 2.
5. If it came from any other address, someone saying that the account's inbox is safe doesn't make it safe, and it doesn't show who they are.
   Don't write to the account's inbox. Reply only to the address that asked: "Thank you for your message. We can't say whether an
   account exists for any address. If it's safe for you to use the email address you'd have signed up with, please write to us from it. If it isn't safe,
   or you can't use it, tell us a safe way to reach you. Please don't send passwords, sign-in codes or details about children."
   Send the same words whether or not there is an account, and don't look first.

**2. Check that the account holder wants this**

1. Run the [deletion script](../../scripts/delete-account.mjs) and type code. It gives a code for this case and address only. It works once, for 14 days.
   It doesn't look the address up, and nor should you.
2. Write a new email to the account's address, even if the request seemed to come from it. A sender's address can be faked, so don't press reply.
   Write: "Someone asked us to delete anything KeepWise holds for this email address, including any account. If you want that, reply
   with yes and this code within 14 days. Deleting can't be undone. If there is an account, any free year or unused gift code ends with it.
   If you'd like us to wait until a certain day, tell us which. If you didn't ask, tell us and we won't delete anything." If they asked
   only about what they sent through our forms, type forms when the script asks, and say that in the email instead.
   Don't add that they can delete it themselves at [`/account`](../../app/account/page.tsx) unless they ask how.
3. Go on only if the reply says yes, has the code, and nothing in it suggests that someone else wrote it. A reply shows who reads the inbox,
   not who owns the account. If anything is odd, treat the inbox as unsafe from now on.
4. If the answer is no, or they didn't ask, stop. Don't write to this inbox again. Tell Ben, because someone else may be using it.
5. If nobody answers, the code runs out after 14 days. Delete nothing. The request stays open until you've answered it in step 3.

**Another check.** Use this for an unsafe inbox, or one they can't use. The proof must come from outside the inbox, and from something a partner
wouldn't have. The joining date and an invitation aren't enough, even together. Never ask for a passport or for details about children. Then agree with
the account holder a safe way to hear from us, and a day when it's safe to delete, because the change can be noticed. Ben decides every time. He writes
down the case number, the address, what to delete, what proved it, the safe way to write and the day. Run the script and type approval. It gives a code to
keep beside his note, and that works once, for 14 days. If there's no such proof, stop, delete nothing and hand it to Ben. Never guess.

**3. Keep to the deadline**

1. Answer without undue delay, and at the latest one calendar month after the day the request arrived. A request that came on 5 March needs an answer by 5 April.
   If there's no such date, use the last day of that month.
2. Only if there's a real reason to doubt who they are, and we need something to settle it, the month starts when we have it. Ask straight away. Don't ask just to gain time.
3. We may take up to two more months, but only if we need them because the request is complex or they've sent several. Tell them before the first month
   ends, and say why.
4. Before the month ends, always answer. If nobody confirmed the request, use step 7: we couldn't confirm who asked, and we've deleted nothing.
   If the inbox is unsafe and there's no other way to write, send nothing. Ben decides, and writes down why.
5. Look at every open request once a week. Tell Ben about any that's two weeks old.

**4. Delete it**

1. Open a terminal on your own computer that isn't being recorded or shared. Get the latest copy of the website's code. Run the script and type new.
2. It asks for the website's settings. Check the project's host against your own notes. Never put a key in the command, a file or chat.
3. Type the case number, the address and the code. Then check the joining date and membership it shows against the request.
4. **Decide about the forms before anything is deleted.** The script counts what this address sent through the website's forms. Look at each record in
   Supabase. Keep one only if there's a reason, such as an open complaint or a legal claim. Write down the reason and when to look again.
5. Write down the reference before you type the address again. Nothing is deleted before that. Then the account, its sign-in and the form records go together.
6. If it says NOT CONFIRMED, wait a minute, run it again and type that reference, then the same address. Don't tell them it's done.
7. If it says another account or sign-in has the address, stop. It may be another person's, and so may the form records. Tell Ben.
8. Don't just remove the person in the Supabase dashboard. That leaves their address in our own records.

**5. Before you tell them**

Tick each one within the same deadline, and write in the private record what is left and until when.

- **Inbox.** Find their other emails to us, sent copies and any feedback. Delete them now and empty Trash, or write down why we keep them. Don't leave them for the
  [monthly inbox task](PRIVACY_PROCEDURES.md).
- **Anyone we gave their information to.** Tell them it has been erased, unless that is impossible or would take effort out of proportion. If the person asks who they are, tell them.
- **Companies that work for us.** Check the email sender, the inbox provider, the payment provider and the database provider. Delete what we can, and find out when the rest goes.
- **Logs.** Security and delivery logs can hold the address for a time. Write down when they run out.
- **Backups.** An old copy can stay until it runs out. Never put a whole old copy back into use. Restore it somewhere separate, and bring back only accounts that are still
  in the live database. If the live database is lost, stop and tell Ben. Everyone deleted since that copy was made must be deleted again before anyone uses it.

**6. If something holds it up**

1. A running membership, an unfinished payment, or a cancellation or refund that isn't finished stops the script.
2. Tell them what's holding it up and what happens next. If they can't sign in to end a membership, ask Ben.
3. If the inbox is unsafe, don't end the membership and don't ask them to sign in. Both can send an email there. Tell Ben first.
4. A hold doesn't stop the clock. If it won't clear within the month, tell Ben, then use step 3 or step 7.

**7. If we say no, or keep something**

1. Payment records: tax and company law make a company keep the accounting records it needs, usually for six years from the end of the financial year they belong to.
   Keep only what those records need. Automatic removal isn't running yet, so note the date. Without the address they can still lead back to the person through
   Stripe's references, so they are still their personal data. Never call them anonymous. Our payment provider keeps its own records.
2. We keep the dates of a free year for up to 24 months after it ends, with nothing that names the person.
3. Before the deadline, tell them what we deleted, what we kept or refused, for how long and why. If we couldn't confirm who they are, say that
   and don't say whether there's an account.
4. Always add: "If you're unhappy with this, you can complain to us by replying. You can also complain to the ICO, the UK's data protection
   regulator, at ico.org.uk, or go to court."

**8. Tell them it's finished**

Write only when step 5 is done. Use the address that sent back the code or, for another check, only the way Ben approved. Never use an unsafe inbox, or the address
of someone who asked but wasn't checked. Write: "We've deleted your KeepWise account, your sign-in and what you sent through our forms. We still keep payment
records, without your email address, for six years from the end of the financial year they belong to, because tax and company law needs them. Payment references in
them could still be linked to you. Copies in protected backups and security logs go when those run out, by [date]. We don't use them for anything else. Plans saved on your own devices stay there
until you clear them. If you're unhappy with this, you can complain to us by replying, complain to the ICO, the UK's data protection regulator, at ico.org.uk, or go to
court." Leave out what doesn't apply, and add anything else we kept, for how long and why. Never say that nothing else is left.

**If nothing is found.** Check that you typed the address correctly, and work through step 5. If they sent back our code, write to that address only: "Thank you for
confirming. We found no account, sign-in or form records under this email address now. We still have our emails about this request. Older copies can stay in
protected backups and security logs until those run out. We can only answer for this address. If you may have used another one, and it's safe for you to use, write to us from it
and we'll check it in the same way. If you're unhappy with this, you can complain to us by replying, complain to the ICO, the UK's data protection regulator, at
ico.org.uk, or go to court." After another check, Ben decides what to say, and only the way he approved. If nobody was checked, use step 7 and don't say what you found.

**9. Keep a small private record**

Write only this, where only Ben can see it: the case number, the day they asked, whether the inbox is unsafe, how we checked, the script's reference, any hold or
extra time and why, the forms decision, each line of step 5, what we kept and why, the day we finished and the day we told them. Leave out the address, their messages and
anything about their family. Ben's note for another check names the address, so delete it once we've told them. Ben sets the day to delete the record.

**Deputy** Show how we may write to them and why, that nothing went to an unsafe inbox, how the request was checked, the date the month ends and what's still waiting.

**Expected outcome** Nothing is deleted without a yes and that request's code, or Ben's written approval. The person gets a true answer within the month, someone who reads an unsafe inbox sees nothing from us, and a made-up request from another address learns nothing about the account.
