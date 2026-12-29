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
that the account has gone. A message from an inbox, or a reply to it, shows only who reads that inbox. It never shows who owns the account.
So every deletion needs a check from outside the inbox and Ben's written approval, and everything we delete is what he approved.
Rehearse this with made-up people before sign-in opens: once from the account's address, once from another, and once for someone whose
inbox isn't safe. Include a free year, an address that never signed in and form records we must keep. Someone who can still sign in can
delete their account themselves at [`/account`](../../app/account/page.tsx). Don't say so unless they ask how.
**Hand over once it's clear how we may write to them.**

**1. Answer without saying anything about an account**

1. Give the request a case number, such as D-12. Write down the day and time it arrived. The month in step 3 is already running. Don't look the address up.
   **Then, the same day, keep the clean-up away from the account.** Otherwise the timer may delete it and email its inbox while the case is open. Run the
   [deletion script](../../scripts/delete-account.mjs) as in step 4, line 1, type hold, then the case number, the address and a day to look at it again, a month away at most. It
   doesn't say whether there is an account. Write the day in the private record. The hold stays until the case is closed. From its day we get a reminder every day: then move the day (hold, the same
   case number, and Enter for the address), or close the case. Do the same for any other case where the account's inbox may not be safe.
2. **Never write to the inbox of the address they want deleted**, even if the request came from it and nothing looks wrong. Don't reply, and don't ask
   them to sign in, because signing in sends an email there. This holds until the check in step 2 has passed. After that, use only the way Ben wrote down.
3. Before you write anywhere, read what they said about contact: who must not know, what not to use, and when. If they asked us not to write, don't.
   **Never press Reply or Forward.** Start a new message with the subject "Your message to KeepWise". Don't use their subject, quote them or mention deletion.
   A different address can still reach the same inbox: Gmail ignores dots and anything after a plus sign, and mail can be forwarded or read by two people.
   If the other address looks like the first one, or you aren't sure that only they read it, send nothing and tell Ben.
4. If they wrote from another address, or gave another way to reach them, and nothing in line 3 stops you, write only there: "Thank you for your message. We can't say whether an
   account exists for any address. Before we can do anything, we need to check who is asking, in a way that doesn't use the email address you asked about.
   Please tell us a safe way to reach you, and anything we should avoid. Please don't send passwords, sign-in codes or details about children."
   Send the same words whether or not there is an account.
5. If the only address you have is the one they want deleted, send nothing and tell Ben the same day. He decides how we answer in time.
6. If anything suggests that someone else reads the inbox, checks their phone or controls the account, write that in the private record and tell Ben.

**2. Check who is asking**

1. The proof must come from outside the inbox, and from something a partner wouldn't have. A reply, a code sent to the inbox, the joining date and an invitation
   aren't enough, even together. Never ask for a passport or for details about children.
2. Agree with the account holder a safe way to hear from us, and a day when it's safe to delete, because the change can be noticed. Tell them that any free year ends
   with the account, and any gift whose code was never downloaded is cancelled and refunded.
3. The proof must also show that this exact account was theirs **and had this address when the request arrived**. Someone can take over an address later, or change an older account
   to it. The script shows the day the account began and asks. We keep no history of addresses, so if either isn't certain, stop and tell Ben.
4. Ben decides every time. He writes down the case number, what proved it, what shows the account was theirs and had the address that day, the safe way to write and the day.
   He also writes whether the address may come off Resend's list of addresses it won't send to once the account has gone. If someone else reads the inbox, it stays.
   If it stays, he also writes a day to look at it again, within a month, and does so every month until it comes off. Keep only the case number, Resend's id for the entry and that day.
5. If there's no such proof, stop, delete nothing and hand it to Ben. Never guess. If they say they didn't ask, close the case.
6. If they asked for only part of it to go, such as one form message, don't use the script. Tell Ben.

**3. Keep to the deadline**

1. Answer without undue delay, and at the latest one calendar month after the day the request arrived. A request that came on 5 March needs an answer by 5 April.
   If there's no such date, use the last day of that month.
2. Only if there's a real reason to doubt who they are, and we need something to settle it, the month starts when we have it. Ask straight away. Don't ask just to gain time.
3. We may take up to two more months, but only if we need them because the request is complex or they've sent several. Tell them before the first month
   ends, and say why.
4. Before the month ends, always answer. If the check didn't pass, use step 7: we couldn't confirm who asked, and we've deleted nothing.
   If there's no safe way to write, send nothing. Ben decides, and writes down why.
5. Look at every open request once a week. Tell Ben about any that's two weeks old.

**4. Get the approval, then delete**

1. Open a terminal on your own computer that isn't being recorded or shared. Get the latest copy of the website's code and run the
   [deletion script](../../scripts/delete-account.mjs). Check the project's host against your own notes. Never put a key in the command, a file or chat.
2. **Prepare it, with Ben.** Type prepare, then the case number, the address and when the request arrived. Type the time from the email's own
   details, with the seconds and time zone if it shows them. The script shows the account and each form record sent
   before the request. For each one it asks first whether the proof shows that the person asking sent it. An address on a form isn't proof: anyone can type it, and
   two people can share it. If you can't tell, answer no. It then stays. Tell Ben, who looks into it, and don't tell the person asking that it exists.
   If the script says that one arrived close to the request, compare the exact times. For the rest, decide what goes. Look at each record in Supabase, but delete nothing there. Keep one only if there's a reason, such as an open complaint or a legal claim. Write down
   the reason and when to look again.
