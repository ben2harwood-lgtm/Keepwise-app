# Children's privacy assessment for the 3 January 2027 opening

**Draft until Ben signs it.** Not legal advice. This replaces the 16 December draft ([KW152](KW152-childrens-privacy-assessment-DRAFT.md)), which described an older build. It covers the build at `a405b63d` with the privacy, terms and deletion changes that follow it on this branch. If a later build changes anything in section 2, read section 8 before opening.

It answers the outside check A16 (J01-13 and answer 5) and follows the seven steps in the ICO's Children's Code.

There are two separate decisions. **Part A** is the free site, which nobody signs in to. **Part B** is sign-in for adults. Part A can open without Part B.

## 1. Why we need one

KeepWise is written for parents and carers in the UK. Children will read it too: some guides concern them directly, links are shared, and the emergency pages may be opened by a frightened child. So the Children's Code applies even though the site is free, has no adverts and gives children no accounts.

We don't know which visitors are children, and we don't try to find out. Checking ages would mean collecting more about everyone, only to let people read. Instead, every visitor gets the settings a child should have.

## 2. What the site does

### Part A: the free site

| What | What is involved | Who can see it | How long |
| --- | --- | --- | --- |
| Opening any page | Internet address, page address and time | Cloudflare, which runs the site. We can see some security and visit records | Not proved yet. The figure we publish will be the one seen on our own Cloudflare account for each kind of record. Cloudflare's guide gives at least 31 days for some of them, not a maximum. It keeps its own records for longer in some cases |
| First-phone questions and plan | Age band, the child's phone, the parent's phone, chosen apps. No name, birthday or school | Only this browser. We never receive it | The open tab. **When we open on 3 January nothing is kept:** the "Keep my answers on this device" box is switched off, so the answers go when the tab is reloaded or closed. If we switch it on later and someone ticks it, they stay with no end date, until that person unticks the box, chooses "Clear my answers from this device", replaces them or clears the site's data. Safari can remove them sooner. We checked this in the code. It is storage the person asks for, so it needs no separate consent |
| First-phone answers file, if someone downloads it | The four answers | Anyone who has the file | Until deleted |
| Callback card | Names and phone numbers of trusted people. It tells people not to type the code word | Only this page and any printout | Until the page closes. Printouts last |
| Guide reminders | A calendar file with the guide's name | Whoever can see the calendar | Until removed there |
| Emergency and first-hour pages | Links, numbers and steps. No form | Anyone who sees the screen, browser history or call log | Browser history |
| Email to hello@keepwise.uk | The address and whatever the person writes. A safeguarding message can hold what a child says about abuse | Ben, the named stand-in while they cover for Ben, and Zoho, which runs the inbox | Within 12 months of the last message. Zoho then keeps recovery copies for 30 days and backups for three months. Safeguarding messages have their own rule |

A page address can hint at a worry, such as a page about blackmail. We treat that as sensitive, although it carries no name.

### Part B: sign-in, on top of Part A

| What | What is involved | Who can see it | How long |
| --- | --- | --- | --- |
| Adult account | Email address, dates created and last used. The adult ticks that they are an adult | Us, Supabase, and Resend for the email | Until deleted, or 24 months after the last use or cover ends. Unused addresses go after 30 days |
| Household map | For each child, by number and never by name: age band, devices, apps, AI tools, phone times, school rules, spending rules, two homes, who helps with their account | Only this browser. We never receive it | Until cleared. No time limit |
| Member tools and progress | Ticks, dates, choices, spending amounts, practice answers | Only this browser | Until cleared |
| "Something's happened" | Which kind of problem, dates, ticks and reference numbers, only if the adult chooses to save | Only this browser | 30 days after finishing, or 12 months after the last change, at the next visit |
| Backup file | First-phone answers, household map, member tool choices and ticks. Not "Something's happened" records or course progress | It is scrambled, and opens only for someone signed in to the same account. Printouts and calendar files are not scrambled | Until deleted |
| Free year | When the invitation was issued and used, start and end dates, any early end and reminders | Us and Supabase | At the latest 24 months after the free year ends. Unused invitations go within 60 days of expiring |
| Sign-in cookies, and an account reference in the browser | Keep an adult signed in, and keep one adult's plans apart from another's | This browser, and us when it contacts the site | Up to an hour, or 30 days if the adult ticks "Keep me signed in". The reference stays until sign-out |
| Emails we send | Address, message and delivery record | Us and Resend | 30 days at Resend, then seven days of backups. Our delivery record goes with the account |
| Resend's list of addresses it can't send to | An email address, and why an email to it failed or was refused | Us and Resend | Resend has no set end date for it. We remove an address when the person asks and whenever an account is deleted. The entry is found by its own id during the deletion, and removed then or at the next monthly clear-out |
| Deletion receipt | A coded receipt and the time | Us and Supabase | Up to two days after deletion |
| Founding Family feedback and quotes | What an adult writes. We ask them to leave children's details out | Us and Zoho | 24 months after the free year ends |

