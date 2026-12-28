# Public help pages: changes held for approval (20 Dec 2026, revised after Astra rounds 5, 6 and 7)

## URGENT for Ben (21 Dec 2026): the live help pages give advice the course now says is wrong

Astra round 7 (blocker 8) found that the public help pages, as they stand on `ultimate`, conflict with the course. These pages are public whether or not the course opens. I could not confirm what production shows: this workspace can't reach keepwise.uk or the preview site. Everything below is quoted from the `ultimate` files.

**What is wrong, page by page**

| Page | Exact current wording | What's wrong | What it should say (short) |
| --- | --- | --- | --- |
| /emergency, scam card | "Report Fraud (formerly Action Fraud) · 0300 123 2040" comes **before** "If money moved through a bank account, contact the bank immediately." | Reporting is listed before the bank, and the bank time matters most. | Bank first. Then report. |
| /emergency and offline, scam card | "If money moved through a bank account, contact the bank immediately." | Too narrow. It misses a payment you approved that hasn't left yet, a bank code read out, a bank login or card details given, and someone who can see the bank screen. | "Sent money, approved a payment, or shared a bank login, bank code or card details? Call your bank or card provider now on the number on your card or statement, even if nothing has left the account." |
| /emergency and offline, grooming card | "CEOP is for online child sexual abuse and grooming — for bullying, fake accounts or hacking, use the platform and Report Harmful Content (below)." | Report Harmful Content does not take hacked accounts. A hacked account needs the service's own recovery. | "For a hacked account, use the service's own account recovery on a different trusted device. Report a separate fake profile as impersonation." |
| /emergency and offline, harmful content card | "Bullying, fake accounts, hacking, or harmful material." | Same problem: groups hacking with a service that excludes it. | Remove "hacking". Add a recovery line. |
| /emergency and offline, grooming card | "An adult contacting a child sexually…" | Misses peers and people the child knows. | "It could be someone your age or someone you know. Stop replying, don't meet them and tell an adult you trust now." |
| /emergency and offline, image card | "…helps under-18s get an image removed or pre-emptively blocked." | Overstates what Report Remove says it does. On the offline page the handling warning sits in a different card. | "Report Remove can help if your image is online or you're worried it might be shared." Put "Don't save, copy or forward the image" on this card too. |
| /first-hour, step 1 | "If you let someone control your computer or phone, turn off its Wi-Fi or mobile data now." | Right action, but it misses someone who can only **see** the screen, and it comes after other steps on a page people skim. | "Can someone see or control your screen? Disconnect that device from the internet now. Borrow another phone or get help in person." First. |
| /first-hour, step 2 | "Call the number on the back of your card, or call 159." "159 … covers most UK current accounts. Scammers can't fake it." | 159 only works if your bank **and** phone provider take part, and charges vary. "Scammers can't fake it" is an absolute we can't support. The line check comes after the call. | "Hang up. Use another phone if you can. If this phone is trusted and it's the only one, ring someone you know first to check the line is clear." Then the card number. Then "You can dial 159 yourself if your bank and phone provider take part. Charges vary. 159 won't call you." |
| /first-hour, step 3 | "If you gave a password or a code, change it now, starting with your email." | A one-time code is already spent: changing it does nothing. The account needs recovery on a different trusted device. | "Gave a password or sign-in code? On a different trusted device, start the service's own account recovery now. Secure your email first." |
| /first-hour, step 3 | "If you gave card details, freeze the card in your banking app…" | The banking app may be on the compromised phone. | "Gave card details? Call the bank on the number on your card from another phone and ask them to block it." |

**What Ben needs to decide (one card)**

1. Approve an urgent public fix using the wording in the cards below (Card 1 and First-hour steps 1 to 3), shipped as its own small PR, separate from the course. A human editor still signs off the 999 lines first.
2. Or leave the pages as they are until the full proposal is approved.

Astra's advice: if the wrong wording is live, correct it the same UK day, add a dated correction note, and update the offline app copy at the same time.

