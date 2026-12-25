# DRAFT. Terms, privacy and refund wording for the launch skeleton (KW-D2)

**DRAFT, 11 Nov 2026, rewritten for the full membership 6 Dec 2026. Not approved, not legal advice, not published.** Written for a yearly household membership, starting
from `86_AI_Safety_Course_Founding_Pilot_Terms_Privacy_Drafts.md`. Square brackets are blanks only Ben can fill. Whether a
solicitor reads this before the first sale is Ben's call; the July rule said one should.

## Blanks for Ben

| Blank | What is needed |
|---|---|
| [NAME] | The product name: Keepwise (Ben, 14 Nov), filled in from the brand setting |
| [LEGAL NAME] | The limited company's full name (`NEXT_PUBLIC_LEGAL_NAME`) |
| [COMPANY NUMBER] | Registered company number (`NEXT_PUBLIC_COMPANY_NUMBER`), including any leading zeros |
| [REGISTERED IN] | Place of registration (`NEXT_PUBLIC_REGISTERED_IN`, defaults to England and Wales) |
| [REGISTERED OFFICE] | The company's registered office (`NEXT_PUBLIC_REGISTERED_OFFICE`) |
| [ADDRESS] | Trading address for correspondence and cancellations (`NEXT_PUBLIC_LEGAL_ADDRESS`) |
| [EMAIL] | Support address (`NEXT_PUBLIC_SUPPORT_EMAIL`, hello@keepwise.uk for live sales) |
| [ICO NUMBER] | ICO registration number in the company's name (`NEXT_PUBLIC_ICO_NUMBER`) |
| [VAT LINE] | "Prices include VAT" if the seller is VAT registered; otherwise leave the line out |

## Refund wording (shown beside the price and in the terms)

> **14-day refund.** If it isn't for you, tell us by the end of the 14th day after any payment, your first or a
> renewal, and we will refund that payment in full, whether or not you have used the membership. A refund ends the
> membership straight away.

Choice made here: the refund applies even after the parent has used the site, so nothing is ever taken off for use.
Because the membership opens at once, inside the cancellation period, checkout asks the buyer to tick that they want it
to start straight away (Consumer Contracts Regulations 2013, reg 36). Before 1 January 2027 the tick also acknowledges
that the statutory right to cancel does not apply to the digital content once it opens (reg 37). From 1 January 2027 it
does not: the 2026 Regulations (SI 2026/1275, reg 7) allow that waiver only for a subscription that is digital content
alone, and the membership mixes a service with content. The box posts the version of the words it showed
(`startNowWording` in lib/checkout.ts), checkout refuses any other, and the tick is recorded with the checkout. Our own
full-refund promise stays, so nobody loses money by asking to start. Refunds are one step from the account page.

The membership draft below assumes checkout and notice delivery are open, provider checks are complete and the family course is open for study.
When checkout or notice delivery is unavailable, the account pages describe sign-in without offering a sale. The local payment adapter and file outbox do not qualify.
The transfer blanks are public wording from the reviewed provider record. The hosting period is its maximum number of days. Evidence references stay private.
Ben must confirm the support recipients, basis and deletion practice before publication.
The ordinary launch omits the course. R0 has its own free-site wording in the two pages. Before provider checks
are complete, the pages withhold provider arrangements. The notices use `SUPPORT_EMAIL` if valid and not a placeholder, otherwise
the existing public support setting. The override cannot satisfy checkout readiness.

## Terms, in plain English

**Who can buy** Online only, for one household. The buyer must be a parent or carer aged 18 or over.

**What you need** You need an up-to-date web browser and an internet connection to use the library. You need access to your email for sign-in codes.

**Payment and commitment** We accept card payments only, in pounds sterling. Minimum commitment is the first paid period, subject to your cancellation and refund rights. Your membership starts on the day you pay. Your first year lasts 365 days or, if you pay monthly, your first month lasts one calendar month.