Cloudflare and Resend may handle information in the United States, and Supabase's support staff can be in other countries. The privacy notice names the protections. Where Zoho keeps our inbox is not yet proved.

### Closed on 3 January, and not covered by this assessment

Household sharing, the course, the academy, the family pact, the school challenge, the scam checker, screenshots, visitor counting, reminder emails, buying, and the phone apps. Each needs its own look first.

## 3. Who we have asked

**Nobody outside yet.** No child or parent has been asked about privacy, because contacting families needs Ben's yes and none has been approached. Asking a charity that speaks for vulnerable children would take longer than we have before 3 January, for a site that asks children for nothing. We think that is out of proportion now, and right before anything made for children opens. Our reasons for opening without it:

- the site gives children no account and asks them for nothing, though anyone can use the first-phone questions
- the choices that matter are already the most private ones
- the children's part of the notice was rewritten after an outside check by an AI model (Astra), which isn't the same as asking children.

What we will do instead of leaving it out: before the course or any activity for children opens, ask at least five parents and three children aged about 10 to 15, with a parent's permission, to read the children's part of the notice and tell us in their own words what it means. We will change it where they get it wrong, and record what they said here without names.

We have no data protection officer. We are a very small company and don't watch people regularly on a large scale, so we don't think the law requires one.

## 4. Is it necessary and fair?

- **Reason in law.** Running and protecting the site, and answering messages, are our legitimate interests. An adult's account is part of our agreement with them. The reasons, weighed with children in mind, are in [how we handle people's information](PRIVACY_PROCEDURES.md).
- **Sensitive details.** We don't ask for health or other sensitive details. We use the safeguarding condition only where necessary to protect a child or a qualifying adult at risk, necessary for substantial public interest, and consent cannot be given, cannot reasonably be obtained or would undermine protection. We record the reason. The required policy document is the section "Someone may be in danger" in [how we handle people's information](PRIVACY_PROCEDURES.md). It covers each data protection principle, with how we separate what someone told us from what is known, correct mistakes and limit who can open a record. An adult qualifies where we have reasonable cause to suspect that they need care and support, that they are experiencing or at risk of neglect or harm, and that they can't protect themselves because of those needs. We act on that suspicion and don't wait for proof. The condition is Schedule 1, paragraph 18 of the Data Protection Act 2018. If sensitive details are needed for a legal claim, we rely on the legal claims condition. Otherwise we delete them, or obtain explicit consent before using them. Information about someone who may have committed an offence follows the same paragraph and goes only to the police or children's services.
- **Extra care for children.** The law asks online services likely to be used by children to think about their higher need for protection when a service is designed. Sections 5 and 6 do that. Younger children may not understand what a device remembers. Older children may deliberately seek help without someone at home knowing. We assess the danger to children whose devices are monitored separately, as risks 1a and 1b.
- **Why it is needed.** No page can be delivered without an internet address. First-phone answers, the callback card and guide reminders stay with the reader. Emails reach us, and Cloudflare keeps records of visits. Part B needs an email address to sign an adult in.
- **Less would not work.** In Part B the household plan saves by itself, because it is built over many visits and a parent who lost it each time could not use it. The notice says so before sign-in and on the page. We considered keeping household plans on our servers, so they could be recovered. We chose not to, because we would then hold information about children. The cost is that a lost phone can mean a lost plan. The site says so.
- **Not used for anything else.** No adverts, no profiles, no selling, no automatic decisions about anyone, no location and no training of AI models with visitors' information.

## 5. The fifteen standards

| Standard | How the opening build meets it | Gap |
| --- | --- | --- |
| 1. Best interests of the child | Guides put a child's safety first and send urgent worries to real services | Help for abuse at home, with its button to leave quickly, won't be there on 3 January (risk 1a). The other emergency words in section 7 must be in |
| 2. This assessment | This page | Ben's signature |
| 3. Right for their age | Everyone gets the most private version. No age check | We can't tell who is a child. Accepted |
| 4. Clear explanations | A short children's part in the privacy notice, with Childline and 999 | Not yet tried with children |
| 5. No harmful use | No adverts, streaks, rewards or endless feeds | None known |
| 6. Keep our own promises | Unapproved words and unproved facts keep the notice in Draft | Five company facts still to prove |
| 7. Private by default | Nothing saved unless an adult ticks the box in Part A. In Part B, plans save in the browser because that is what the tool is for | Shared devices, risks 1 and 1a |
| 8. Collect little | Age bands, numbered children, no names | Free writing in emails, risk 4 |
| 9. Don't share | Only the companies that run the site and email. Others only for the law or safety | None known |
| 10. Location | Never asked for or used by us. An internet address can suggest a rough area to Cloudflare | None known |
| 11. Parental controls | Some guides tell parents to explain any monitoring to their child. KeepWise itself monitors nobody | None known |
| 12. Profiling | None | None |
| 13. No nudging | In Part A, saving is off until ticked, and the box says what it does. In Part B, the household plan saves by itself | None known |
| 14. Toys and devices | Not a connected device | Doesn't apply |
| 15. Tools to use their rights | A child can email us themselves, or ask someone they trust. Complaints are confirmed within 30 days | Someone has to run the inbox |

