# Children's privacy assessment for the January 2027 launch

**Draft until Ben signs it.** Not legal advice. This replaces the drafts for a smaller opening on 3 January. Ben decided on 28 December that everything opens together, in full, once the iPhone app is through. So this covers the free site, sign-in, buying, sharing a household plan between adults, the family course, the academy and the phone apps as one launch. If a later build changes anything in section 2, read section 8 before opening.

It answers the outside checks of 25 to 28 December (A16, roll-11, roll-12 and roll-30) and follows the seven steps in the ICO's Children's Code.

There is **one decision**: open everything, or open nothing. The site's own release check refuses to open while any part of the launch, or any correction, is still switched off.

"Where" in the tables below says who can reach a thing: **anyone** on the free site, **adults** who have signed in, or **children** using the family course, which needs no sign-in, or the academy, which opens inside a parent's sign-in.

## 1. Why we need one

KeepWise is written for parents and carers in the UK. Children will read it too: some guides concern them directly, links are shared, and the emergency pages may be opened by a frightened child. The family course and the academy are made for them. So the Children's Code applies even though the site has no adverts and gives children no accounts.

We don't know which visitors are children, and we don't try to find out. Checking ages would mean collecting more about everyone, only to let people read. Instead, every visitor gets the settings a child should have.

## 2. What the site does

### Anyone, without signing in

| What | What is involved | Who can see it | How long |
| --- | --- | --- | --- |
| Opening any page | Internet address, page address and time | Cloudflare, which runs the site. We can see some security and visit records | Cloudflare publishes that visit reports stay visible for **at least** 31 days on our kind of plan, so they may stay longer. How long our own account really shows them must be looked up there before we open (section 7, item 4), and the notice must say that number. Cloudflare keeps some of its own records for longer |
| First-phone questions and plan | Age band, the child's phone, the parent's phone, chosen apps. No name, birthday or school | Only this browser. We never receive it | The open tab, unless someone ticks "Keep my answers on this device". The box is off until ticked. Kept answers have no end date: they stay until that person unticks the box, clears them, replaces them or clears the site's data. Safari can remove them sooner. It is storage the person asks for, so it needs no separate consent |
| First-phone answers file, if someone downloads it | The four answers | Anyone who has the file | Until deleted |
| Callback card | Names and phone numbers of trusted people. It tells people not to type the code word | Only this page and any printout | Until the page closes. Printouts last |
| Guide reminders | A calendar file with the guide's name, which is plain on purpose (risk 1b) | Whoever can see the calendar | Until removed there |
| Emergency and first-hour pages | Links, numbers and steps. No form | Anyone who sees the screen, browser history or call log | Browser history |
| Email to hello@keepwise.uk | The address and whatever the person writes. A safeguarding message can hold what a child says about abuse | Ben, the named stand-in while they cover for Ben, and Zoho, which runs the inbox | Within 12 months of the last message. Each monthly clear-out removes what would reach 12 months before the next one. Zoho then keeps recovery copies for 30 days and backups for three months. Safeguarding messages have their own rule |

A page address can hint at a worry, such as a page about blackmail. We treat that as sensitive, although it carries no name.

### Children using the family course or the academy

| What | What is involved | Who can see it | How long |
| --- | --- | --- | --- |
| Playing a session or lesson | Answers and choices on the screen. No name, school, photo or message is asked for | Anyone who can see the screen. We never receive them | Gone when the page closes |
| "Mark session finished on this device" | Which sessions are done, and the day. Once one is marked, also one place in an unfinished session: the session, the age route and the step number. No answers | Anyone using this browser | Until "Forget progress on this device" is pressed or the browser's data is cleared. The place goes when that session is finished |
| Reading with no connection | In a browser, copies of the free guides someone opened, the guide list and a blank outline of the household plan page. In our app, the course session they are on and the next one. The guides about bullying, sexual pictures and AI companions are left out on purpose, because a copy would show they had been opened. Copies of the other guides do show that (risk 1a) | Anyone who checks the device. We never receive them | Until sign-out in that browser, until we replace them, or until the browser's data is cleared. A child who never signed in has no sign-out to clear them |
| Certificate | A name, only if someone types one | Only this page, and any file or printout | Until the page closes. Files and printouts last |
| Read aloud | A voice already on the device | Anyone who can hear it | Nothing is kept or sent |
| "Mark this activity done" in the academy | Which activity, and the day. Not who did it, no answers and no scores | Anyone using the parent's signed-in browser. We never receive it | Until cleared, or sign-out |