---


/first-hour, /emergency and the offline app page (mobile/www/emergency.html) are public. Families can reach them while the course is closed. PR 349 does not change these three files. They match `ultimate` exactly (Astra round 5, note 20). CLM-900 to CLM-907 and CLM-971 match the supplied approved `ultimate` records. These approvals cover only their unchanged wording and surfaces. This proposal has no release approval. Nothing below is live.

Astra round 5 found that the restored public wording conflicts with the course in four places:

1. The scam card puts the fraud report before the bank.
2. It misses a payment that is approved but not yet taken, and exposed bank logins.
3. It sends hacked accounts to Report Harmful Content, which excludes them.
4. /first-hour says "move money to keep it safe" and tells people to freeze a card in an app on a device that may be compromised.

Until this proposal goes live, the course's own Help now box holds the full recovery order.

## Release conditions

This proposal goes live only when all of these are done:

1. Each exact sentence is registered against each page it appears on.
2. Ben approves it on a card.
3. A human editor signs off every 999 line and every sexual-harm line (G2).
4. The public render is compared with the approved wording on the web page and the offline page.
5. Base approvals on `ultimate` (CLM-900 to 907 and 971) are kept for wording that is unchanged. They are never carried over to changed text or to another page.

The emergency page keeps "Last checked 3 July 2026" until that comparison is done.

Each quoted block below is the proposed replacement for the card or step named. It is draft copy, not final: it still needs registration, Ben's approval, the editor's sign-off and a render comparison (round 7, finding 23).

## /emergency and the offline app page (same order on both)

### Card 1 (new, first): A scam, fraud or money lost

> Can someone see or control your screen? Disconnect that device from the internet now and keep it offline. Borrow another phone or get help in person.
>
> On a call? Hang up. Use another phone if you can. If this phone is trusted and it's the only one, ring someone you know first to check the line is clear.
>
> Sent money, approved a payment, or shared a bank login, bank code or card details? Could someone see your bank screen? Call your bank or payment provider now on the number on your card or statement, even if nothing has left the account. Ask them to stop the payment and block any card at risk. Don't wait for a scan.
>
> You can also dial 159 yourself if your bank and phone provider take part. Charges vary. 159 won't call you.
>
> Paid with cash, crypto or a gift card? Tell the provider or seller now. For a gift card, contact the brand too and keep the card and receipt.
>
> Shared a password or sign-in code for something else? Tell school or work IT now if it's their login. Otherwise use a different trusted device to start the service's own account recovery now.
>
> Only opened a link? Close it. If you entered nothing, downloaded nothing and installed nothing, watch for unusual activity. Leave any downloaded file closed.
>
> If someone is in danger, call 999. For a crime happening now, contact local police straight away. If it isn't an emergency, call 101. Don't wait for an online report.
>
> To report a fraud afterwards: if you live in Scotland or it happened there, call Police Scotland on 101. Otherwise report it to Report Fraud at reportfraud.police.uk or on 0300 123 2040. You can ask someone you trust to help.
>
> What to do in the first hour after a scam (link to /first-hour).

This replaces the restored card, which put the fraud report first and said "If money moved through a bank account, contact the bank immediately". Disconnection now comes before the line check (round 7, finding 9).

### Card 2: Sextortion or blackmail in progress

> This isn't your fault. Stop contact. Don't meet, pay or send more. Tell a trusted adult now. If they can't help, tell another or call Childline on 0800 1111.
>
> If anyone is in immediate danger or someone is threatening violence, call 999 now. Otherwise contact police now on 101. You can report the threat even if you have never seen the image.
>
> Already paid? Don't pay again. Contact your bank or payment provider now using the number on your card or statement.
>
> Without opening the image, note the username, date and any link you already have, if you can. Keep the messages where they are. Report the account and any post in the app, then block it. Don't wait to get help.
>
> Don't open, save, screenshot or forward a sexual image of a child, or ask them to send it. Adults, never ask a child for a copy.
>
> Under 18 now? Use Childline Report Remove (childline.org.uk/report-remove). Adults can report an existing link to the IWF (report.iwf.org.uk). Under 18 in the image but older now? Take It Down can help on participating services if the file is already on the original device. Don't download it or ask for a copy.
>
> Image taken at 18 or over? If it's your image and you have the file, check StopNCII for participating services. For advice, contact the UK Revenge Porn Helpline.
>
> For online child sexual abuse or grooming, you can report to CEOP. If you've already told police or children's social care, you don't need to report the same concern to CEOP again.