## 6. Risks

"Left over" is what remains after the steps we have taken. We rate chance and harm separately. Serious harm that is reasonably likely counts as high, and we would have to ask the ICO before going ahead.

| # | What could go wrong for a child | Part | Chance and harm before | What we do | Left over |
| --- | --- | --- | --- | --- | --- |
| 1 | Someone at home opens a plan saved on a shared device | A and B | Medium, moderate | In Part A nothing is saved when we open. The box that keeps four answers, with no names, is switched off, and works only for someone who ticks it if we switch it on later. In Part B, plans save without a tick and hold numbered children, not names. Signing out normally clears the account's plans in that browser. If the sign-in just runs out, they stay there, hidden but not deleted | **Part A: low. Part B: medium**, because plans save by themselves and can stay after a sign-in runs out |
| 1a | A child whose phone is watched, or who lives with someone controlling or abusive, is found out through their browser history, a call log or a saved "Something's happened" record | A and B | Medium, very serious | Beside sensitive help we say, before anything else on the page: "If you're in immediate danger, call 999. Someone who checks this device may see pages you visit or calls you make. If you can, use a device they can't check. If you're under 19, you can call Childline free on 0800 1111, day or night." It must show even when the page is reached directly. The children's part of the notice says the same. We don't tell a child to delete history, because someone controlling may notice. Opening a page directly is a separate risk, 1b. Links to other sites pass on only our address. Help for abuse at home, with a button to leave quickly, stays hidden until its way out is reliable. In Part B a problem is saved only if the adult chooses | **Medium.** The harm would be very serious. We think it is unlikely that our pages are what gives a child away, because the same is true of every website, the warning comes first, and we add no record of our own on the free site. We accept it because the alternative is that the child finds no route to 999 or Childline here. If the warning isn't live, this risk is high and Part A doesn't open |
| 1b | The same child opens a guide directly, from a search or a link, and its name is in the browser history before they can read the warning | A and B | Medium, very serious | The warning can't undo this, so we don't count it here. What helps is that the address and the tab title say little. /guides/nudify-apps becomes /guides/ai-photo-apps, called "AI photo apps". /guides/deepfake-of-your-child becomes /guides/picture-help, called "Picture help". The same plain names go into link previews and calendar reminders. /emergency, /first-hour and /topics/online-harms don't say what happened. /guides/cyberbullying names bullying, and is written to parents. No guide with an address or tab title that says a child has been abused, threatened or pictured opens on 3 January | **Medium.** The harm would be very serious. With plain names, the history shows that someone read a family website, or a guide about bullying or an app, and not what happened. A search made to get here still shows in the history, and we can't change that. If either plain name isn't live, those two guides stay closed |
| 2 | Page visits are linked to a child, or show a private worry | A | Low, serious | No request logs of our own, no visitor counting, no adverts, no outside scripts. Links to other sites pass on only our address, not the page | Low, once Cloudflare's own visitor counting is checked as off. Its other hosting figures stay on, and hold no names |
| 3 | A parent's household map identifies a child, or is used to control them | B | Medium, moderate | Numbers and fixed choices, not names. It never leaves the browser. Sharing is closed. Guides ask parents to agree settings with their child | Low to medium |
| 4 | A parent or child writes something very sensitive in an email | A and B | Medium, serious | The notice asks people to leave children's details out and says we aren't an emergency service. Written steps cover danger, safe replies and a 12-month clear-out | **Medium** until the inbox routine has started, then low. Ben is asked to accept it as medium, because it won't have run once by 3 January |
| 5 | A child in danger waits for our reply | A and B | Low, very serious | We say the inbox isn't an emergency service. Every help page puts 999 and real services first | Low |
| 6 | A child signs in by pretending to be an adult | B | Medium, minor | The tick says adults only. The account holds an email address, dates and any free-year record. A free year needs an invitation. We delete a child's account when we learn of it (a new step in the procedures) | Low |
| 7 | Deleting an account warns someone dangerous, or the wrong person asks | B | Low, serious | Written steps ask about safety before anything else, and Ben decides every request that a code can't confirm. They must be rehearsed first (section 7) | Low, once rehearsed |
| 8 | A company we use loses or misuses information | A and B | Low, moderate | Few companies, little information, written agreements, short keeping times. Written steps for a leak, including telling the ICO within 72 hours when the law requires it | Low, once the agreements are checked |
| 8a | A safeguarding email is seen by the wrong person, through a break-in to the inbox, a reply to a shared address, a mistake by us, or a stand-in's access left open. The person it is about, or someone abusive at home, could learn what a child told us | A and B | Low, very serious | A strong password and a second sign-in step. Only Ben opens the folder, or the named stand-in while they cover, and each opening is recorded and the access taken away afterwards. We don't reply to an address someone else may read, we don't quote the message, and we share only by phone or a secure route. The message is kept only as long as the safeguarding rule needs: it is left out of the ordinary 12-month clear-out and has its own monthly review. The leak steps start with the child's safety, without holding up any notice the law requires. If Ben can't be reached within two hours, the briefed stand-in may decide on and report a leak | **Medium.** The harm would be very serious even though we think it is unlikely. We accept it only once the second sign-in step is on, the stand-in is named and briefed or there is none, and the inbox steps have been practised once with a made-up message. If any of these isn't true, this risk is high and Part A doesn't open with the email address shown |
| 9 | Wrong or unclear guidance leads a child to harm, for example by saving a sexual picture as evidence | A | Low, very serious | The emergency page already tells people not to save, send or screenshot these pictures. One older line on the online harms page could be misread, and its correction waits for Ben | Low, only once the corrected line is signed and live |