The course and academy rows were checked against the joined code on 28 December, evening. Check them once more if either changes before Ben signs.

### Adults who have signed in

| What | What is involved | Who can see it | How long |
| --- | --- | --- | --- |
| Adult account | Email address, dates created and last used. The adult ticks that they are an adult | Us, Supabase, and Resend for the email | Until deleted, or 24 months after the last use or cover ends. Unused addresses go after 30 days, but see the row on Resend's list below |
| Household map | For each child, by number and never by name: age band, devices, apps, AI tools, phone times, school rules, spending rules, two homes, who helps with their account | Only this browser. We never receive it | Until cleared. No time limit |
| Family check-in ticks | Which steps are ticked and when, and the number or random tag the plan gives each child it covers | Only this browser | We stop using them 30 days after the first tick, and try to delete them at the next visit |
| Member tools and progress | Ticks, dates, choices, spending amounts, practice answers | Only this browser | Until cleared |
| "Something's happened" | Which kind of problem, dates, ticks, choices, reference numbers and a code that links the record to the account, only if the adult chooses to keep it. For a picture of a child we never keep what it shows, or answers about threats | Anyone using this browser may be able to see a record. The dashboard can show a link to carry on, with a date and not the subject. We never receive it | 30 days after finishing, or 12 months after the last change, at the next visit |
| Backup file | First-phone answers, household map, member tool choices and ticks. Not "Something's happened" records or course progress | It is scrambled, and opens only for someone signed in to the same account. Printouts and calendar files are not scrambled | Until deleted |
| Purchase or gift | Amount, dates, renewal choice, refund and Stripe's reference. Card details go to Stripe and never to us | Us, Supabase and Stripe | Payment records are kept for six years after the financial year, for tax law. The rest goes with the account |
| Reminder emails about a paid membership | The adult's address and the renewal date. The law requires them from 1 January 2027 | Us and Resend | As for other emails |
| Free year | When the invitation was issued and used, start and end dates, any early end and reminders | Us and Supabase | At the latest 24 months after the free year ends. Unused invitations go within 60 days of expiring |
| Sign-in cookies, and an account reference in the browser | Keep an adult signed in, and keep one adult's plans apart from another's | This browser, and us when it contacts the site | Up to an hour, or 30 days if the adult ticks "Keep me signed in". The reference stays until sign-out |
| Emails we send | Address, message and delivery record | Us and Resend | 30 days at Resend, then seven days of backups. Our delivery record goes with the account |
| Resend's list of addresses it can't send to | An email address, why it is on the list, when it was added and an id for the entry. If Resend added it automatically, also the id of the email that caused it. An address can also be added by hand, and then there is no email id | Us and Resend | Resend has no set end date for it. We remove an address when the person asks and whenever an account is deleted. The entry is found by its own id during the deletion, and removed then or by a later clean-up. **One gap:** if someone asks for a code and never signs in, their sign-in record goes within 30 days but an entry on this list can stay until they ask. Resend adds one automatically only if an email to them failed for good or was reported as spam. The entry holds what this row lists, and nothing about a child or what they read. We keep it because without it we would go on sending codes to an address that refused them. Anyone can ask us to remove it |
| Fetching a page again | The time this tab fetched a fresh page, after one made for a different account | Only this tab | Until the tab closes |
| Deletion receipt | A coded receipt and the time | Us and Supabase | Up to two days after deletion |
| Founding Family feedback and quotes | What an adult writes. We ask them to leave children's details out | Us and Zoho | 24 months after the free year ends |

Cloudflare and Resend may handle information in the United States, and Supabase's support staff can be in other countries. The privacy notice names the protections. Where Zoho keeps our inbox is not yet proved.

### Sharing a household plan between adults

Sharing is off until an adult turns it on. Up to six adults can share one plan, on up to twelve browsers. The plan is locked in the adult's browser before it is sent, and we can't read it.