The removal routes now sit on this card as well as the image card, so a child who lands here doesn't have to find them (round 7, finding 10).

### Card 3: A nude or sexual image of an under-18, shared or threatened

> Including fake or AI-generated "nudify" images.
>
> You haven't done anything to deserve this. Tell an adult you trust now. If they can't help, tell another or call Childline on 0800 1111.
>
> Threats or pressure? Stop contact. Don't meet, pay or send more. If anyone is in immediate danger call 999, otherwise call police on 101. Report the account and any post in the app, then block it. Note the username, date and any link first if you can, without opening the image.
>
> Under 18 now? Report Remove can help if your image is online or you're worried it might be shared. It includes AI fakes. Sign in or create a Childline account and check your locker for updates. You can report a link, and you can ask for help without ID. It can't remove copies on someone's phone or in encrypted chats.
>
> Under 18 in the image but older now? Take It Down can help on participating services if the file is already on the original device. Never download or ask for a copy.
>
> Adults, don't ask to see the image or make, save or pass on a copy. Keep the username, dates and any link you already have. Don't go looking for it. Adults can report an existing link to the IWF (report.iwf.org.uk). The young person can use Report Remove.
>
> Image taken at 18 or over? If it's your image and you have the file, check StopNCII for participating services. For advice, contact the UK Revenge Porn Helpline.

The handling warning is on this card itself, including on the offline page, and the 18+ routes are split by age in the image (round 7, finding 10). This replaces "pre-emptively blocked", which Childline's page does not state.

### Card 4: Suspected grooming

> Someone may be building your trust to pressure you into sexual activity or something illegal. It could be someone your age or someone you know. Stop replying, don't meet them and tell an adult you trust now.
>
> If a child is in immediate danger, call 999 now. If there is no immediate danger, call police on 101.
>
> Report the account in the app and block it. If the first adult can't help, tell another or call Childline on 0800 1111.
>
> Report sexual abuse or sexual grooming of a child online to CEOP (ceop.police.uk/ceop-reporting), even if the person used a fake account. For other suspected exploitation, contact police or children's services. If police or children's social care already know, you don't need to report it again to CEOP.
>
> Ordinary bullying, fake profiles or hacking without that abuse go to the next card.

### Card 5: An account, a fake profile or harmful content

> If someone got into your real account, get it back through the service's own account recovery now, from a different device you trust. Secure your email first if it's at risk.
>
> For a separate profile pretending to be you, report impersonation on the platform.
>
> Threats, blackmail or suspected abuse? Get police help now. For a sexual image of an under-18, go to the image card. Don't copy or forward a child's sexual image.
>
> For other harmful posts, report the post or account in the app first. Keep the direct link to the exact post or profile, the username, date and the platform's reply. Block unwanted contact.
>
> At least 48 hours after reporting, check whether Report Harmful Content (reportharmfulcontent.com) covers the harm and the service. Send the link and full reply if you have one. Under 13? Ask a parent or guardian to submit. A reply may not come.

This covers anyone with a harmful post, not only impersonation or bullying, and never makes the 48-hour review the first response to danger (round 7, finding 11).

### Card 6: Your child is distressed, or at risk of self-harm

Keep the restored 999, GP and mental health wording. Replace the contact lines with:

> Under 19? Call Childline free on 0800 1111 any time.
>
> Text SHOUT to 85258 any time. You can also call Samaritans free on 116 123.

