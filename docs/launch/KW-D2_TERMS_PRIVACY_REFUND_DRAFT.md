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
| [ICO NUMBER] | The company's ICO reference (`lib/company.ts`; a different `NEXT_PUBLIC_ICO_NUMBER` hides the line) |
| [HOSTING DAYS], [EMAIL DAYS], [BACKUP DAYS], [LOG DAYS] | Checked periods in `lib/privacy-verification.ts` |
| [INBOX WORDS], [STRIPE WORDS] | Public words in `lib/privacy-verification.ts` |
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

**Who can buy**

Online only, for one household. The buyer must be a parent or carer aged 18 or over.

**What you need**

You need an up-to-date web browser and an internet connection to use the library. You need access to your email for sign-in codes.

**Payment and commitment**

We accept card payments only, in pounds sterling. Minimum commitment is the first paid period, subject to your cancellation and refund rights. Your membership starts on the day you pay. Your first year lasts 365 days or, if you pay monthly, your first month lasts one calendar month.

**Renewal**

Price changes apply only at renewal. We email you the new price in time to cancel. No minimum notice is needed. Cancel before the renewal date to avoid the next payment.

**Your rights in full**

Cancelling and refunds and your consumer rights

**1. Who we are.**

[NAME] is run by [LEGAL NAME]. We are registered at Companies House in [REGISTERED IN], company number [COMPANY NUMBER]. Our registered office is [REGISTERED OFFICE]. Our trading address is [ADDRESS]. Email [EMAIL], or write to us at our trading address. [VAT LINE]

**2. What you are buying.**

One membership for your household. It opens the member library: a first-phone plan made from your answers, with set-up steps for iPhone and Android that link to Apple's and Google's own instructions; a printable pack with a checklist, a family agreement, conversation openers and a re-check date; guides to apps, games and devices; short parent courses and practice conversations with fictional replies; household tools and a household planner; guides to common risks; and dated updates on what has changed. Updates to your plan are included while you are a member.

**3. Who it is for.**

Accounts and memberships are for parents and carers aged 18 or over. Children can use the guides with an adult. We do not create child accounts.

**4. Price and payment.**

KeepWise Family costs £99 a year or £11 a month. KeepWise Family Plus costs £199 a year. [VAT LINE] If we ever change the renewal price, we will tell you before your next renewal, in time for you to cancel before you are charged.

**5. How long it lasts and renewal.**

**Gift membership.** After payment, save your confirmation on the gift page. A late save can delay release. You can’t download or use the code until the 14-day refund window and any longer cancellation period have ended. While it’s locked, you can cancel on the gift page for a full refund. The 365 days start when the recipient redeems the code, even if they already have access. The gift doesn’t renew. Any existing subscription continues separately.

**Family and Family Plus. **Your membership starts on the day you pay. Your first year lasts 365 days or, if you pay monthly, your first month lasts one calendar month. Your membership then renews automatically for another year or month on your chosen plan unless you cancel before the renewal date. The renewal price becomes due on that date. We charge your card on or after that date.

For example, if you pay yearly on 18 December 2026, your first renewal is on 18 December 2027. If you pay on 8 January 2027, it is on 8 January 2028.

We email you between 30 and 8 days before each yearly renewal, and again in the 7 days before it, with the date, the price and how to cancel. On the monthly plan, we email you a reminder in the 7 days before a renewal, at least once every six months, with the date, the price and how to cancel. You can cancel at any time from your account page in one step. Your membership then runs to the end of the period you have paid for and is not renewed.

**6. Cancelling and refunds.**

**Gift refunds.** While your account stays open, an unused gift stays locked and refundable until you save the confirmation and both deadlines pass. You have at least until the end of the 14th day after payment, UK time, extended to the next working day if that falls on a weekend or UK bank holiday. Your confirmation shows both deadlines and the release date. If you delete your account, you lose access to the download and refund buttons for this gift. Cancellation or a refund voids an unused code. A later refund leaves an already redeemed gift running. Your legal rights are unaffected.