| What | What is involved | Who can see it | How long |
| --- | --- | --- | --- |
| The shared plan | The household map, including what it says about the adults, which steps are done and when, check-in dates and a short list of recent steps. For each numbered child: age band and when it was last confirmed, devices, apps and AI tools, account type, who can recover the account and who they check with, phone times and where the phone stays overnight, when the phone was last replaced, school AI and device rules, spending rules, and whether they live across two homes. No names | Every approved adult can see and change all of it, and can approve more adults. We hold only the locked copy | On our server until the last approved browser leaves. On each adult's devices until they remove it. Anything an adult copied or printed stays with them |
| Records about sharing | Which accounts share a household, their browsers, whether each is waiting or approved, and dates. Public keys and locked copies of the household key. Who made each invitation, and who made the recovery code and when. When the plan was made and last changed, how often it and its key have changed, and a count of recent requests | Us and Supabase. Each approved adult sees every other adult's partly hidden email address, browsers, dates and short codes, including someone still waiting to be approved. They also see when the recovery code was made, and whether they or another adult made it | A browser's record goes when it leaves or is removed. The request count goes with the account. An invitation works for 24 hours, and its record goes as the notice says. The recovery code record goes with the code. If the adult who made either has left, the record can still show who made it until the household's key changes. Everything except the request count goes when the household ends |
| A printed recovery code | A code that can add a browser again, used with the account of an adult still in the household | Whoever has the paper | Until a new code is made, or the household's key changes. The key changes at once when someone is removed. When someone leaves, it changes the next time another adult's browser checks. An adult who has left or been removed can't use the code from their own account |

### The iPhone and Android apps

The apps show the same site to an adult who has signed in. On top of the above:

| What | What is involved | Who can see it | How long |
| --- | --- | --- | --- |
| Opening a plan with no connection | A copy of up to three plan pages, a note that a plan is saved, a scrambled account reference, and when it was last checked and opened | Only someone who gets past the device's own lock | Seven days after the last check, or an hour without "Keep me signed in". Signing out in the app stops it at once |
| Reminders on the device | A plain sentence that doesn't say what the worry is | Whoever sees the lock screen | Until it is dismissed or switched off |
| A purchase waiting for approval in the iPhone app | The membership chosen, when it was asked for and two codes that stand for the adult's account. Apple calls this Ask to Buy. No name or email address | The phone, and its backups. Apple also shows the request to the family organiser, or another adult in the Apple family group who approves purchases, with the name of the app and what was asked for | On the phone, until the purchase comes through or the next time the app checks after 24 hours. Apple keeps its own record under its own rules |
| Household lock in the app | The phone checks a face, fingerprint or passcode and tells the app only whether it worked | Only the phone | The lock goes back on when the adult signs out in the app. If the sign-in ran out while the app was closed, it goes back on the next time the app opens |
| Noticing a different adult in the app | While an adult is signed in, a scrambled mark of their account, and the random number that scrambles it. Never the email address or the sign-in itself | Only the phone. It is left out of backups | The mark goes at sign-out, or when the app notices the sign-in has ended. The random number stays until the app is deleted |
| Check-in reminder choice in the app | Monthly, quarterly or off, and the date of the last reminder | Whoever sees the notifications or the widget | Until switched off or the app is deleted. Signing out doesn't change it |
| Which course session to go back to in the app | A session number from 1 to 10. No answers and no name | Anyone using the app on that phone | Until course progress is forgotten, the adult signs out in the app, the app notices the sign-in has ended, or the app is deleted |
| Widget, and the emergency screen | Links and numbers, with no family details | Whoever sees the screen | Nothing is recorded by us. A call shows in the call log |
| The app stores | Apple or Google know that the account holder installed the app | Apple or Google | Under their own rules |

### Not in this launch, and not covered here

The scam checker, screenshots, visitor counting and optional email reminders that need a separate yes. Each needs its own look first.

## 3. Who we have asked

**Nobody outside yet**, because contacting families needs Ben's yes. For this launch that has to change before we open, because it includes things made for children.

Ben has agreed to trials with about ten families once the iPhone app is ready. In them we ask at least five parents and three children aged about 10 to 15, with a parent's permission and the child's own agreement, to read the children's part of the notice and try one session. We ask them to tell us in their own words what we know about them, and what a parent could see. We change what they get wrong, and record here what they said, with no names.

If the trials can't include three children, Ben writes down why and we ask an organisation that speaks for children instead. The words have been checked by an AI model (Astra). That isn't the same as asking children.