**Renewal** Price changes apply only at renewal. We email you the new price in time to cancel. No minimum notice is needed. Cancel before the renewal date to avoid the next payment.

**Your rights in full** Cancelling and refunds and your consumer rights

**1. Who we are.** [NAME] is provided by [LEGAL NAME], registered in [REGISTERED IN] under company number [COMPANY NUMBER].
Registered office: [REGISTERED OFFICE]. Trading address: [ADDRESS]. Email: [EMAIL]. [VAT LINE]

**2. What you are buying.** One membership for your household. It opens the member library: a first-phone
plan made from your answers, with set-up steps for iPhone and Android that link to Apple's and Google's own
instructions; a printable pack with a checklist, a family agreement, conversation openers and a re-check date; guides to
apps, games and devices; short parent courses and practice conversations with fictional replies; household tools and a
household planner; guides to common risks; and dated updates on what has changed. Updates to your plan are included while you are a member.

**3. Who it is for.** Accounts and memberships are for parents and carers aged 18 or over. Children can use the guides with an adult. We do not create child accounts.

**4. Price and payment.** KeepWise Family costs £99 a year or £11 a month. KeepWise Family Plus costs £199 a year. [VAT LINE] If we ever change the renewal price, we will tell you before your next
renewal, in time for you to cancel before you are charged.

**5. How long it lasts and renewal.**

**Gift membership.** After payment, save your confirmation on the gift page. A late save can delay release. You can’t download or use the code until the 14-day refund window and any longer cancellation period have ended. While it’s locked, you can cancel on the gift page for a full refund. The 365 days start when the recipient redeems the code, even if they already have access. The gift doesn’t renew. Any existing subscription continues separately.

**Family and Family Plus.** Your membership starts on the day you pay. Your first year lasts 365 days or, if you pay monthly, your first month lasts one calendar month. Your membership then renews automatically for another year or month on your chosen plan, and the renewal price is taken on the renewal
date, unless you cancel before then. For example, if you pay yearly on 18 December 2026, your first renewal is on
18 December 2027. If you pay on 8 January 2027, it is on 8 January 2028.

We email you between 30 and 8 days before each yearly renewal, and again in the 7 days before it, with the date, the price and how to cancel. On the monthly plan, we email you a reminder in the 7 days before a renewal, at least once every six months, with the date, the price and how to cancel. You can
cancel at any time from your account page in one step. Your membership then runs to the end of the period you have paid for
and is not renewed.

**6. Cancelling and refunds.**

**Gift refunds.** While your account stays open, an unused gift stays locked and refundable until you save the confirmation and both deadlines pass. You have at least until the end of the 14th day after payment, UK time, extended to the next working day if that falls on a weekend or UK bank holiday. Your confirmation shows both deadlines and the release date. If you delete your account, you lose access to the download and refund buttons for this gift. Cancellation or a refund voids an unused code. A later refund leaves an already redeemed gift running. Your legal rights are unaffected.

**Family and Family Plus.** You can cancel within 14 days without giving any reason. The 14 days end at the end of
the 14th day after the day you pay, UK time, or at the end of the next working day if that day is a weekend or a bank
holiday anywhere in the UK: if you pay on 3 December 2026, you can cancel until the end of 17 December; if you pay on
11 December 2026, until the end of 29 December; if you pay on 18 December 2026, until the end of 5 January 2027. At
checkout you ask us to start your membership straight away, so it opens during those 14 days. If you buy before 1
January 2027, you also acknowledge that once the library and downloads open, the law's right to cancel does not apply to
that digital content. If you buy on or after 1 January 2027, you keep your legal right to cancel within the 14 days for
the whole membership. Either way, our own promise applies: if you cancel in time, we refund the whole payment,
with nothing taken off for the days you have used it, and your membership ends straight away. To cancel, choose "Refund
this payment" next to the payment on your account page, or tell us clearly that you want to cancel, by email to [EMAIL]
or by post to [LEGAL NAME], [ADDRESS]. You can use the model cancellation form below, but you don't have to. You only
need to send your message before the 14 days end. We promise the same for every monthly or yearly renewal payment: cancel by the end of
the 14th day after the day it is taken and we refund that renewal in full, and your membership ends. If you bought your
membership on or after 1 January 2027, the law also gives you a right to cancel within 14 days after each yearly renewal
(to the end of the 14th day after the renewal day) without giving a reason; under that right a refund can be reduced for
the days you have used, but our promise gives you the whole renewal payment back. If we are late sending you the
cancellation details for a payment, you have longer to cancel it, as the law says. These are on top of your legal rights
in section 13.