**Family and Family Plus. **You can cancel within 14 days without giving any reason. The 14 days end at the end of the 14th day after the day you pay, UK time, or at the end of the next working day if that day is a weekend or a bank holiday anywhere in the UK: if you pay on 3 December 2026, you can cancel until the end of 17 December; if you pay on 11 December 2026, until the end of 29 December; if you pay on 18 December 2026, until the end of 5 January 2027. At checkout you ask us to start your membership straight away, so it opens when we record delivery of your confirmation email or you confirm that you have saved your copy. If you buy before 1 January 2027, you also acknowledge that once the library and downloads open, the law's right to cancel does not apply to that digital content. If you buy on or after 1 January 2027, you keep your legal right to cancel within the 14 days for the whole membership. Either way, our own promise applies: if you cancel in time, we refund the whole payment, with nothing taken off for the days you have used it, and your membership ends straight away. To cancel, choose "Refund this payment" next to the payment on your account page, or tell us clearly that you want to cancel, by email to [EMAIL] or by post to [LEGAL NAME], [ADDRESS]. You can use the model cancellation form below, but you don't have to. You only need to send your message before the 14 days end. We promise the same for every monthly or yearly renewal payment: cancel by the end of the 14th day after the day it is taken and we refund that renewal in full, and your membership ends. If you bought your membership on or after 1 January 2027, the law also gives you a right to cancel within 14 days after each yearly renewal (to the end of the 14th day after the renewal day) without giving a reason; under that right a refund can be reduced for the days you have used, but our promise gives you the whole renewal payment back. If we are late sending you the cancellation details for a payment, you have longer to cancel it, as the law says. These are on top of your legal rights in section 13.

Model cancellation form. To [LEGAL NAME], [ADDRESS], [EMAIL]: I hereby give notice that I cancel my contract for the supply of the following service: [NAME] membership. Ordered on: ______. Name: ______. Address: ______. Signature (only if you send this form on paper): ______. Date: ______.

**7. Your account.**

While household sharing is off or paused, only the adult who holds the membership can use it to sign in to the library. For a gift, that’s the adult who redeems the code. Other adults need their own access.

You sign in with a code we email to you, so keep access to that email address. The membership is for your household's use. Each adult keeps their own sign-in private, and children use the material with an adult. We email you to sign you in, confirm purchases, remind you before renewals as described in section 5 (with the date, the price and how to cancel), explain your 14 days to change your mind when your membership renews, confirm cancellations and refunds, tell you about failed payments and, rarely, tell you about an important change to your account, these terms or our privacy notice. These emails are part of your membership, so they can't be turned off while it renews. Any other email, such as a check-in reminder, comes only if you ask for it. We send no marketing emails.

**8. Your answers and progress.**

You can choose to keep your first-phone answers for later. Your answers, plan and progress are held in your browser on the device you used, not on our servers. [Confirm at build: while household sharing is served (or paused), the page adds after "servers": ", unless you choose to share your household plan with other adults in your household: then it is locked on your device and shared through our servers, as our privacy notice explains, and later changes to the household map are sent automatically while sharing is on", and the next sentence starts "Otherwise they".] They do not move to your other devices and we cannot recover them. Clearing this site’s data in your browser removes anything saved there. Close any open KeepWise tabs too, and delete any copies you downloaded. For your first-phone plan, choose “Download my answers” on its page. That file makes the plan again, but not your ticks. Print the plan if you want to keep a copy of it. Signing out here, or signing in with a different account, normally clears the plans and progress linked to your account in this browser. Answers saved before signing in may still be here. Answers you load from a file stay in this tab and do not replace the answers saved here. To save them instead, choose “Save these answers instead” on your plan. Check for any message before leaving.

**9. What [NAME] is not.**

[NAME] provides general information. It cannot monitor a device, respond to emergencies or guarantee anyone’s safety. It does not replace professional legal, medical or safeguarding advice. Phones and apps change. We include sources and checking dates where available. If a device instruction differs from the maker’s current guidance, follow the maker’s guidance.