We have no data protection officer. We are a very small company and don't watch people regularly on a large scale, so we don't think the law requires one.

## 4. Is it necessary and fair?

- **Reason in law.** Running and protecting the site, and answering messages, are our legitimate interests. An adult's account is part of our agreement with them. The reasons, weighed with children in mind, are in [how we handle people's information](PRIVACY_PROCEDURES.md).
- **Reason in law for a shared plan.** An adult's agreement with us covers that adult. It can't be the reason for using a child's information, or another adult's. For those we rely on **legitimate interests** (UK GDPR Article 6(1)(f)), weighed below. The privacy notice says the same.
  - *Whose interest, and what for:* the adults who look after the same child need to agree on the same rules, and a child is better off when they do. We have an interest in providing that.
  - *Is it necessary?* The other adults' browsers have to fetch the plan from somewhere. Holding a locked copy that we can't read is the least we can do and still offer it. We also hold which accounts share a household, because without that anyone could fetch the locked copy. That record isn't locked: it shows us which adults are linked, but nothing about a child.
  - *Weighed for a child:* a child hasn't chosen this and may not know. They would expect their parents to talk about phone rules, but not a stranger or a parent they are afraid of to read them. So sharing is off until an adult turns it on, the plan has numbers instead of names, no message or location is in it, and the children's part of the notice says other adults may see it and that they can write to us. A child can object, and we would then talk to them about what is safe before doing anything. The danger from a controlling adult is weighed separately, as risk 13. If that danger can't be brought down, the child's interests win and sharing doesn't open.
- **Why every approved adult sees the whole plan.** It is for adults who look after the same children, and its steps cut across children: one router, one set of evening rules, one check-in. An adult who doesn't want somebody to see one child's details shouldn't share with them, and the page says that approved adults see everything.
  - *The less intrusive choice: sharing only chosen parts.* An adult could tick which numbered children, or which parts, each person sees. The plan already numbers the children, so this would not need us to ask who is related to whom or who lives where. It would protect some children better, such as one whose details a step-parent or grandparent has no need to see.
  - *Why it isn't built for launch.* The plan is locked as one piece with one key, so each part would need its own lock and its own list of who can open it. A mistake there could show a child's details to the wrong adult. Adults could also be working from different versions of the rules, which is what sharing is meant to prevent. And it would do little in the hardest case, because an abusive parent would probably be shown their own child. These are reasons for not having it at launch, not proof that it is never needed. Until then the only protection is not to share, and that is weaker.
- **Why any approved adult can let in another, and remove one.** We looked at two other choices. The first is one adult in charge. We decided against it, because in a home where someone controls the others that person would often be the one in charge: they alone would decide who sees the plan and who is put out of it, and nobody could add a grandparent or a helper without them. It would also leave a family with no way in when that adult loses their phone.
  - *The second choice: both parents, or every adult, approve each new person.* This would stop one adult letting in somebody the others would never have agreed to, which is a real protection that we don't have.
  - *Why it isn't built for launch.* It gives every adult a veto. Someone controlling could block a grandparent or helper the other parent needs, or press them to say yes. One lost phone, or one adult who doesn't answer, would stop anyone being added. It can't help with the first person let in, when only one adult is there to agree. And it wouldn't stop an adult who is already in from showing or printing the plan for somebody else.
  - *What our choice costs.* One adult can let in somebody the others don't want, and that person sees every child's details at once. Removing them afterwards can't undo that.
  - *What limits it* is six adults at most, an invitation that lasts 24 hours, a code compared in person or on a call, the list every adult can see, and the fact that any of them can remove a person at once. If the family trials show that adults don't expect this, or that a child's details would reach somebody who shouldn't have them, sharing stays closed until we have built one of these choices or found another answer.