Model cancellation form. To [LEGAL NAME], [ADDRESS], [EMAIL]: I hereby give notice that I cancel my contract for the
supply of the following service: [NAME] membership. Ordered on: ______. Name: ______. Address: ______. Signature (only if
you send this form on paper): ______. Date: ______.

**7. Your account.** While household sharing is off or paused, only the adult who holds the membership can use it to sign in to the library. For a gift, that’s the adult who redeems the code. Other adults need their own access.

You sign in with a code we email to you, so keep access to that email address. The membership is
for your household's use. Each adult keeps their own sign-in private, and children use the material with an adult. We email you to sign you in, to confirm your purchase,
before renewals as described in section 5 (with the date, the price and how to cancel), when your membership renews (about your 14 days to change your mind) and, rarely, to tell you about an important change to your account, these terms or our privacy notice. These emails are part of your membership, so they can't be turned off while it renews. Any other email, such as a check-in reminder, comes
only if you ask for it. We send no marketing emails.

**8. Your answers and progress.** You can choose to keep your first-phone answers for later. Your answers, plan and progress are held in your
browser on the device you used, not on our servers. [Confirm at build: while household sharing is served (or paused), the page adds after "servers": ", unless you choose to share your household plan with other adults in your household: then it is locked on your device and shared through our servers, as our privacy notice explains, and later changes to the household map are sent automatically while sharing is on", and the next sentence starts "Otherwise they".] They do not move to your other devices and we cannot recover them.
If you clear your browser's data they are gone, so print or download your plan if you want to keep it. Signing out, or another account signing in, also deletes them from this browser.

**9. What [NAME] is not.** It is not monitoring software, not emergency help, not legal, medical or safeguarding advice,
and not a guarantee about any child, phone or app. Phones and apps change. Each instruction shows the date it was last
checked and links to the maker's own page; where the two differ, follow the maker's page.

**10. If something is happening now.** Do not wait for us. If a child is in immediate danger call 999. For other urgent
worries use the free page at /emergency, which points to the NSPCC, CEOP and Childline. We cannot advise on a live
situation.

**11. Fair use.** Your membership is for your household. You may use, print and download the content for your
household's own use, including giving your printed plan or family agreement to the people who look after your child.
Please do not resell or republish the content, share your sign-in with anyone, try to break or overload the
site, or use it to harm anyone. If something you do breaks this, we will tell you what is wrong and give you 14 days to
put it right. Only if it carries on, or if it is serious (such as reselling the content or attacking the site), may we
close your membership. If we do, we will refund the unused part.

**12. Changes.** We may improve or correct the content. If we ever stop the service during the period you have paid for we will refund
the unused part. If we change these terms, the terms you agreed to when you paid still apply until that membership ends.

**13. Our responsibility to you.** We are responsible for our own content, including our instructions. If the
service is not as described, or our content is wrong or does not work properly, tell us and we will put it right. If we
cannot, or it would take too long or cause you real inconvenience, you can have some or all of your money back, as UK
consumer law provides. We are not responsible for changes a phone, app or game maker makes
after the date we last checked a step, or for losses we could not have foreseen. Nothing in these terms limits our
responsibility where the law does not allow it, such as for fraud or for death or personal injury caused by our
negligence.

**14. Complaints.** If something is wrong, email [EMAIL] and tell us what happened. We will look into it and reply.