**10. If something is happening now.**

Do not wait for us. If a child is in immediate danger call 999. For other urgent worries use the free page at /emergency, which points to the NSPCC, CEOP and Childline. We cannot advise on a live situation.

**11. Fair use.**

Your membership is for your household. You may use, print and download the content for your household's own use, including giving your printed plan or family agreement to the people who look after your child. Please do not resell or republish the content, share your sign-in with anyone, try to break or overload the site, or use it to harm anyone. If something you do breaks this, we will tell you what is wrong and give you 14 days to put it right. Only if it carries on, or if it is serious (such as reselling the content or attacking the site), may we close your membership. If we do, we will refund the unused part.

**12. Changes.**

We may improve or correct the content. If we ever stop the service during the period you have paid for we will refund the unused part. If we change these terms, the terms you agreed to when you paid still apply until that membership ends.

**13. Our responsibility to you.**

We are responsible for our own content, including our instructions. If the service is not as described, or our content is wrong or does not work properly, tell us and we will put it right. If we cannot, or it would take too long or cause you real inconvenience, you can have some or all of your money back, as UK consumer law provides. We are not responsible for changes a phone, app or game maker makes after the date we last checked a step, or for losses we could not have foreseen. Nothing in these terms limits our responsibility where the law does not allow it, such as for fraud or for death or personal injury caused by our negligence.

**14. Complaints.**

If something is wrong, email [EMAIL] and tell us what happened. We will look into it and reply.

**15. Your legal rights.**

Nothing in these terms takes away rights you have under UK consumer law. The law of England and Wales applies to these terms. You still have the consumer protections that apply where you live. Nothing here prevents you from bringing a claim in a court available to you under the law.

**Billing dates at a glance**

Family monthly

Monthly Family renews on the original billing day in UTC. If a month is shorter, we use its last day and return to the original day when possible. We show dates in UK time, so the date can shift when UK clocks change.

Family Plus

Family Plus is available yearly only.

## Privacy notice, in plain English

**Privacy at a glance**

- We use your internet address, the page you visit and the time to run the site.
- If you have an account, we keep your email address and sign-in details.
- If you pay for membership, we keep a record of your payments.
- Your first-phone answers and plan stay on your device.
- The first-phone questions never ask for child names or screenshots. We never save either in your first-phone plan.
- We do not show ads.
- We do not sell your data.

**Who is responsible.**

[LEGAL NAME] is responsible for your personal information.

[NAME] is run by [LEGAL NAME]. We are registered at Companies House in [REGISTERED IN], company number [COMPANY NUMBER]. Our registered office is [REGISTERED OFFICE]. Our trading address is [ADDRESS]. Email [EMAIL], or write to us at our trading address. [VAT LINE]

Registered with the ICO, reference [ICO NUMBER]

**What we hold about you (the adult).**

- Your email address, so you can sign in.
- When your account was made and when you last signed in.
- Your purchase and membership: each payment's amount and date, the payment provider's reference, whether it was refunded, your renewal date and whether renewal is switched off, and when you asked at checkout for your membership to start straight away.
- Ordinary technical details Cloudflare handles when any page is opened, such as the time of a request and the internet address it came from. It uses them to deliver the page and to stop attacks.

When you ask for a sign-in code, you tick a box to say you are an adult signing in to your own account. We don’t send a code without it, and we don’t keep a record of the tick.

You do not have to give us an email address to read the free pages. We need one to set up your account and send sign-in codes. Without one, we cannot give you an account.

To stop misuse, we also count repeated requests to some parts of the site. We keep internet addresses and request times temporarily in the site’s working memory. We count requests made in the last minute. Older entries disappear as that memory is reused or cleared.

**What we get from Stripe.**

When a payment is made or refunded, Stripe tells us the amount, the date and its reference. When your membership changes, for example when renewal is switched off or the membership ends, Stripe tells us the new status and the dates.

**What stays on your device.**