**Is any high risk left?** We think not, if everything in section 7 for that part is done first. Finishing the list isn't enough on its own. On the day Ben signs, they look at each risk again as it then stands. If any is still high, we don't open that part, and we ask the ICO first, even if every item on the list is done.

## 7. What must be true before opening

**Part A, the free site**

1. The privacy notice and terms are signed by Ben and no longer show Draft, which needs the free-site company facts proved (Cloudflare and Zoho).
2. A real page has been checked for cookies, scripts and what it saves in the browser, with Cloudflare's own visitor counting off. The number of days Cloudflare keeps each kind of record has been seen on our account and matches the notice.
   The warning in risk 1a shows beside sensitive help on /emergency, /first-hour, /topics/online-harms and the guides about bullying, pictures, blackmail and AI companions, including when the page is opened directly. The two guides that gave the most away have their plainer addresses and tab titles, and the old addresses lead to the new ones (risk 1b). If they don't, those two guides stay closed.
3. The corrected emergency and child-safety words are signed and live. This includes the words about pictures of under-18s, and the new line on the online harms page, which still says "keep the evidence" today. New cards stay hidden until signed, but old lines stay on show until their replacements are signed. Help for abuse at home is not on this list. We are choosing to open without it, because a way out that might fail could be worse than none. Until it is ready, the emergency page still gives 999, Childline and the NSPCC, but it has no button to leave quickly.
4. Ben has adopted the inbox steps, with a date for the first monthly clear-out, and either someone named for when Ben is away or a notice on the site that replies will be slower. The inbox has its second sign-in step on, and the safeguarding steps have been practised once with a made-up message (risk 8a).
5. Ben has adopted the steps for a leak of information.
6. Ben has signed this assessment.

**Part B, sign-in, as well as all of Part A**

7. The sign-in, database and email company facts are proved.
8. Automatic deletion is switched on and has worked once on a made-up account.
9. The steps for deleting an account by email have been rehearsed on made-up accounts.
10. Two made-up households have used the same browser, one after the other, and neither saw the other's plan. The same test is repeated after a sign-in has run out, after the browser is closed and opened again, and when switching straight from one account to another.

## 8. When we look again

- Before any of these opens: household sharing, help for abuse at home, the course, the academy, anything else for children, the phone apps, screenshots or the scam checker, visitor counting, reminder emails, or buying.
- When a company we use changes, or a child or parent tells us something was unclear or went wrong.
- In any case by 3 April 2027, and then every year.

## 9. Decision

| | Part A: free site | Part B: sign-in |
| --- | --- | --- |
| Open once its list in section 7 is done? | | |
| Risks left over accepted (Part A: 1a, 1b, 4 and 8a are medium. Part B: 1, 1a, 1b, 4 and 8a) | | |
| Name and date | | |
| Next review | 3 April 2027 | 3 April 2027 |

Sources: the ICO's [Children's Code standard on assessments](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/childrens-code-guidance-and-resources/age-appropriate-design-a-code-of-practice-for-online-services/2-data-protection-impact-assessments/), read 27 December 2026, and UK GDPR articles 25, 35 and 36.