**15. Your legal rights.** Nothing in these terms takes away rights you have under UK consumer law. These terms are
governed by the law of England and Wales. [Confirm if the seller is based elsewhere in the UK.]

## Privacy notice, in plain English

**Who is responsible.** The data controller is [LEGAL NAME], registered in [REGISTERED IN] under company number [COMPANY NUMBER].
Registered office: [REGISTERED OFFICE]. Trading address: [ADDRESS]. Email: [EMAIL]. [VAT LINE]

ICO registration in the company's name: [ICO NUMBER].

**What we hold about you (the adult).**
- Your email address, so you can sign in.
- When your account was made and when you last signed in.
- Your purchase and membership: each payment's amount and date, the payment provider's reference, whether it was refunded, your renewal date and whether renewal is switched off, and when you asked at checkout for your membership to start straight away.
- Ordinary technical details [HOSTING PROVIDER] handles when any page is opened, such as the time of a request and the internet address it came from. It uses them to deliver the page and to stop attacks.

When you ask for a sign-in code, you tick a box to say you are an adult signing in to your own account. We don’t send a code without it, and we don’t keep a record of the tick.

You can use the free pages without giving us an email address. We can’t give you an account without one.

**What we get from Stripe.** When a payment is made or refunded, Stripe tells us the amount, the date and its reference. When your membership changes, for example when renewal is switched off or the membership ends, Stripe tells us the new status and the dates.

**What stays on your device.** Your browser makes your first-phone plan from your answers. We do not receive your answers or plan.
New answers, including those loaded from a file, disappear when you reload or close this tab unless you tick “Keep my answers on this device”.
This is optional and off by default. Anyone using this browser can see saved answers. They stay until you replace them, untick the box,
choose “Clear my answers from this device” on the plan or clear this site’s data. Downloads are separate. Signing out, or another account signing in, also deletes them from this browser, so download a copy first if you want to keep them.

Your progress in the library, including which family course sessions you chose to mark finished, and anything you note in the household planner are kept in your browser on your device. They are not sent to
us and we cannot see them. [Confirm at build: while household sharing is served (or paused), the page adds ", with one exception: if you share your household plan, it is sent to us locked, and while sharing is on every later change you make to the household map is sent automatically", and a full "If you share your household plan" section follows.] Clearing this site's data in your browser removes what is kept there. [Confirm at build: once Founding Families invitations have opened, the page adds:

**If you join as a Founding Family.** _Your free year._ When you use an invitation code, we record that your account used one, when you used it and when your free year ends. If we end it early, we record that date too. A code can carry a short note, such as which batch of invitations it came from. We don’t put names in it. We keep unused codes only in a scrambled form. We use this to give you the free year under our contract with you.

_Feedback._ We email you for feedback about 2, 6 and 12 weeks after you start, and to tell you before your free year ends. Replying is optional and doesn’t affect your free year. We use what you tell us to improve KeepWise, which is our legitimate interest. Please leave out children’s personal details. To stop the feedback emails, email hello@keepwise.uk.

_Quotes._ We only quote you with your consent, and we say you had a free membership. You can take your consent back at any time by emailing hello@keepwise.uk, and we will stop using the quote.

_How long._ We keep the free-year record with your account, and count your free year as a membership when we work out how long to keep the account (see below). If your account is deleted, we keep the dates and the note, with nothing that links them to you. We delete your feedback 24 months after your free year ends, or sooner if you ask.

Emails we send then adds: “If you join as a Founding Family, we also email you for feedback and to tell you before your free year ends.” Your rights then says: “Your account page lets you download your email address, any purchase details and any free-year record.” The section stays after invitations stop.]

**About children.** The first-phone questions do not ask for a child's name, date of birth, school, photos, messages or account names. The family course certificate has an optional box for names: you can leave it blank, and names typed there stay on that page and are only used to print it. Anyone with access to the PDF or printer may see them.

