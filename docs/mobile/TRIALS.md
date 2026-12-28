# Family trials: TestFlight and Play testing kit (prepare only)

**Status: DRAFT, pending Ben.** Nothing in this file has been sent, published or set up. No one has been invited, and
no console has been signed into. Inviting any family needs Ben's yes. Every text for testers below is a **DRAFT,
pending Ben**. It makes no new safety or emergency claims. Where a line is already approved in
`content/claims/register.json`, its id is named; any other wording is draft and stays out of the register until Ben
approves it.

Plan: about 10 family trials, once the iPhone app is ready. Base: joined 34d3bd5c5.

## 0. Before any trial: what has to be live first (all Ben's yes)

The trial build points at `https://keepwise.uk`. That address is not connected to a production Worker yet, and
visitors see the holding page. The app's user agent bypasses the holding page, but the site behind it still has to
be live. In this order:

1. **Production deploy** of the site to keepwise.uk (Ben's yes).
2. **Sign-in live** on keepwise.uk (Ben's switch).
3. **Invites:** `FOUNDING_FAMILIES` switched on and a Founding Family invite made for each family, if option A is
   chosen (Ben's switch and Ben's yes).
4. **TestFlight** (and Play internal testing): the steps in section 2, starting with Beta App Review.

### Timeline (DRAFT)

| When | What |
| --- | --- |
| Day 0 | Steps 1 to 3 above done. Build uploaded; external group made; build submitted for TestFlight App Review |
| Day 1 to 2 | TestFlight App Review of the first build of the version. Apple reviews at least 50% of submissions in under 24 hours and 90% in under 48 [A4], so allow a day or more. Later builds of the same version might not need a full review [A2]. Android internal testing is ready within minutes [G1] |
| After approval | Ben's yes, then invites go out |
| About 2 weeks | Families try the list; feedback logged daily |
| End | Testers removed, build stopped, data rules in section 7 applied |

Numbers come from Apple's and Google's public help pages, read on 28 Dec 2026 (sources at the end). Check them
again on the day; they change.

## 1. What each store allows

| | iPhone: TestFlight external testing | Android: Play internal testing | Android: Play closed testing |
| --- | --- | --- | --- |
| Who can test | Anyone you invite by email or public link, up to 10,000 external testers per app [A2] | Up to 100 testers per app, by email list [G1] | Email lists (up to 2,000 testers each) or Google Groups (no size limit); up to 50 lists per track [G1] |
| Review before testers get it | Yes: the first build needs a full TestFlight App Review; later builds of the same version might not [A2] | Internal tests "might not be subject to standard Play policy or security reviews" [G1] | Not stated in the article [G1] |
| How long a build lasts | 90 days, then it stops working for testers [A1] | No expiry stated | No expiry stated |
| How fast | After review | "Within minutes"; the first ever test link can take several hours [G1] | As internal, after any review |
| What testers need | The free TestFlight app, then the email invite or public link [A1] | A Google account on the list, and the opt-in link [G1] | Same |

Internal TestFlight testing is only for up to 100 App Store Connect users on our team [A1], so families are
**external** testers. Apple's page states no maximum number of groups [A1, A2].

**Play's 12-tester rule does not apply.** That rule covers personal developer accounts created after 13 November 2023
(a closed test with at least 12 testers opted in for 14 days in a row before production) [G2]. KeepWise's Play
account is an **organisation** account (Frm Systems Ltd), so the rule doesn't apply to it.
- [ ] Ben confirms the account type in Play Console, Account details.

**Recommendation (DRAFT):** use TestFlight external testing on iPhone, and Play **internal** testing on Android
(fewer than 100 people, no wait for review).

## 2. Set-up steps (Ben or the release team; nothing done yet)

These come after SUBMIT-DAY.md steps 1 to 3 (agreements, App IDs, app record) and STORE-PACK-V1.md section 5 step 12
(the upload to TestFlight and Play internal testing, which Ben approves).

### iPhone (TestFlight)
1. Upload the build. Use one that includes 22d61c4b2, such as 34d3bd5c5 or later. Answer the export compliance
   questions from the real archive.
2. TestFlight tab, **Test Information**: Feedback Email `hello@keepwise.uk` (CLM-860, approved), contact information,
   and "What to Test" (section 4 below, once approved) [A2].
3. Create an **internal** group first. Apple requires one before you can create an external group [A2]. Add only
   team members.
4. Create one **external** group, "Family trial 1". One group is enough. To tell families apart, use the family code
   in the feedback log, not separate groups.
5. Add the build to the group and submit it for TestFlight App Review. The first build of each version needs a full
   review; later builds of the same version might not [A2]. Allow a day or more: Apple reviews 90% of submissions in
   under 48 hours [A4]. Untick "Automatically notify testers" so no
   one is told before Ben's yes [A2]. Review needs a working sign-in: use the reviewer "none" account (SUBMISSION.md,
   Reviewer sign-in).
6. Once it is approved and Ben says yes, invite each family **by email**. Avoid the public link: anyone can pass it
   on, and testers who join by link show as anonymous [A2]. If a link is used, set a Tester Limit [A2].
7. **What we see.** For a tester who accepts an email invite, App Store Connect shows their name, email address,
   install date, sessions and crashes [A2]. That is personal data (section 7).
8. **Removing a tester.** TestFlight, External Testing, choose the group, select the tester, then Remove. They get no
   new builds but keep the current one until it expires [A3]. To remove them from TestFlight completely, delete them
   under All Testers [A3].
9. **Ending the trial.** Use "Stop testing a build" [A2], or let the build expire after 90 days [A1].

### Android (Play internal testing)
1. Play Console, Testing, Internal testing: create an email list "Family trial" with each tester's Google account
   address (up to 100 [G1]).
2. Upload the tested bundle as a draft release on the internal track (RELEASE.md: CI sends it as a draft; Ben
   approves `store-release`).
3. Once Ben says yes, roll it out and send each tester the opt-in link. Each tester must opt in themselves [G1].
4. **Removing a tester:** take their address off the email list. **Ending the trial:** Pause track. Testers stop
   getting updates, but the app stays on their phones [G1].
5. Until the Android emulator and SDK licence are in place, the Android build is compiled by CI but untested
   locally ("needs emulator").

## 3. Accounts: the choice for Ben

The trial app talks to the live site, keepwise.uk, because the build's site address is `https://keepwise.uk`. So
whatever a family types there is real data on the live system.

| | A. Each family uses its own real email | B. We give each family a made-up account |
| --- | --- | --- |
| How it works | They sign in with their own email and the emailed code, like any member. Membership through a Founding Family invite (single-use code, free year, no payment rows) | Accounts like the reviewer accounts (review-…@keepwise.uk with a fixed code) |
| Ready today? | Yes, once sign-in and `FOUNDING_FAMILIES` are switched on (Ben's switches) | **No.** The code has exactly three reviewer slots, barred from payments. More slots need new code and a check |
| Tests the real journey | Yes: sign-in email, code, Keep me signed in, deletion | Partly: no sign-in email, and a fixed code that the family must keep |
| Personal data we hold | Their email, plus everything section 7 lists. The privacy notice's Founding Family section covers it, once that section shows | Less on our side: no real email in the account. TestFlight still gives us their name and email (section 2) |
| Household sharing | Real second adult, real email | Needs a second made-up account per family |
| Risks | They are real customers on live data, so deletion and retention rules apply in full | A fixed code shared by a family can leak; five wrong guesses lock the account for six hours; mixing reviewer and trial accounts muddles review evidence |

**Option A means real customers.** Families who sign in on the live site are real customers on live data. Deletion,
retention and the privacy notice apply to them in full. Their data is **not** wiped when the trial ends: it stays
until they delete their account, or the notice's retention rules remove it.

**Recommendation (DRAFT):** A, with a Founding Family invite per family. It is the only choice that is ready, it
tests the real sign-in, and the privacy notice already has a section for it (feedback deleted 24 months after the
free year ends). This is Ben's call: it involves real customer data and switching on for real people.

## 4. The tester journey

1. **Install.** iPhone: install TestFlight, open the invite email, tap to accept, then Install. Android: open the
   opt-in link while signed in with the Google account we were given, accept, then install from Play.
2. **Sign in.** Option A: in the app, Sign in, enter your email, then type the code from the email. Option B: the
   account and code we give you.
3. **Try things.** The list below takes about 20 to 30 minutes over a week. The reminders need a few days.
4. **Send feedback.** iPhone: take a screenshot in the app and TestFlight offers to send it with a comment, or use
   Send Beta Feedback in the TestFlight app [A1]. Both phones: email `hello@keepwise.uk` (CLM-860).

### DRAFT, pending Ben: the invitation (email from Ben)

> Subject: Would your family try the KeepWise app before it launches?
>
> Hi [name],
>
> We're getting the KeepWise app ready for iPhone and Android and would love your family to try it first, for about
> [two weeks]. It's free. You'd install it through Apple's TestFlight app [or Google Play's test programme], sign in,
> try a short list of things, and tell us what was confusing or broken.
>
> Before you say yes, please read the privacy note for testers below. You can stop at any time, and you never have
> to reply.
>
> If you'd like to take part, reply to this email and tell me which phone you use. [Ben]

### DRAFT, pending Ben: "What to try" (also pasted into TestFlight's What to Test)

These are tasks to try, not promises about what the app does. They are drawn from STORE-PACK-V1.md section 6.

1. Open the app. Look round the home screen.
2. Turn on airplane mode and open Who to contact. Then turn airplane mode off. (Approved line CLM-168: "Read UK
   contact numbers offline. Calls, texts and websites need service.")
3. Choose a family check-in reminder (approved line CLM-982: "Choose a reminder for a family check-in every month or
   every three months."). Tell us if it arrives and opens the check-in.
4. Open Learn. Start a course session, leave part-way, close the app, and come back.
5. Sign in. Open Plan and fill in your household plan. Close the app and reopen it the next day: are you still
   signed in?
6. Try the lock (Face ID, Touch ID or fingerprint) on your plan and the code word card. Cancel once, then unlock.
7. Add a KeepWise widget to your Home Screen and tap it.
8. Try light and dark mode, and a larger text size.
9. **Only if we ask you to:** share your plan with another adult in your household.
10. **Only if we ask you to, at the end:** delete your account from the app (Account, Delete my account).

Leave out of the trial: buying a membership (iPhone purchases in a test build are not part of this trial), and
anything to do with a real emergency. Approved line CLM-9652: "If someone is in danger right now, call 999." Feedback
is not read straight away, so never use it to ask for help. [DRAFT sentence, pending Ben. It sits next to emergency
wording, so it goes on Ben's **emergency-adjacent list** for approval.]

### DRAFT, pending Ben: privacy note for testers

> **Testing KeepWise: what happens to your information.**
>
> - When you join through TestFlight, Apple shows us your name, email address, when you installed the app, how
>   often you used it and any crashes. When you join through Google Play testing, we hold the Google account address
>   you gave us.
> - If you send feedback from TestFlight, we see your comment and screenshot. Screenshots can show what's on your
>   screen, so check them first.
> - "We use your email address and message to answer your question and deal with any follow-up or complaint. Please
>   leave out children's personal details." (CLM-022, approved)
> - We keep a list of what testers tell us, under a family code rather than your name. [Retention: as section 7,
>   once Ben decides.]
> - You can leave at any time: delete the app, and tell us at hello@keepwise.uk if you want your feedback deleted.
> - Our full privacy notice is at keepwise.uk/privacy.

## 5. Feedback log

Template: `feedback-log.csv` (kept with the trial files, not in the repo). One row per piece of feedback. Columns:

- `id`
- `received` (date)
- `family` (a code such as F03; never a name)
- `platform`, `device`, `os`, `build`
- `channel` (TestFlight screenshot, TestFlight app, email, call)
- `area` (Home, Who to contact, Plan, Lock, Learn, Reminders, Widgets, Sharing, Account, Deletion, Other)
- `what_happened`, `expected`: what went wrong in the app, and what they expected. Never health details, and never
  children's names or details
- `screenshot_ref`
- `severity` (blocker, major, minor, idea)
- `redacted` (yes/no: has the screenshot or note been checked and anything personal removed?)
- `action`, `owner`, `status`, `delete_by`

The file's header row carries the note "Don't record children's names or details". The names and emails that go with the family codes are kept in a **separate** key file, and never in the log itself.

## 6. Running the trial (DRAFT)

- Before inviting anyone: Ben's yes; sign-in live on keepwise.uk; the build has passed STORE-PACK-V1.md section 6
  on our own devices; the invite, What to Test and privacy note approved.
- During: check TestFlight feedback and the inbox at a set time each weekday, and log each item within a day.
- After: remove testers (section 2), stop testing the build, and apply section 7's deletion dates.

## 7. Data rules

Trial feedback is personal data: names, emails, device details, usage, screenshots, and what people tell us about
their household.

**Where it is kept**
- **TestFlight** (Apple, App Store Connect): tester name, email, install date, sessions, crashes, and screenshot
  feedback [A2].
- **Play Console** (Google): tester email lists or Google Groups.
- **Our inbox** (Zoho): feedback emails. The privacy notice covers these under "If you contact us".
- **The feedback log and the key file**: one private place Ben chooses, access limited to the people running the
  trial. Copy no rows into other documents or chats.
- **The live site**: real accounts (option A), under the notice's account and Founding Family sections.

**When it is deleted (DRAFT, in line with the current notice)**
- Founding Family feedback: 24 months after the free year ends, or sooner if asked (notice, "If you join as a
  Founding Family").
- Feedback emails: removed from the inbox within 12 months of the last message (notice, "If you contact us").
- Proposed for the log, the key file and TestFlight or Play tester entries: remove testers when the trial ends;
  delete the key file once follow-ups are done; keep log rows no longer than the Founding Family limit, and strip
  family codes once fixes are done. Delete any screenshot showing children's details as soon as it is redacted.

**What the privacy notice does not cover yet** (for Ben and the legal check before anyone is invited)
1. TestFlight and Google Play testing: Apple and Google as sources of tester name, email, sessions and crashes, and
   screenshot feedback.
2. Trial feedback from anyone who is not a Founding Family. The Founding Family section only shows when
   `FOUNDING_FAMILIES` is on, and option B testers would not be Founding Families.
3. Screenshots, which can show a household plan or children's details. The notice asks people to leave children's
   details out of emails only.
4. Calls, interviews or notes taken during the trial.
5. The feedback log and key file: where they are stored, and the company that stores them, if any.
6. Made-up trial accounts (option B), if chosen: who holds the fixed codes, and when the accounts are removed.
7. Crash and usage data seen in TestFlight and Play Console.

## Sources (read 28 Dec 2026)

- [A1] Apple, "TestFlight overview": https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview
- [A2] Apple, "Invite external testers": https://developer.apple.com/help/app-store-connect/test-a-beta-version/invite-external-testers
- [A3] Apple, "Remove testers from a group": https://developer.apple.com/help/app-store-connect/test-a-beta-version/remove-testers-from-a-group
- [G1] Google, "Set up an open, closed or internal test": https://support.google.com/googleplay/android-developer/answer/9845334
- [A4] Apple, "App Review": https://developer.apple.com/distribute/app-review/
- [G2] Google, "App testing requirements for new personal developer accounts": https://support.google.com/googleplay/android-developer/answer/14151465