### Card 7: A concern connected to school

Keep the restored wording, including the Gateway team line for Northern Ireland. Add "If your concern is about school staff, you can go straight to police or children's services." Change the last sentence to "Report sexual abuse or sexual grooming of a child online to CEOP. If police or children's social care already know, you don't need to report it again to CEOP."

### Card 8: Worried about a child in general

> Call the NSPCC Helpline on 0808 800 5000, Monday to Friday, 10am to 4pm. Email help@nspcc.org.uk only between 11am and 4pm daily. Emails sent outside those hours won't arrive.
>
> If help can't wait, contact police or local children's services now. In Northern Ireland, contact your local Health and Social Care Trust's Gateway team.

### Card 9 (new): Reporting an ordinary scam message

> Forward only ordinary scam messages. Never forward a private picture of someone, even to report it.
>
> - A suspicious text: forward it free to 7726.
> - A suspicious call to a mobile: text the caller's number to 7726.
> - A suspicious email: forward it to report@phishing.gov.uk.
> - A suspicious website: report it on the NCSC's form (ncsc.gov.uk/section/about-this-website/report-scam-website).
> - Contact inside an app or game: report the account in the app.
>
> These don't replace contacting your bank or the police.

## /first-hour

### Step 1: Stop all contact

> Can someone see or control your screen? Disconnect that device from the internet now and keep it offline. Borrow a phone or get help in person.
>
> Hang up. Don't reply, move money or use redial.
>
> - Don't argue or tell them you know. Just stop.
> - If someone calls back claiming to be your bank, the police or a lawyer, hang up. Don't transfer money to another account because a caller says yours is at risk. Check with your bank yourself.
> - On a work device? Tell work IT now, before you change anything on it.

This replaces "Real ones will never ask you to move money to keep it safe", which uses a barred word and states an absolute the evidence doesn't support.

### Step 2: Call your bank

> Use another phone if you can. If this phone is trusted and it's the only one, ring someone you know first to check the line is clear. Then call your bank straight away using the number on your card or statement.
>
> You can also dial 159 yourself if your bank and phone provider take part. Charges vary. 159 won't call you.
>
> - Sent money, approved a payment, or shared a bank login, bank code or card details? Call even if nothing has left the account.
> - Ask the bank to try to stop or recall the payment, block any card at risk, and check for other payments or new payees.
> - Write down the date, the time, who you spoke to and any reference number.
> - Paid by card on a website? Call your card provider in the same way.

This removes "freeze the card in your banking app", which could be on a compromised device. The line check now applies only to a trusted phone (round 7, finding 9).

### Step 3: Secure your accounts

> Shared a sign-in code or password? Use a different trusted device to start the service's account recovery now. Tell school or work IT about their logins.
>
> - From that device, secure your email first. Remove any filters or forwarding rules you didn't set. Check the recovery phone and email.
> - Change affected and reused passwords, using a different one for each account.
> - Sign out other sessions, switch on two-step verification and warn contacts another way. Check purchases and linked bank cards.
> - Only opened a link? Close it. If you entered nothing, downloaded nothing and installed nothing, watch for unusual activity. Leave any downloaded file closed.
> - If you installed an app because someone asked you to, remove it. Don't use online banking on that device until it has been checked. On a phone, contact your mobile provider. On a work device, tell IT now.

This replaces "If you gave a password or a code, change it now", which gives no workable action for a code that has already been used.

### Step 5: Report it

> For a crime happening now, contact local police straight away. If it isn't an emergency, call 101. Don't wait for an online report.
>
> If you live in Scotland or it happened there, call Police Scotland on 101. Otherwise report it to Report Fraud at reportfraud.police.uk or on 0300 123 2040. You can ask someone you trust to help.

Then the ordinary scam message list from card 9 above.

### Introduction, step 6 and the "Something else happened?" panel