**Emails we send.** We use your email address for sign-in codes, subscription confirmations, renewal reminders and notices about your cancellation rights. We send no marketing emails.

We record your current choices and when you opted in. We send optional emails only with your consent. You can choose quarterly check-in reminders when available. Weekly scam radar sign-up is closed. To stop either email, use its unsubscribe link or your email settings.

For membership notices, we record the message reference and any reports of sending, delivery or failure. We use these to retry failed notices and calculate cancellation and refund deadlines. Deleting your account removes your email choices and linked delivery history. The date we gave you cancellation information can stay on the payment record.

**Cookies.** One cookie keeps you signed in, for up to an hour. Up to three more last ten minutes while you sign in. One checks that the sign-in finishes in the browser that asked for it, and one holds the email address you typed, so the code from the email works. These two are needed for signing in, so we do not ask before setting them. If you tick “Keep me signed in”, a third remembers that until you use the link or code, and then two more last for up to 30 days from your last emailed link or code. One renews your sign-in, and one stops an old sign-in coming back after you sign out. We set those three only if you tick the box. Signing out removes them, and “Sign out everywhere” in your account ends your sign-in on all your devices. It does not remove plans saved on your other devices. To remove those, sign out on each one. If you are already signed out there, clear this site’s data in that browser instead. If account deletion is unfinished, a receipt cookie lets you resume it for up to one hour. After deletion, the receipt cookie stays for up to one hour so that retrying shows the result without deleting anything again. No advertising or tracking cookies.
[TO CONFIRM AT BUILD: whether page visits are counted at launch, and if so say here that it is done without cookies and
without storing who you are.]

**Why we hold it and the legal basis.** We use your details to run your account and keep the site secure (legitimate interests). We use your account details to provide your membership under our contract with you. We keep payment records to track charges and refunds. We use email records to check reported delivery and work out cancellation deadlines. We send no marketing emails.

**Who else handles it for us.** [HOSTING PROVIDER] runs the site for us, so it handles these details. We can see records of visits to the site, which can include internet addresses, for up to [HOSTING DAYS] days. [HOSTING PROVIDER] keeps its own records for as long as it needs them to run and protect its service. [HOSTING TRANSFER]

- [DATABASE AND SIGN-IN PROVIDER] holds your account and makes your sign-in codes. [ACCOUNT TRANSFER] After your account is deleted, copies in its backups and logs go within [DATABASE DAYS] days.
- [EMAIL SENDER] sends our sign-in codes and other automatic emails. It keeps each email, and a record of whether it arrived, for up to [EMAIL DAYS] days. [EMAIL TRANSFER]
- Stripe takes payments. [PAYMENT TRANSFER]

**How long we keep it.** When we delete your account, we also remove Plus interest requests, quiz responses and enquiries matching your account email address. If you schedule deletion, we keep your request until you cancel it or we delete your account after your membership ends and billing is settled. Your account: until you ask us to delete it, which you can do at any time. We plan to also delete
accounts automatically, but never while a membership, your own or your household's, covers you: 24 months after your membership ends or after your last sign-in, whichever is later, or, for an account with no membership of its own, 24 months after it was made or last signed in to, whichever is later. If a household membership covered you and that cover ends (for example you leave, are removed, or it is refunded or ends), we keep the date it ended and wait at least 24 months from then too. That is not running yet, and we will update this notice when it
is. If you ask for a sign-in code but never use it, we still hold the email address you typed. To have it deleted, email [EMAIL] from that address. We’ll write back to check before we delete it. We plan to delete these automatically after 24 months, but that is not running yet.

**Payment records:** Our policy is to keep payment records for six years from the end of the financial year the payment relates to, to meet UK tax and accounting law, even if you delete your account, and then delete or anonymise them (automatic removal is not running yet). These records include amounts, currency, dates, status, payment provider references and minimal billing event records. Our payment provider also keeps its own payment records under its legal obligations.