- **Sensitive details.** We don't ask for health or other sensitive details. We use the safeguarding condition only where necessary to protect a child or a qualifying adult at risk, necessary for substantial public interest, and consent cannot be given, cannot reasonably be obtained or would undermine protection. We record the reason. The required policy document is the section "Someone may be in danger" in [how we handle people's information](PRIVACY_PROCEDURES.md). It covers each data protection principle, with how we separate what someone told us from what is known, correct mistakes and limit who can open a record. An adult qualifies where we have reasonable cause to suspect that they need care and support, that they are experiencing or at risk of neglect or harm, and that they can't protect themselves because of those needs. We act on that suspicion and don't wait for proof. The condition is Schedule 1, paragraph 18 of the Data Protection Act 2018. If sensitive details are needed for a legal claim, we rely on the legal claims condition. Otherwise we delete them, or obtain explicit consent before using them. Information about someone who may have committed an offence follows the same paragraph and goes only to the police or children's services.
- **Extra care for children.** The law asks online services likely to be used by children to think about their higher need for protection when a service is designed. Sections 5 and 6 do that. Younger children may not understand what a device remembers. Older children may deliberately seek help without someone at home knowing. We assess the danger to children whose devices are monitored separately, as risks 1a and 1b.
- **Why it is needed.** No page can be delivered without an internet address. First-phone answers, the callback card and guide reminders stay with the reader. Emails reach us, and Cloudflare keeps records of visits. An adult's account needs an email address, and a purchase needs the records tax law asks for. The course and the academy need nothing from a child.
- **Less would not work.** An adult's household plan saves by itself, because it is built over many visits and a parent who lost it each time could not use it. The notice says so before sign-in and on the page. We considered keeping household plans on our servers, so they could be recovered. We chose not to, because we would then hold information about children. The cost is that a lost phone can mean a lost plan. The site says so. If an adult turns on sharing, our server holds a locked copy that we can't read, because the other adults' browsers have to fetch it from somewhere.
- **Not used for anything else.** No adverts, no profiles, no selling, no automatic decisions about anyone, no location and no training of AI models with visitors' information.

## 5. The fifteen standards

| Standard | How the launch build must meet it | Gap |
| --- | --- | --- |
| 1. Best interests of the child | Guides put a child's safety first and send urgent worries to real services. Help for abuse at home opens with everything else | Its button to leave quickly must be proved on real phones first (risk 1a) |
| 2. This assessment | This page | Ben's signature |
| 3. Right for their age | Everyone gets the most private version. No age check. Each course and academy session is reviewed for its own age group | We can't tell who is a child. Accepted |
| 4. Clear explanations | A short children's part in the privacy notice, with Childline and 999. Course sessions say what is kept | Tried with children in the family trials, before opening |
| 5. No harmful use | No adverts, streaks, points to lose or endless feeds. Nothing in the course or the academy asks a child to buy or to ask for something | To be confirmed in the final course and academy code |
| 6. Keep our own promises | Unapproved words and unproved facts keep the notice in Draft | The company facts in section 7 |
| 7. Private by default | First-phone answers and course progress are kept only if someone presses to keep them. An adult's plans save in the browser because that is what the tool is for | Shared devices, risks 1 and 1a |
| 8. Collect little | Age bands, numbered children, no names | Free writing in emails, risk 4 |
| 9. Don't share | Only the companies that run the site and email. Others only for the law or safety. A household plan goes to other adults only if a parent turns on sharing and each new adult is approved | A child isn't asked before a parent shares (risk 13) |
| 10. Location | Never asked for or used by us. An internet address can suggest a rough area to Cloudflare | None known |
| 11. Parental controls | Some guides tell parents to explain any monitoring to their child. KeepWise itself monitors nobody | None known |
| 12. Profiling | None | None |
| 13. No nudging | Saving is off until ticked, and the box says what it does. An adult's household plan saves by itself, and says so. Buying is only ever shown to adults | None known |
| 14. Toys and devices | Not a connected device. The apps are ordinary apps | Doesn't apply |
| 15. Tools to use their rights | A child can email us themselves, or ask someone they trust. Complaints are confirmed within 30 days | Someone has to run the inbox |

## 6. Risks

"Left over" is what remains after the steps we have taken. We rate chance and harm separately. A risk counts as **high** in either of two cases, and we would then have to ask the ICO before going ahead:

- serious harm is reasonably likely, or
- the harm would be very serious and there is still a significant possibility of it, **even if it is less likely than not**.

So "unlikely" is never enough on its own for a very serious harm. The last column has to say what makes the possibility small, and what would make it high again.