3. **Ben approves it.** He checks the list himself, then writes down the case number, the address, the code, the day the account began, and how many form records to
   delete and to keep. He also writes which of their emails and feedback to delete and which to keep. The code works once, for 14 days, and only for that list.
4. **Delete it.** On the agreed day, run the script and type delete. Type the values from Ben's note. If they don't match, stop and tell Ben.
   If an account or a sign-in is going, the script also looks the address up on Resend's list. If it's there, it asks whether Ben's note says it may come off,
   and only takes it off after the deletion. If you gave no Resend key, it tells you when to do that by hand. Never take an address off that list before the
   deletion has finished, or because only form records went. Write down the reference before you type the address again. Nothing is deleted before that. Then everything on the list goes together, or nothing does.
5. If it refuses because something has changed or the code ran out, tell Ben. He can approve a new list. Don't write to the inbox about it.
6. If it says NOT CONFIRMED, wait a minute, run it again and type that reference, then the same address. Don't tell them it's done.
7. If it says something was found since the approval, that hasn't been touched and may be someone else's. Tell Ben.
8. If Ben changes his mind, or whenever you close a case without deleting, run the script and type withdraw, so no approval is left waiting.
   It asks whether the case is closed. Answer yes only if the clean-up may now delete the account when it's due and email its address. That ends the hold. A deletion ends it too.
9. Never delete the person in the Supabase dashboard. That skips every check and leaves their address in our own records.

**5. Before you tell them**

Do only what Ben's approval covers, within the same deadline. Whatever it keeps, or doesn't mention, stays. Write in the private record what is left and until when.

- **Inbox.** Find their other emails to us, sent copies and any feedback. Select only the messages Ben listed and delete them. Then open Trash, select those same messages
  and delete them for good. Never empty the whole Trash, because it can hold other families' messages. Write down why we keep any others.
- **Anyone we gave their information to.** Tell them what has been erased, unless that is impossible or would take effort out of proportion. If the person asks who they are, tell them.
- **Companies that work for us.** The script has dealt with Resend's list of addresses it won't send to, or told you that the clean-up will, or what to do by hand. Check the email sender's sent emails, the inbox provider, the payment provider and the database provider for what the approval covers. Delete what we can,
  and find out when the rest goes.
- **Logs.** Security and delivery logs can hold the address for a time. Write down when they run out.
- **Backups.** An old copy can stay until it runs out. Never put a whole old copy back into use. Restore it somewhere separate, and bring back only accounts that are still
  in the live database. If the live database is lost, stop and tell Ben. Everyone deleted since that copy was made must be deleted again before anyone uses it.

**6. If something holds it up**

1. A running membership, an unfinished payment, or a cancellation or refund that isn't finished stops the script.
2. Don't end the membership and don't ask them to sign in. Both can send an email to the account's inbox. Tell Ben first, and agree with the account holder what is safe.
3. Tell them what's holding it up and what happens next, only in the way Ben wrote down.
4. A hold doesn't stop the clock. If it won't clear within the month, tell Ben, then use step 3 or step 7.
5. A membership bought through Apple doesn't stop the script, and never holds up the deletion. The script shows it, whether it renews, and any Apple purchase
   that may still be waiting for approval. Only the account holder can cancel with Apple. If it shows either, before you delete, tell them in the way Ben wrote down
   that Apple goes on charging after the account has gone, that a purchase approved later opens nothing, and where to cancel
   (the script gives Apple's page). Then it is their choice.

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

Write only when step 5 is done, and only in the way Ben wrote down. Read what they said about contact again, start a new message, and never use Reply, their subject
or their words (step 1, line 3). If Ben's note is more than a few weeks old, ask him whether that way is still safe. Start with what the script says it removed, and leave out the rest: "We've deleted [your KeepWise
account, your sign-in, what you sent through our forms]. We still keep [payment records, without your email address, for six years from the end of the financial year they
belong to, because tax and company law needs them. Payment references in them could still be linked to you]. Copies in protected backups and security logs go when those
run out, by [date]. We don't use them for anything else. Plans saved on your own devices stay there until you clear them." Then add the words in step 7, line 4.
Add anything else we kept, for how long and why, but never a form record that wasn't shown to be theirs: tell Ben about that instead. Never say that nothing else is left.

**If there was nothing to delete.** Check that you typed the address correctly, and work through step 5. The script looks only for an account, a sign-in and form records
with that exact address. Ben decides what to say. Say what we looked for and on which day, never that we hold nothing. Then add the words in step 7, line 4.

**9. Keep a small private record**

Write only this, where only Ben can see it: the case number, the day and time they asked, whether the inbox is unsafe, how we checked, the script's reference, any hold or
extra time and why, which form records we kept, each line of step 5, what we kept and why, the day we finished and the day we told them. Leave out the address, their messages and
anything about their family. Ben's approval names the address, so delete it once we've told them. Ben sets the day to delete the record.

**Deputy** Show how we may write to them and why, that nothing went to the account's inbox, what proved who asked, the date the month ends and what's still waiting.

**Expected outcome** The clean-up is kept away from the account from the first day. Nothing is deleted without proof from outside the inbox and Ben's written approval of the exact list. The person gets a true answer within the month, someone who reads the account's inbox sees nothing from us, and a made-up request learns nothing about the account.