**If you contact us** We use your email address and message to answer your question and deal with any follow-up or complaint. Please leave out children’s personal details.

Our legal basis is our legitimate interest in answering you and putting things right. Zoho runs our inbox for us. [INBOX TRANSFER] We delete your messages 24 months after the last one, or sooner if you ask. We keep them for longer only while we need them for a complaint or a legal claim.

**Who we share it with** The companies named in this notice handle information for us, on our instructions. We don’t share it with anyone else unless the law requires it, or we need to protect someone from serious harm. We can send you a copy of the safeguards that cover information handled outside the UK. Email [EMAIL].

**Your right to object** You can object to any use of your information based on our legitimate interests. Tell us how it affects you so we can consider your circumstances. Email [EMAIL].

**Your rights.** You can ask to see, correct or delete what we hold or restrict how we use it. You can ask for a portable copy of information you gave us when we process it automatically on the basis of consent or a contract. Your account page
lets you download your email address and purchase details. Email [EMAIL].

If you are unhappy with how we use your information, you can complain to us. Email [EMAIL] and tell us what went wrong. We will confirm within 30 days that we have your complaint, look into it without delay and tell you what we found. You can also complain to the ICO, the UK’s data protection regulator, at ico.org.uk/make-a-complaint .

**For children: the family course and the guides.** Accounts and memberships are for adults. You can use the family
course and the guides without an account. This part is written for you.
- We don't ask for your name, school, photos or messages to play a session.
- When you play a session, your answers stay on the screen. They are gone when you close the page. We don't save them or send them anywhere.
- If you press "Mark session finished on this device", this device remembers which sessions are done and on what day. Nothing else. "Forget progress on this device" wipes it.
- You can leave the certificate blank. If you type names, they stay on this page. We don't keep them or send them anywhere. Anyone with access to the PDF or printer may see them.
- Read aloud only uses a voice that is built into your device. If your device doesn't have one, the button is hidden.
- Like every website, the company that runs our site, [HOSTING PROVIDER], sees your device's internet address when a page opens. It uses this to send you the page and to stop attacks. We can look at a list of visits, which can show these addresses, for up to [HOSTING DAYS] days. It does not show us your name.
- You have the same rights over your information as adults do. To ask us anything about it, you or an adult you trust can email [EMAIL]. If you are unhappy with our answer, you can tell the ICO, which makes sure people’s information is looked after. Its website is ico.org.uk.
- If something here worries you, stop and tell an adult you trust. You can also talk to Childline for free on 0800 1111.

**Changes to this notice.** If we change what we hold or why, we will update this page before the change happens. If we
want to use your information for anything new, we will also email everyone with an account before we start.

## Before this is published

1. Ben fills the blanks and approves the wording.
2. The site's `/terms` and `/privacy` pages are replaced with the approved text (a small build job once approved).
3. The pages still say "draft" until then, and the buy button stays on the honest "not open yet" page.
4. Check that the paid subscription window starts at payment and lasts 365 days for annual plans or one calendar month for monthly Family. Keep `MEMBERSHIP_ACCESS_DAYS=365` for legacy one-off purchases. Subscription access uses the paid invoice period.
5. Self-service account deletion (`/account/delete`) is not on the launch list yet, so until it is, a deletion request is handled from an email to [EMAIL].
6. Stripe's email receipts must be switched on for the live account, because the site itself sends no receipt.
7. KeepWise sends the yearly and monthly reminders as described in section 5. Follow the [subscription runbook](SUBSCRIPTIONS.md#renewal-reminder-emails). Keep Stripe’s upcoming-renewal and trial-ending emails off.
8. Live checkout stays shut (`SUBSCRIPTION_BILLING_READY` in lib/checkout.ts) pending the 8 January readiness review and explicit approval to open sales.
9. The privacy notice stays marked draft, with its retention and transfer lines marked provisional, until the provider checks in docs/launch/SUBSCRIPTIONS.md are recorded in `lib/privacy-verification.ts` by a reviewed PR.