| # | What could go wrong for a child | Where | Chance and harm before | What we do | Left over |
| --- | --- | --- | --- | --- | --- |
| 1 | Someone at home opens a plan or answers saved on a shared device | Anyone, adults | Medium, moderate | The free questions keep nothing until someone ticks the box. What is kept has no names. An adult's plans save without a tick and hold numbered children, not names. Signing out normally clears the account's plans in that browser. If the sign-in just runs out, they stay there, hidden but not deleted. In the apps, the device's own lock comes first | **Medium**, because an adult's plans save by themselves and can stay after a sign-in runs out |
| 1a | A child whose phone is watched, or who lives with someone controlling or abusive, is found out through their browser history, a call log, course progress, a guide kept to read offline or a saved "Something's happened" record | All | Medium, very serious | Beside sensitive help we say, before anything else on the page: "If you're in immediate danger, call 999. Someone who checks this device may see pages you visit or calls you make. If you can, use a device they can't check. If you're under 19, you can call Childline free on 0800 1111, day or night." It must show even when the page is reached directly. The children's part of the notice says the same. We don't tell a child to delete history, because someone controlling may notice. Opening a page directly is a separate risk, 1b. Links to other sites pass on only our address. Help for abuse at home has a button to leave quickly, and tells people what it can't hide. The site doesn't open until that way out has worked on a real iPhone and a real Android phone. A problem is saved only if the adult chooses, and the dashboard doesn't name it | **Medium, if the steps are live and proved. Otherwise high.** The harm would be very serious. What a browser keeps **can** show a worry: the history shows pages, and a saved "Something's happened" record holds the kind of problem, so anyone who opens this browser and looks for it may find it. What makes the possibility small is this. Nothing about a problem is saved unless a signed-in adult presses to keep it, but reading alone still leaves traces. There is the browser's history, and in a browser there are also copies of most free guides that were opened, kept to read offline. Those copies can stay after the history is deleted, and anyone who looks in the browser's stored data can see which guides were opened. The code leaves out the guides about bullying, sexual pictures and AI companions, and never keeps the emergency, first-hour or topic pages this way. The copies that can be found are of the other guides, which are about phones, apps, games, settings, scams and family rules. In our app, a copy of a course session can show which one was open. This was read in the code on 29 December, and not yet checked on a real phone (section 7, item 5). The names in the history are plain (risk 1b). The warning comes before anything else, and offers a phone call instead. The record isn't saved for a child, goes at sign-out, and the page that offers it says not to save on a shared or monitored device. What stays is the browser history, which every website leaves, and those offline copies. A child in this position who found no help here would still have to search for it, and the search would show more. If the warning isn't live, or a copy of one of the left-out pages is found on a device, or the way out hasn't been proved, or a family trial shows that readers miss the warning, this risk is high, and we don't open without asking the ICO |
| 1b | The same child opens a guide directly, from a search or a link, and its name is in the browser history before they can read the warning | Anyone | Medium, very serious | The warning can't undo this, so we don't count it here. What helps is that the address and the tab title say little. /guides/nudify-apps becomes /guides/ai-photo-apps, called "AI photo apps". /guides/deepfake-of-your-child becomes /guides/picture-help, called "Picture help". The same plain names go into link previews and calendar reminders. /emergency, /first-hour and /topics/online-harms don't say what happened. /guides/cyberbullying names bullying, and is written to parents. No page with an address or tab title that says a child has been abused, threatened or pictured opens, and that includes course and academy sessions | **Medium.** The harm would be very serious. With plain names, the history shows that someone read a family website, or a guide about bullying or an app, and not what happened. A search made to get here still shows in the history, and we can't change that. If either plain name isn't live, those two guides stay closed |
| 2 | Page visits are linked to a child, or show a private worry | Anyone | Low, serious | No request logs of our own, no visitor counting, no adverts, no outside scripts. Links to other sites pass on only our address, not the page | Low, once Cloudflare's own visitor counting is checked as off. Its other hosting figures stay on, and hold no names |
| 3 | A parent's household map identifies a child, or is used to control them | Adults | Medium, moderate | Numbers and fixed choices, not names. It leaves the browser only if the adult shares it (risk 13) or makes a file or printout. Guides ask parents to agree settings with their child | Low to medium |
| 4 | A parent or child writes something very sensitive in an email | Anyone | Medium, serious | The notice asks people to leave children's details out and says we aren't an emergency service. Written steps cover danger, safe replies and a 12-month clear-out | **Medium** until the inbox routine has started, then low. Ben is asked to accept it as medium, because it won't have run for long when we open |
| 5 | A child in danger waits for our reply | Anyone | Low, very serious | We say the inbox isn't an emergency service. Every help page puts 999 and real services first | Low |
| 6 | A child signs in by pretending to be an adult, or buys something | Adults | Medium, minor | The tick says adults only. The account holds an email address, dates and any purchase or free-year record. Buying is never offered in the course or the academy, and a purchase can be cancelled and refunded as the terms say. We delete a child's account when we learn of it, and never write to its inbox (the procedures say how). If a child uses the iPhone app on an adult's sign-in and asks to buy, Apple can show the request to whoever approves purchases in their Apple family group. That tells an adult that the child was using KeepWise. We can't switch that off, because it is Apple's own protection for children. The name says only that it is a family website, never what the child read, and the purchase screen is never shown in the course, the academy or beside urgent help | Low. An approver learns the name of the app and the membership, not a worry. For a child who lives with someone controlling, risk 1a is the one that counts |
| 7 | Deleting an account warns someone dangerous, or the wrong person asks | Adults | Low, serious | Written steps ask about safety before anything else, and Ben decides every request that a code can't confirm. They must be rehearsed first (section 7) | Low, once rehearsed |
| 8 | A company we use loses or misuses information | All | Low, moderate | Few companies, little information, written agreements, short keeping times. Written steps for a leak, including telling the ICO within 72 hours when the law requires it | Low, once the agreements are checked |
| 8a | A safeguarding email is seen by the wrong person, through a break-in to the inbox, a reply to a shared address, a mistake by us, or a stand-in's access left open. The person it is about, or someone abusive at home, could learn what a child told us | Anyone | Low, very serious | A strong password and a second sign-in step. Only Ben opens the folder, or the named stand-in while they cover, and each opening is recorded and the access taken away afterwards. We don't reply to an address someone else may read, we don't quote the message, and we share only by phone or a secure route. The message is kept only as long as the safeguarding rule needs: it is left out of the ordinary 12-month clear-out and has its own monthly review. The leak steps start with the child's safety, without holding up any notice the law requires. If Ben can't be reached within two hours, the briefed stand-in may decide on and report a leak | **Medium.** The harm would be very serious even though we think it is unlikely. We accept it only once the second sign-in step is on, the stand-in is named and briefed, and the inbox steps have been practised once with a made-up message. If any of these isn't true, this risk is high and we don't open with the email address shown |
| 9 | Wrong or unclear guidance leads a child to harm, for example by saving a sexual picture as evidence | All | Low, very serious | The emergency page already tells people not to save, send or screenshot these pictures. One older line on the online harms page could be misread, and its correction waits for Ben | Low, only once the corrected line is signed and live |
| 10 | A course or academy session upsets a child, or makes a child who is being hurt feel at fault | Children | Medium, serious | Each session is reviewed for its age group and for safeguarding. Hard subjects are said plainly and without detail, tell the child it isn't their fault, and end with Childline, a trusted adult outside the home, and 999. A parent can read any session first | Low to medium, once the reviews are done and the family trials have found nothing that says otherwise |
| 11 | A brother, sister or parent sees which sessions a child marked finished | Children | Medium, minor to serious | Nothing is kept unless the button is pressed. The list shows session names, which are plain. One button forgets it all | Low |
| 12 | A reminder on a phone's lock screen shows a private worry | Adults | Low, moderate | Reminders use one plain sentence that names no child and no problem | Low |
| 13 | An adult who hurts or controls someone in the family uses a shared plan to see a child's phone times, apps, who the child checks with and whether the child lives across two homes, or notices when someone leaves or removes them | Adults | Medium, very serious | Sharing is off until an adult turns it on. Before starting, joining, inviting, approving, removing or stopping, the page asks "Could someone who hurts or controls you be watching this device or your accounts?" and gives domestic abuse numbers and Childline. A new adult needs an invitation that lasts 24 hours, a code compared in person or on a call, and a yes from an approved adult. Removing someone changes the lock, so they can't open later changes. The plan has no names, addresses or messages. We send no email about leaving. The children's part of the notice says that other adults may see what the plan says about them | **Medium on what we know today, and not yet proved.** The harm would be very serious. We can't undo what an adult has already seen or copied, any approved adult can let in another, and the others see the list change when someone leaves. Leaving can also end another adult's library access at once, which could give it away. The account page says they may notice, and asks the same question before anyone leaves. The hardest case is an abusive adult who is approved because they are a parent. The code and the invitation don't stop them, and the question only helps an adult who can answer it freely. What makes the possibility small is that an adult has to choose to share with that person, that the plan adds little to what an adult in the same home already sees, and that it holds no address, message, location or name. It adds **more** where the parents live apart: phone times, who the child checks with and where the phone stays overnight. That is why the chance was rated medium before, and it only comes down if adults in that position really do stop at the question. **So before sharing opens,** Ben writes down here what the trials showed, including at least one family whose parents live apart, and rates this risk again. If there is still a significant possibility of this harm, it is high. Then sharing stays closed until we have asked the ICO and had its answer, or we change what is shared. It is also high if the question or its numbers aren't live |