- **Introduction (/first-hour).** Remove "Most take a few minutes". Leave the £576.4 million figure out of the urgent introduction (round 7, finding 23).
- **/emergency.** Replace "Everything here is free, and always will be." with "This KeepWise page is free to read. Call charges vary."
- **Step 6, a bank transfer.** Add "Tell your bank straight away. For eligible UK Faster Payments or CHAPS transfers made from 7 October 2024, claim within 13 months of the last payment." Keep the £85,000 limit, the possible £100 deduction, the complaint route and the conditional credit-card wording. For vulnerability: "Tell your bank if your circumstances made it harder to spot or resist this scam. If the vulnerability rules apply, the bank can't deduct the excess or refuse on gross-negligence grounds." Where the retained paragraph says "Neither applies" after describing refusals in general, rewrite it to name the two exceptions it means (round 7, finding 23).
- **Cash, crypto and gift cards.** "Tell the provider or seller now. For gift cards contact the brand too and keep the card and receipt."
- **An account has been hacked.** Add "Use another device you trust" and a link to step 3.
- **A phone is lost or stolen.** "Phone lost or stolen? Tell your network and any linked banks or payment providers straight away. From another trusted device, lock it if you can and change passwords for email, banking and other sensitive accounts." Keep SIM blocking. "If it was stolen, report it to the police on 101, or 999 if it's happening now. Don't go after the phone yourself."
- **A private or intimate image.** "If you were under 18 in the image, use the under-18 image routes on the emergency page even if you're older now. Use StopNCII only for images of you aged 18 or over."

Steps 4 and 7 keep their restored wording.

## Directory checked on 20 Dec 2026

- **CEOP:** for online child sexual abuse and grooming. It does not handle ordinary bullying, fake profiles or hacking without that abuse. A concern already reported to police or children's social care doesn't need a second report.
- **Report Remove:** run by Childline and the IWF for under-18s, including AI fakes. It needs a Childline account, and updates arrive in the locker. It can't remove copies on devices or in encrypted chats. Holiday note, kept out of evergreen wording and rechecked before reuse: "You can submit during the advertised 24 December to 4 January closure. Reviews resume after the IWF reopens." 
- **Take It Down:** run by NCMEC. For images taken under 18 where the file is already on the original device, even if the person is now an adult. It works only on participating services.
- **IWF:** adults can report a link at report.iwf.org.uk.
- **StopNCII:** only for intimate images of someone aged 18 or over when the image was taken.
- **Revenge Porn Helpline:** for adults in the UK.
- **Report Fraud:** 0300 123 2040, for England, Wales and Northern Ireland. In Scotland, or if it happened there, use Police Scotland on 101. It replaced Action Fraud. Police.uk's reporting entry offers an under-18 branch, but its final routing hasn't been checked, so we don't impose an adult-only rule.
- **Report Harmful Content:** a reduced service since April 2025. Keep the direct link to the post, username, date and full platform response, and send them only to the right reporting service. It covers eight harm types, and hacked accounts are not one of them. It needs a report to the platform first and at least 48 hours to pass. Under-13s need a parent or guardian to submit.
- **Childline:** 0800 1111, free and open 24/7, for under-19s.
- **NSPCC Helpline:** 0808 800 5000, Monday to Friday 10am to 4pm. Email help@nspcc.org.uk between 11am and 4pm daily only. Emails sent outside those hours don't arrive.
- **Samaritans:** 116 123, free and open 24/7.
- **Shout:** text SHOUT to 85258, open 24/7.
- **Police:** 999 for emergencies, 101 otherwise.
- **NCA and CEOP sextortion advice:** don't pay, and it is not your fault.
- **GOV.UK nudes guidance:** never view, copy or save the image.
- **nidirect:** in Northern Ireland, report child-protection concerns to the Gateway team at your local Health and Social Care Trust.
- **7726, report@phishing.gov.uk and the NCSC website form:** for ordinary scam texts, calls, emails and websites only. They don't replace contacting your bank or the police.