Your browser makes your first-phone plan from your answers. We do not receive your answers or plan. New answers, including those loaded from a file, disappear when you reload or close this tab unless you tick “Keep my answers on this device”. This is optional and off by default. Anyone using this browser can see saved answers. They stay until you replace them, untick the box, choose “Clear my answers from this device” on the plan or clear this site’s data. Downloads are separate. Saved answers can also be removed when you sign out here, another account signs in here, or your browser clears stored data.

If you change answers you have kept, your changes stay in this tab until you save them. Answers you load from a file stay in this tab and do not replace the answers saved here. To save them instead, choose “Save these answers instead” on your plan. Check for any message before leaving. An answers file holds only your four answers, not your plan or progress.

Names and numbers you type on the callback card stay on the page. We do not save or receive them. Keep any downloads and printouts private. Clearing the browser does not remove those copies.

Your browser makes guide reminders as calendar files. We do not receive them. If you add one to a shared calendar, other people may see it.

An adult may enter information about a child or another trusted person when using these tools. The browser uses it to make the plan or card. We do not receive those entries. Only enter what you need, and tell the other person where it is safe and appropriate to do so.

Your progress in the library, including which family course sessions you chose to mark finished, and anything you note in the household planner are kept in your browser on your device. They are not sent to us and we cannot see them. [Confirm at build: while household sharing is served (or paused), the page adds ", with one exception: if you share your household plan, it is sent to us locked, and while sharing is on every later change you make to the household map is sent automatically", and a full "If you share your household plan" section follows.] Clearing this site's data in your browser removes what is kept there.

That includes your household map and what you save in the member tools: plan steps and who does them, agreements and dates, checklists, which recovery option and storage place you chose, and your format and support preferences.

The browser can also remember spending amounts you enter in tools, practice choices, progress for each numbered child, check-in dates and recent changes to your household plan.

Files and printouts you make can contain private information. This includes saved answers, household backups and calendar reminders. A full household backup can also hold first-phone answers that are only in the open tab. Clearing KeepWise does not remove those copies. On a shared device, a download may not be safe either.

Household sharing is closed. Other adults cannot open your plan through their own KeepWise accounts. Someone with access to this browser or your files may still see it.

When you first sign in on a browser with saved answers, we may ask whether they are yours. Only choose to keep them if you made them.

Signing out here, deleting your account here or signing in with a different account normally clears the plans and progress linked to your account in this browser. Answers saved before signing in may still be here. If clearing fails, use this browser’s site-data settings.

If your sign-in expires, or you sign out elsewhere, saved information can remain here. Deletion by email does not clear your devices. Files, printouts and device backups can also remain.

Safari can remove saved website information after seven days of using Safari without clicking, tapping or typing on KeepWise. Simply opening the page or scrolling does not count. Other browsers can remove saved information too. A valid household backup can help you restore your choices while you can still sign in to the same account. Keep the file somewhere private. [Confirm at build: once Founding Families invitations have opened, the page adds a section called “If you join as a Founding Family.”:

_Your free year._ Your invitation works once and expires 60 days after we make it. We store a coded version of an unused invitation. When you use it, we record when it was issued and used, your free year’s start and end dates, any early end and any reminder we send. We may keep a batch label without personal details. We use this to give you the free year under our agreement with you.

We remove the coded version of an unused invitation within 60 days of it expiring. Deleting your account removes its link to the invitation. We remove or combine remaining details when we no longer need them to manage invitations and prevent reuse, and at the latest 24 months after the free year ends.

_Feedback._ We would like to email you for feedback about 2, 6 and 12 weeks after you join. Our legal basis for contacting you is our legitimate interest in improving KeepWise. You can decline these messages or stop them at any time without losing your free year. You never have to reply. To stop them, email hello@keepwise.uk. We will send a separate service message before your free year ends. It will not renew or charge you.

We use what you tell us to improve KeepWise, which is our legitimate interest. Please leave out children’s personal details. We delete your feedback 24 months after your free year ends, or sooner if you ask.

_Quotes._ We will ask separately before publishing your words. We will show you the quote, where it will appear and how long we want to use it. We will say that you had a free membership. You can withdraw permission at any time. We will remove the quote from places we control and stop using it. We cannot recall copies other people have already made.

Emails we send then adds: “If you join as a Founding Family, we would also like to ask you for feedback, and we will send a service message before your free year ends.” Your rights then says: “Your account page lets you download your email address, any purchase details and any free-year record.” The section stays after invitations stop.]

