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
| Opening any page | Internet address, page address and time | Cloudflare, which runs the site. We can see some security and visit records | Up to 31 days for us. Cloudflare keeps its own records for longer in some cases |
| First-phone questions and plan | Age band, the child's phone, the parent's phone, chosen apps. No name, birthday or school | Only this browser. We never receive it | The open tab, unless the adult ticks "Keep my answers on this device" |
| Callback card | Names and phone numbers of trusted people. It tells people not to type the code word | Only this page and any printout | Until the page closes. Printouts last |
| Guide reminders | A calendar file with the guide's name | Whoever can see the calendar | Until removed there |
| Emergency and first-hour pages | Links, numbers and steps. No form | Anyone who sees the screen, browser history or call log | Browser history |
| Email to hello@keepwise.uk | The address and whatever the person writes | Ben, and Zoho, which runs the inbox | Within 12 months of the last message, then Zoho's copies |

A page address can hint at a worry, such as a page about blackmail. We treat that as sensitive, although it carries no name.

### Part B: sign-in, on top of Part A

| What | What is involved | Who can see it | How long |
| --- | --- | --- | --- |
| Adult account | Email address, dates created and last used. The adult ticks that they are an adult | Us, Supabase, and Resend for the email | Until deleted, or 24 months after the last use or cover ends. Unused addresses go after 30 days |
| Household map | For each child, by number and never by name: age band, devices, apps, AI tools, phone times, school rules, spending rules, two homes, who helps with their account | Only this browser. We never receive it | Until cleared. No time limit |
| Member tools and progress | Ticks, dates, choices, spending amounts, practice answers | Only this browser | Until cleared |
| "Something's happened" | Which kind of problem, dates, ticks and reference numbers, only if the adult chooses to save | Only this browser | 30 days after finishing, or 12 months after the last change, at the next visit |
| Backup file | All of the above, in one file | Anyone who has the file | Until deleted |
| Founding Family feedback and quotes | What an adult writes. We ask them to leave children's details out | Us and Zoho | 24 months after the free year ends |

### Closed on 3 January, and not covered by this assessment

Household sharing, the course, the academy, the family pact, the school challenge, the scam checker, screenshots, visitor counting, reminder emails, buying, and the phone apps. Each needs its own look first.

## 3. Who we have asked

**Nobody outside yet.** No child or parent has been asked about privacy, because contacting families needs Ben's yes and none has been approached. Our reasons for opening without it:

- the site gives children no account and asks them for nothing
- the choices that matter are already the most private ones
- the children's part of the notice was rewritten after an outside check by an AI model (Astra), which isn't the same as asking children.

What we will do instead of leaving it out: before the course or any activity for children opens, ask at least five parents and three children aged about 10 to 15, with a parent's permission, to read the children's part of the notice and tell us in their own words what it means. We will change it where they get it wrong, and record what they said here without names.

We have no data protection officer. We are a very small company and don't watch people regularly on a large scale, so we don't think the law requires one.

## 4. Is it necessary and fair?

- **Reason in law.** Running and protecting the site, and answering messages, are our legitimate interests. An adult's account is part of our agreement with them. The reasons, weighed with children in mind, are in [how we handle people's information](PRIVACY_PROCEDURES.md).
- **Why it is needed.** No page can be delivered without an internet address. Everything else in Part A stays with the reader. Part B needs an email address to sign an adult in.
- **Less would not work.** We considered keeping household plans on our servers, so they could be recovered. We chose not to, because we would then hold information about children. The cost is that a lost phone can mean a lost plan. The site says so.
- **Not used for anything else.** No adverts, no profiles, no selling, no automatic decisions about anyone, no location and no training of AI models with visitors' information.

## 5. The fifteen standards

| Standard | How the opening build meets it | Gap |
| --- | --- | --- |
| 1. Best interests of the child | Guides put a child's safety first and send urgent worries to real services | None known, once the emergency words in section 7 are in |
| 2. This assessment | This page | Ben's signature |
| 3. Right for their age | Everyone gets the most private version. No age check | We can't tell who is a child. Accepted |
| 4. Clear explanations | A short children's part in the privacy notice, with Childline and 999 | Not yet tried with children |
| 5. No harmful use | No adverts, streaks, rewards or endless feeds | None known |
| 6. Keep our own promises | Unapproved words and unproved facts keep the notice in Draft | Five company facts still to prove |
| 7. Private by default | Nothing saved unless an adult ticks the box in Part A. In Part B, plans save in the browser because that is what the tool is for | Shared devices, risk 1 |
| 8. Collect little | Age bands, numbered children, no names | Free writing in emails, risk 4 |
| 9. Don't share | Only the companies that run the site and email. Others only for the law or safety | None known |
| 10. Location | Never asked for or used by us. An internet address can suggest a rough area to Cloudflare | None known |
| 11. Parental controls | The guides tell parents to explain any monitoring to their child. KeepWise itself monitors nobody | None known |
| 12. Profiling | None | None |
| 13. No nudging | Saving is off until ticked, and the box says what it does | None known |
| 14. Toys and devices | Not a connected device | Doesn't apply |
| 15. Tools to use their rights | A child can email us themselves, or ask someone they trust. Complaints are confirmed within 30 days | Someone has to run the inbox |