**Is any high risk left?** We think not, if everything in section 7 is done first. Risks 1a and 13 are the closest: their harm is very serious, and they are medium only while the reasons in the last column hold. Finishing the list isn't enough on its own. On the day Ben signs, they look at each risk again as it then stands. If any is still high, we don't open, and we ask the ICO first, even if every item on the list is done.

## 7. What must be true before opening

**The words**

1. Ben has signed the privacy notice, the terms and every emergency and child-safety line, after a clean outside check. The notice no longer shows Draft.
2. The corrected emergency pages, the warning in risk 1a and the plainer addresses in risk 1b are live, also when a page is opened directly. No old line stays on show. The release check in the code enforces this.
3. Every course and academy session that opens has its age-group review and its safeguarding review.

**The facts**

4. Each company's facts are proved: Cloudflare, Zoho, Supabase, Resend and Stripe. The real number of days on our own Cloudflare account has been looked up, not taken from Cloudflare's published "at least 31 days", and the notice says that number.
5. Real pages have been checked for cookies, scripts and what they save in the browser: the free site, a signed-in page, a course session, an academy lesson and both apps. Cloudflare's visitor counting is off. The tables in section 2 match what was found. After opening the left-out guides and the emergency pages, no offline copy of them is found (risk 1a).

**The safety steps**