**About children.**

The first-phone questions do not ask for a child's name, date of birth, school, photos, messages or account names. The family course certificate has an optional box for names: you can leave it blank, and names typed there stay on that page and are only used to print it. Anyone with access to the PDF or printer may see them.

The household map can hold, for each child, fixed choices you pick: an age band and when you last confirmed it, devices, apps and AI tools, phone times and where their phone charges, when their phone was last replaced, the school’s rules on AI and devices at home, spending rules, and whether they live across two homes. It has no space for names, dates of birth, schools or addresses. It stays in your browser. Accounts and memberships are for adults. Only adults may sign in. We ask you to confirm that you are 18 or over. For each child, it can also hold what kind of main account they have, such as Apple or Google, who can get them back into it and who they check with.

**Emails we send.**

We use your email address for sign-in codes, subscription confirmations, renewal reminders and notices about your cancellation rights. We send no marketing emails.

We record your current choices and when you opted in. We send optional emails only with your consent. You can choose quarterly check-in reminders when available. Weekly scam radar sign-up is closed. To stop either email, use its unsubscribe link or your email settings.

For membership notices, we record the message reference and any reports of sending, delivery or failure. We use these to retry failed notices and calculate cancellation and refund deadlines. Deleting your account removes your email choices and linked delivery history. The date we gave you cancellation information can stay on the payment record.

**Cookies.**

**Signing in**

One cookie keeps you signed in for up to an hour.

While you sign in, two more cookies last up to ten minutes. One checks that you finish signing in on the same browser. The other remembers the email address you entered so you can type the code. We need these cookies to sign you in.

**Keeping you signed in**

Only tick “Keep me signed in” on a device you trust.

If you tick it, another cookie remembers your choice for up to ten minutes. When you use the link or code, two cookies can then last for up to 30 days from that sign-in. One renews your sign-in. The other stops an old sign-in coming back after you sign out.

**Signing out**

Signing out removes these sign-in cookies from this browser. “Sign out everywhere” asks our sign-in service to end your sessions on every device. Another device may retain access until its current sign-in expires, normally within an hour. A page already open there may stay visible for longer.

Saved plans on other devices are not removed. Sign out on each device you can safely use. If you are already signed out, clear KeepWise’s site data in that browser.

**Deleting your account**

If deletion is interrupted, a receipt cookie lets you try again. After deletion, it lets a repeated request show the result safely. The cookie lasts up to one hour each time it is set.

While account deletion is unfinished, we keep a coded receipt, the time and the account reference needed to finish it. When deletion succeeds, we remove the account reference. We keep the coded receipt for up to two days, so that a repeated request can show the result safely.

**Keeping one adult’s choices apart from another’s**

To keep one adult’s saved choices apart from another’s, this browser keeps a coded reference to the signed-in account. It is removed or replaced after you sign out here or another account signs in here. If your sign-in simply expires, it stays. When you sign out here or confirm account deletion, this browser also keeps a short record of it: what you asked for, a random code, a time limit and the same coded reference. It removes that when KeepWise next opens here and finds that the request has finished or failed. Clearing KeepWise’s site data removes both. This tab briefly keeps a copy of that record so we clear the right person’s choices. We normally remove that copy when the check finishes. It can stay until you close the tab. When you sign out here or confirm account deletion, the page address can briefly include the random code and coded account reference. Your browsing history may keep that address. Clearing site data does not clear browsing history.

We do not use advertising or tracking cookies.

**Why we hold it and the legal basis.**

We use your account details to provide the account and any free membership you have requested, under our agreement with you. We use technical information to deliver pages, protect accounts and prevent misuse. These are our legitimate interests.