## 6. Risks

"Left over" is what remains after the steps we have taken.

| # | What could go wrong for a child | Part | Chance and harm before | What we do | Left over |
| --- | --- | --- | --- | --- | --- |
| 1 | Someone at home sees which pages a child read, or opens a saved plan or problem on a shared device | A and B | Medium, and serious if that person is the danger | Saving is off by default on the free site. The emergency page has a quick way to leave. The children's part says pages and calls can be seen, and gives Childline and 999. We don't tell a child to delete history, because someone controlling may notice. Signing out clears the account's plans in that browser | **Medium.** No website can hide a browser's history or protect an unsafe phone |
| 2 | Page visits are linked to a child, or show a private worry | A | Low, serious | No request logs of our own, no visitor counting, no adverts, no outside scripts. Links to other sites pass on only our address, not the page | Low, once Cloudflare's own visitor counting is checked as off |
| 3 | A parent's household map identifies a child, or is used to control them | B | Medium, moderate | Numbers and fixed choices, not names. It never leaves the browser. Sharing is closed. Guides ask parents to agree settings with their child | Low to medium |
| 4 | A parent or child writes something very sensitive in an email | A and B | Medium, serious | The notice asks people to leave children's details out and says we aren't an emergency service. Written steps cover danger, safe replies and a 12-month clear-out | **Medium until the inbox routine starts**, then low |
| 5 | A child in danger waits for our reply | A and B | Low, very serious | We say the inbox isn't an emergency service. Every help page puts 999 and real services first | Low |
| 6 | A child signs in by pretending to be an adult | B | Medium, minor | The tick says adults only. The account holds only an email address. A free year needs an invitation. We delete a child's account when we learn of it (a new step in the procedures) | Low |
| 7 | Deleting an account warns someone dangerous, or the wrong person asks | B | Low, serious | Tested steps ask about safety before anything else, and Ben decides every request that a code can't confirm | Low |
| 8 | A company we use loses or misuses information | A and B | Low, moderate | Few companies, little information, written agreements, short keeping times | Low, once the agreements are checked |
| 9 | Wrong or unclear guidance leads a child to harm, for example by saving a sexual picture as evidence | A | Low, very serious | New words tell people not to save, send or screenshot these pictures | Low, only once those words are signed and live |

**Is any high risk left?** No, if everything in section 7 for that part is done first. If one item can't be done and leaves a high risk, we don't open that part, and the law says we ask the ICO before going ahead.

## 7. What must be true before opening

**Part A, the free site**

1. The privacy notice and terms are signed by Ben and no longer show Draft, which needs the free-site company facts proved (Cloudflare and Zoho).
2. A real page has been checked for cookies and scripts, with Cloudflare's own visitor counting off.
3. The corrected emergency and child-safety words are signed and live, including the ones about pictures of under-18s. Anything unsigned stays hidden.
4. Ben has adopted the inbox steps, with a date for the first monthly clear-out and someone named for when Ben is away.
5. Ben has signed this assessment.

**Part B, sign-in, as well as all of Part A**

6. The sign-in, database and email company facts are proved.
7. Automatic deletion is switched on and has worked once on a made-up account.
8. The steps for deleting an account by email have been rehearsed on made-up accounts.
9. Two made-up households have used the same browser, one after the other, and neither saw the other's plan.

## 8. When we look again

- Before any of these opens: household sharing, the course, the academy, anything else for children, the phone apps, screenshots or the scam checker, visitor counting, reminder emails, or buying.
- When a company we use changes, or a child or parent tells us something was unclear or went wrong.
- In any case by 3 April 2027, and then every year.

## 9. Decision

| | Part A: free site | Part B: sign-in |
| --- | --- | --- |
| Open once its list in section 7 is done? | | |
| Risks left over accepted (1 and 4 are medium) | | |
| Name and date | | |
| Next review | 3 April 2027 | 3 April 2027 |

Sources: the ICO's [Children's Code standard on assessments](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/childrens-code-guidance-and-resources/age-appropriate-design-a-code-of-practice-for-online-services/2-data-protection-impact-assessments/), read 27 December 2026, and UK GDPR articles 25, 35 and 36.