6. The way out of the help for abuse at home has worked on a real iPhone and a real Android phone, including the Back button and what the phone shows when switching apps.
7. The inbox has its second sign-in step. The safeguarding steps have been practised once with a made-up message. Someone is named and briefed to decide about a leak whenever Ben can't be reached, because the 72 hours don't wait (risk 8a). Saying on the site that replies will be slower is enough for ordinary messages only, never for this.
8. Ben has adopted the inbox steps, with a date for the first monthly clear-out, and the steps for a leak.

**Accounts and buying**

9. Automatic deletion is on and has worked once on a made-up account. The steps for deleting an account by email have been rehearsed.
10. Two made-up households have used the same browser, one after the other, and neither saw the other's plan or records. The same test is repeated after a sign-in has run out, after the browser is closed and opened again, when switching straight from one account to another, and in the app. Three made-up adults have shared a plan. One was removed, one left and one used a recovery code, and neither of the first two could open anything saved afterwards. The adult who left used an account page that said the others may notice.
11. A made-up purchase, renewal reminder, cancellation and refund have been rehearsed.

**The families**

12. The family trials have included the questions in section 3, what they found is fixed, and their answers are recorded there. For sharing, risk 13 has been rated again from what they showed.
13. Ben has signed this assessment.

## 8. When we look again

- Before any of these opens: the scam checker, screenshots, visitor counting, optional email reminders, or a course or academy session on a new subject.
- When a company we use changes, or a child or parent tells us something was unclear or went wrong.
- In any case by 3 April 2027, and then every year.

## 9. Decision

| | Everything together |
| --- | --- |
| Open once the list in section 7 is done? | |
| Each medium risk left over accepted: 1, 1a, 1b, 4, 8a and 13. If one is high on the day, don't open: ask the ICO | |
| Name and date | |
| Next review | 3 April 2027 |

Sources: the ICO's [Children's Code standard on assessments](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/childrens-code-guidance-and-resources/age-appropriate-design-a-code-of-practice-for-online-services/2-data-protection-impact-assessments/), read 27 December 2026, and UK GDPR articles 25, 35 and 36.