We use your email choices to send reminders you ask for. [Confirm at build, while Founding Families is open: We have a legitimate interest in improving Keepwise, so we may email Founding Families to ask for optional feedback. You can stop these requests at any time. We send the message before your free year ends as part of our agreement with you.] We have a legitimate interest in delivering emails reliably and avoiding duplicate or unwanted messages. We use delivery records to check this. If your email provider permanently rejects a message or reports a spam complaint, Resend can keep your address and the reason on a separate list. This stops further emails, including sign-in codes. The entry can remain after the delivery logs expire. You can ask us to remove it, for example so that our emails reach you again. When your account is deleted, we try to remove it too. It can stay if that doesn’t work, or if you asked us by email and removing it might not be safe for you. You can still ask us to take it off later. If you need help receiving a code, email [EMAIL] from an address only you can open. We also use information when the law requires us to handle complaints or requests about your rights.

We use your account details to provide your membership under our contract with you. We keep payment records to track charges and refunds. We use email records to check reported delivery and work out cancellation deadlines. We send no marketing emails.

**Who else handles it for us.**

Cloudflare runs this website for us. It receives details such as your internet address, the page requested, the time and technical information about your browser. We can see some security and visit records for up to [HOSTING DAYS] days. Cloudflare keeps other records separately. How long depends on what the records are needed for, security risks, whether less information would do and any legal requirements. Its agreement with us also limits how long it can keep information it processes for us. Read Cloudflare’s privacy policy .

Cloudflare may handle information in the EU, the United States and other countries. The UK recognises the EU’s data protection arrangements. For covered transfers to Cloudflare in the US, we rely on the UK Extension to the EU-US Data Privacy Framework. Where that protection does not apply, we use approved contract terms with the UK Addendum and any further safeguards needed. You can ask us for a copy.

- Supabase stores our account database in London and handles sign-in. It keeps operational logs in the EU. Its support teams may access information from other countries, including the United States and Singapore. We use approved contract terms with the UK Addendum where required. Deleting your KeepWise account removes its active records. Older copies may remain in protected backups for up to [BACKUP DAYS] days, and in security logs for up to [LOG DAYS] days.
- Resend sends our sign-in and automatic emails. It receives your email address, the message and delivery information. It stores these in the United States. On our plan, it keeps sent emails and delivery logs for [EMAIL DAYS] days. Backup copies can remain for a further seven days. We use approved contract terms with the UK Addendum to protect these transfers.
- Stripe takes payments. [STRIPE WORDS]

**How long we keep it.**

When we delete your account, we also remove Plus interest requests, quiz responses and enquiries matching your account email address. If you schedule deletion, we keep your request until you cancel it or we delete your account after your membership ends and billing is settled.

**Your account**

You can ask us to delete your account at any time. We can also close an account under our terms.

We keep your account while your own membership or a household membership covers you.

Once that cover ends, we delete your account 24 months after the latest of these dates:

- the end of your own membership, including a free year;
- your last sign-in;
- the end of any household membership that covered you.

If you have never had a membership of your own, we use the date you created your account or last signed in, whichever came later. We still wait at least 24 months after any household cover ends.

We keep the date household cover ends. This includes leaving a household, being removed, or the membership ending or being refunded.

**If you asked for a code but never signed in**

We still hold the email address you entered. We remove these unused sign-in records automatically within 30 days of when you last asked for a code.

To ask us to remove your address sooner, email [EMAIL] from an address that is safe for you. We will check who is asking before deleting anything.

**Payment records:** Our policy is to keep payment records for six years from the end of the financial year the payment relates to, to meet UK tax and accounting law, even if you delete your account, and then delete or anonymise them (automatic removal is not running yet). These records include amounts, currency, dates, status, payment provider references and minimal billing event records. Our payment provider also keeps its own payment records under its legal obligations.

**If you contact us**

We use your email address and message to answer your question and deal with any follow-up or complaint. Please leave out children’s personal details.

We answer ordinary questions because we have a legitimate interest in helping you and improving the service. The law also requires us to deal with data protection complaints and requests to use your rights.

Zoho runs our inbox for us. [INBOX WORDS] We remove ordinary support messages from our inbox within 12 months of the last message, or sooner if appropriate. We keep messages needed for a complaint or legal claim until that matter is settled. Zoho may keep recovery copies for another 30 days after permanent deletion. Backup copies are removed after three months. Zoho keeps email delivery logs for six months.

If someone tells us about you in a message, we may receive your contact details or information about their concern. We use only what we need to deal with it.

**Who we share it with**

The companies we name, and suppliers they authorise, help us provide this service. They handle information for us under written agreements. Some also have legal duties of their own.

We may give necessary information to the police, emergency services or safeguarding authorities when the law requires it or when this is necessary to protect a child or someone at risk. We share only what is needed. Our inbox is not an emergency service. How long we keep safeguarding records depends on any continuing risk, the need for follow-up, any investigation or legal claim and any legal duty to keep them. We review these records and delete them when we no longer need them for those reasons.

When the law requires it, that is our legal basis. Otherwise, we may rely on a recognised legitimate interest when sharing information is necessary to safeguard a child or an adult at risk. You can object to this use. Where sharing is necessary to protect someone’s life, we may rely on a separate legal basis called vital interests.

You can ask us for copies of the safeguards we use when information goes abroad. Email [EMAIL].

**Your right to object**

You can object to any use of your information based on our legitimate interests. Tell us how it affects you so we can consider your circumstances. Email [EMAIL].

**Your rights.**

You can ask to see, correct or delete what we hold or restrict how we use it. You can ask for a portable copy of information you gave us when we process it automatically on the basis of consent or a contract. Your account page lets you download your email address and purchase details. Email [EMAIL].

Where we use your information with your permission, you can withdraw it at any time. This does not affect anything we lawfully did before you withdrew it.

You can complain to us by email or post. We will acknowledge your complaint within 30 days, investigate without unnecessary delay, keep you informed of progress and tell you the outcome. You can also complain to the ICO, the UK’s data protection regulator, at ico.org.uk/make-a-complaint .

**For children: the family course and the guides.**

This part is written for you. You can use the family course and the guides without giving us your name. Accounts are for adults.

When you open a page, our website gets the page address, the time and a number your internet connection uses. Cloudflare helps us send the page and stop attacks. We can see some records for up to [HOSTING DAYS] days. Cloudflare may keep other records for longer and may use computers outside the UK.

Someone using this device might see which pages you visited. An adult can also save things about your phone and apps on this device. We cannot read their saved answers.

You can ask what we know about you. You can ask us to correct it, delete it or stop using it. You can complain to us too. You can do this yourself or ask somebody you trust to help. If you email us, we will see your email address and message. Use an email account only you can open. Someone who can read your emails could see your message and our reply. If the law says we must, or we need to protect someone, we may tell the police, emergency services or people whose job is to look after children and adults at risk. We share only what they need to know. We cannot give emergency help by email. Our email address is [EMAIL].

You can also ask the ICO for help at ico.org.uk.

- We don't ask for your name, school, photos or messages to play a session.
- When you play a session, your answers stay on the screen. They are gone when you close the page. We don't save them or send them anywhere.
- If you press "Mark session finished on this device", this device remembers which sessions are done and on what day. Nothing else. "Forget progress on this device" wipes it.
- You can leave the certificate blank. If you type names, they stay on this page. We don't keep them or send them anywhere. Anyone with access to the PDF or printer may see them.
- Read aloud only uses a voice that is built into your device. If your device doesn't have one, the button is hidden.

If somebody at home worries you, you can tell a teacher or another adult you trust outside your home. You can call Childline free on 0800 1111. A call may show in your phone’s history. If someone checks your phone, use a safer phone if you can. If you are in danger now, call 999.

**Changes to this notice.**

We will update this notice before we change how we use information. If we plan to use information we already have for a new purpose, we will tell the people affected beforehand in an appropriate way. Where we need fresh permission, we will ask for it first.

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
