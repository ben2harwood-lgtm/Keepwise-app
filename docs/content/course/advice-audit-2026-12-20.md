# Course advice and fact audit, 20 Dec 2026

Scope: every fact, number and piece of advice in all 10 sessions of "AI, Fakes & What to Trust", read from the fully rendered course with all draft features on. The facts in the table below were checked against current UK pages on 20 Dec 2026. Each piece of advice was tested against three questions: is it right in every case the course shows, is it defensible from a named source, and does the learner know what to do if it has already gone wrong.

## Facts checked

| Line in the course | Verdict | Source read 20 Dec 2026 | Claim |
|---|---|---|---|
| Some computer tools can copy how a voice sounds from a short recording | Holds. "Short" sits well within the source's "as little as 3 seconds". CLM-2650 now cites Age UK and Police Scotland. The full inventory (CLM-232) still lists some overseas references. | Age UK, AI scams; Police Scotland, Voice cloning scams | CLM-2650 |
| A familiar name or number on screen doesn't prove who sent this | Holds. | Ofcom, Phone spoof scam ("Scammers can change their caller ID") | CLM-2800 |
| 159 for participating banks after an unexpected financial call | Holds. "Participating" matters: 159 covers listed banks and phone providers only. | Stop Scams UK, Get help now | CLM-8417 |
| If you can, call from a different phone | Holds. Was unsourced. | NatWest, Vishing ("in case the fraudster has kept the line open") | CLM-2933 (new) |
| JCQ: work must be your own; misuse is malpractice; penalties | Holds against the 20 Nov 2026 revision. | JCQ, AI Use in Assessments | CLM-2700, 2702 |
| JCQ: keep prompts and output in a form you can't edit | Was incomplete. JCQ also requires the record to be submitted with the work, and the original kept if AI changed it. Fixed. | JCQ, as above | CLM-2701 |
| Childline 0800 1111 | Holds. | Childline | existing |
| The NHS sleep figure (Session 2, 15 to 18) | Not asserted. It is a planted claim the learner is taught to hold until checked; the right answer writes only what the practice page says. No change. | n/a | CLM-232 |

## Advice fixed

1. **Money mules (Session 8, 15 to 18).** Three lines said "It's not your fault." The National Crime Agency's advice is to break off contact, not receive or move any money, and ask someone you trust. Money muling can be a crime. A young person may also be exploited. The exercise makes no finding about liability, so it neither blames nor promises "not your fault". New wording keeps the warmth without the promise: "don't move it. Tell your bank now", "Quick action helps, even if you feel embarrassed", "Tell them everything, even if you're worried". The adult note now says "You did the right thing telling me, and this happens to careful people." (CLM-2935)
2. **Reporting was missing (Session 8, 15 to 18).** The course told learners to tell their bank but never how to report. Added, with an adult: forward scam texts to 7726 for free; report to Report Fraud online or on 0300 123 2040 (Report Fraud replaced Action Fraud); in Scotland, Police Scotland on 101. The paragraph adapts Ofcom's SMS and fraud advice; it is not a quotation. (CLM-2934)
3. **Grandparent scam (Session 9, 15 to 18).** "It's not their fault" became "Anyone can be caught out, so keep it kind." Same kindness, no claim about blame. (CLM-2939)

## Depth added: what to do if it has already gone wrong

The 12 to 18 routes of Sessions 4, 7 and 8 already covered this. Four places did not:

- Session 1, all routes: "If you already did what it asked, tell a grown-up now. Telling quickly helps." (CLM-2936)
- Session 4, 8 to 11: "If I already typed it in, I tell my grown-up straight away. We can look at deleting it together." (CLM-2937)
- Sessions 6 and 7, 8 to 11 and 12 to 14: "If I already shared it, I tell the people I sent it to that it might not be right." (CLM-2938)

## Checked and left alone

- Courier fee, bank app notification, payroll, marketplace code: advice matches Ofcom and Take Five (use the app, site or number you already have; a code stays private).
- "£400 sent by mistake": tell the bank, don't send it on. Matches the NCA mule guidance.
- Round 1 only (historical): no emergency wording (999) was added then. Later rounds added 999 lines, which need a human editor's sign-off before merge.

## Status

All new and changed lines are pending-ben in content/claims/register.json. CLM-232 (full course copy and 683 scenes) was regenerated. At that revision (historical, round 1) 1,032 tests passed, along with tsc, content-lint and the claims check (553 claims).

## Round 2: Astra advice review (20 Dec 2026, FAIL, 8 blockers, 17 should-fix)

Review: /mnt/project-files/astra-advice-review-pr349.md. Round two added help and recovery copy. Astra's second review (below) found print, route and evidence gaps that were still open, return cards without wording coverage and session scripts out of step. Summary of what round two changed:

- **Help is never more than one step away.** New `components/course/help.tsx`: a Help now box (999, 101, an adult you trust or another one, Childline, the bank, Report Fraud, Police Scotland, 7726, report@phishing.gov.uk, "a reply may take time") on every course page and printed at the top of every paper version, outside the answer key. A "Help now" link sits beside Stop. End steps now print, so the rule and recovery steps reach the sheet. Practice numbers are labelled pretend, don't dial. The 999 line needs a human editor's sign-off before merge.
- **Disclosure** follows NSPCC guidance: stop, "Thank you for telling me. I'm listening. You did the right thing.", don't investigate, promise secrecy or confront, say who you'll tell, children's services or police if abuse is suspected, NSPCC Helpline 0808 800 5000. A child can always tell a different adult.
- **Shared recovery wording** in `components/course/recovery.ts`, defined once: codes and logins (NCSC account recovery), money already gone (bank first, no need to wait for an adult at 12 to 18, gift cards), reporting by nation, what to do if you only opened a link, money muling (NCA; the course no longer decides liability either way), recruiter reporting, secret chats and requests to meet, pressure or threats over photos, AI data already sent, coursework repair (JCQ, Qualifications Scotland), ID or location already given, change of collector, correcting a mistake (Full Fact), and a source check beyond matching words.
- **Safeguarding hold (G2).** Secret chats and pressure for photos are covered with signpost wording only (tell an adult now, report and block, the person pressuring you is responsible), pointing to /emergency for CEOP, police and Report Remove. Naming sexual harms in the course itself waits for Ben's G2 decision.
- **Case fixes:** impersonation reporting, matched recovery for tapped links, payroll and posted items, independent callbacks (no redial, another phone or a clear line, 159 only if your bank and provider take part), low-risk messages no longer called genuine, age and permission checks before any real chatbot, the personal statement prompt no longer implies the AI already holds health details, passport and timetable requests, spelling help and group permission, coursework repair, Apollo and Eiffel cards, snail and dog summaries, older photos versus "real", permission to use pictures and clips, supervised pond counting, the exam fee deadline, and memory prompts replaced by say, point or pass.

Still open: the session scripts of record (`docs/content/course/session-*.md`) need a sync pass to match the code; CLM-232 holds the exact rendered copy meanwhile.

## Round 3: fixes for Astra's second advice review (20 Dec 2026, FAIL 5/10, 5 blockers)

Review: /mnt/project-files/astra-advice-review-pr349-round2.md. Closed by Astra: 19, 23, 24, 27. Held for Ben: G2 (3, 4) and the human editor's 999 sign-off. Fixed in this round:

- **Suspect phone first (blocker 1).** Help now and every recovery ending now say: opened the link on your phone? Close it and don't use that phone for banking until it's been checked. Then the branches: nothing entered or downloaded, a file downloaded, anything installed, a password typed (change it from a different trusted device). Bank calls happen from another phone. 8 to 11: "Close it and tell a grown-up now. Ask them to use another phone for the bank." (Round 3 found this order wrong: the bank must come before any scan. Corrected in round 4.)
- **Split by what escaped (blocker 2).** Bank code, card details or money: the bank. Gift card: the shop or card company. School or work login: their IT team. Any other code: open the service yourself and start account recovery, then change reused passwords, sign out other devices, two-step verification, remove email forwarding rules you didn't set, check purchases, warn contacts another way. On screen and paper for sessions 1, 8, 9 and 10 and the exemplar cards.
- **ID and location (blocker 3).** Astra's Scotland-correct ID paragraph, credit checks and the issuer. Separate home-and-school warning with "another adult you trust, such as a teacher". Club card follow-up in 9A.
- **Personal statement (blocker 4).** Nothing is sent until the whole draft is checked. The AI question is a practice card. The model answer keeps health, family and referee details out and writes the true example privately. The opening line no longer turns a family event into school. Recovery order: clear unsent text first. Team list follow-up in 4A.
- **Print (blocker 5).** The family plan's own print path now includes Help now, the adult disclosure note and keepwise.uk/emergency as text, with "If the worry is about the adult with you, tell another adult you trust. Childline 0800 1111."
- **Should-fix 6 to 18, 20 to 22, 25, 26, 28:** live crime (999/101) before fraud reports, reporting by nation, 7726 for caller numbers; independent callbacks in the cases Astra named ("We don't know who would answer... If someone else might have that phone"; round 3 found more cases, fixed in round 4); gate code access; money muling plan without liability judgements; wages, cash and posted items; collection only when staff confirm, with a no-answer branch, and a locked door at home; Report Harmful Content after 48 hours; a cautious choice now completes the step ("That works") instead of a retry; age, permissions and task check before any real tool; Room 1, 3 and 4 wording; the avatar birthday rule; coursework repair for all ages, the paid seller and exam leaks; "For work covered by JCQ" and the Qualifications Scotland line; the reading-study teach-back; calibrated image evidence; who can agree to sharing (with an adult note on ages); corrections that reach the same people; neutral questions on paper; decisions not given away in the lead; spaced practice with a new case and the four tells.
- **Register.** CLM-2933 to 2964 updated to the new text, CLM-8452 withdrawn (merged into the single pressure signpost), CLM-2965 to 3003 added, including all 24 return cards with their choices and feedback. CLM-232 regenerated (683 scenes). All pending-ben.

Still open, by design: G2 safeguarding wording (Ben), the 999 lines (human editor), timing each route before publishing durations, and a full sync pass of the session scripts beyond the lines Astra named. Family outcomes, educator acceptance and return rates are unverified; no impact claim.

## Round 4: fixes for Astra's third advice review (20 Dec 2026, FAIL 5/10 across 11 lenses)

Review: /mnt/project-files/astra-advice-review-pr349-round3.md. Draft routes, paper pages and the optional return cards stay closed (course pages return 404 everywhere; KEEPWISE_COURSE_TRY_ANOTHER stays off) until this round is reviewed. Fixed in this round:

- **Collection (blocker 1).** "I show my teacher or group leader and stay with them. They use the contact details they hold. I only leave when staff confirm who can collect me. If nobody answers, I stay with staff while they follow the collection plan." Same wording in the routine, the sort ("Four messages"), the 10A case and the room-change case, which adds "If you feel uncomfortable, tell another adult. You don't have to go alone."
- **Bank before any scan (blocker 2), including the linked scam guide.** Help now, every recovery ending, /first-hour and /emergency (web and the offline app page) now put the bank first: money sent, payment approved, bank login, code or card details? Call your bank or payment provider now, on the number on your card or statement, from another phone if you can. Don't wait for a scan or for an adult. Then stop banking on the suspect phone, the mobile provider if someone may control it, then the scan and passwords. /first-hour step 2 puts the bank before 159, which is dialled yourself, and notes that charges vary.
- **Stolen codes (blocker 3).** ACCOUNT_STEPS (selected endings only at that revision; round 4 found Help now stopped early): secure email first (filters and forwarding rules), then other resets with unique passwords, sign out other devices, two-step verification, update devices, check bank activity. Children show a grown-up which service sent the code.
- **Hacked versus fake (blocker 4).** A real account taken over goes to the service's account recovery. A separate profile goes to impersonation reporting. Report Harmful Content is named only for what it covers, and /emergency says it doesn't handle hacked accounts.
- **Personal statement (blocker 5).** Pretend draft on paper with the tool check first. The referee step now asks what to leave out (the whole line), and the settings step shows a pretend settings card.
- **Cautious choices ask for a reason (blocker 7).** Every "fine" option (a cautious choice that also completes the step) now says so on the full route key (the sample and mixed-review keys followed in round 5) ("This also works. Ask for their reason before you continue.") and is never the model answer. More cautious options across sessions 1 to 10 and the mixed review became "fine".
- **Card and paper instructions registered (finding 6).** The return-card instruction ("Keep the help sheet with the cards… Adult, open the separate answer key after they choose."), the adult answer-sheet note, the separate "Print the adult answer sheet" button, "Read Help now", the in-memory practice note and the callback card lines are now claims.
- **Matched incident actions (finding 12).** Shared details, an ordinary group photo, a key photo or gate code, work data and paid essay offers each have a matched step at the ending or follow-up that needs it.
- **Paper and speech (finding 16).** The adult answer sheet prints separately with its own note, the four tells print, Help now has a Read aloud button and a "What happened?" split after the emergency lines.
- **Spaced practice (finding 17).** New "A week later" cases for 10B (rehearsal exit change) and 10C (payroll link). Retrieval after recall uses "Trouble · a deadline · a secret · an ask". Maker checks added to sessions 2 to 6.
- **Response modes (finding 18).** "Out loud" prompts now read "Say it, point, write or pass". Missions are private: "Choose a person and a day next week, privately. If they're busy, try another trusted adult."
- **Evidence and audit trail (finding 19).** CLM-2801 now uses Age UK (not the US FTC), CLM-2750 the UK government gaming advice and NCSC, CLM-2937 the ICO, CLM-2961 a separate source for the bank action. Earlier totals in this log are labelled historical. The session 8 script no longer repeats the mule example after the login prompt.
- **Privacy limit C12 (finding 20).** The optional practice rotates in memory only. It never writes a card number, and older saved numbers are dropped on read. CLM-176 and CLM-179 withdrawn; CLM-177 now reads "Kept in this browser only: which sessions are finished, and the day."
- **Register.** Changed lines updated in place (CLM-177, 711, 902 to 904, 2624, 2856, 2924, 2934, 2941 to 2943, 2950 to 2955, 2957, 2959, 2960, 2962, 2965, 2966, 2968 to 2970, 2974, 2975, 2977, 2978). CLM-3004 to 3029 added (3006 unused). CLM-232 regenerated. All pending-ben.

Status at this revision: the register holds 642 claims (459 pending-ben) and CLM-232 holds 683 scenes. The optional card bodies and answers are recorded separately. Some recovery branches, printed instructions, evidence links and scripts may still be outstanding. Approval and release remain held.

Still open, by design: G2 safeguarding wording (Ben), the 999 lines on the course, /first-hour, /emergency and the offline app page (human editor), timing each actual route before publishing durations, and the /emergency "Last checked 3 July 2026" date, which needs someone to re-open every destination before it changes. Family outcomes, educator acceptance and return rates are unverified; no impact claim.

### Round 4 addendum (20 Dec 2026, evening)

- **/emergency re-checked (historical: the date change was reverted in round 4, and the public pages match `ultimate`).** Every destination re-opened on 20 Dec 2026: CEOP (does not handle bullying, fake accounts or hacking; 999 in danger), Report Remove (Childline and IWF, under-18s, fakes and AI images included; IWF closed 24 Dec to 4 Jan), Take It Down (NCMEC), Report Fraud (0300 123 2040; England, Wales and Northern Ireland; Scotland via 101; replaced Action Fraud), Report Harmful Content (reduced service since April 2025; eight harm types, hacking not among them; under-13s via a parent), Childline (0800 1111, free, 24/7, under-19s per NHS), NSPCC Helpline (0808 800 5000, phone Mon to Fri 10am to 4pm, email 11am to 4pm daily), Samaritans (116 123, free, 24/7), Shout (85258, 24/7), Police.uk (999 and 101), the NCA and CEOP sextortion advice (don't pay; paying may bring more demands; not your fault), GOV.UK sharing-nudes guidance (never view, copy, save or ask a child to send), and nidirect (Gateway teams in Northern Ireland). One wording change: Report Remove "helps under-18s get an image removed, including one that might be shared" (was "removed or pre-emptively blocked", which the Childline page does not state). Web and offline app pages match. "Last checked" is now 20 December 2026.
- **Route timing.** Desk estimate only: docs/content/course/route-timing-estimate-2026-12-20.md. Unmeasured minute figures removed from route introductions and the course page.

## Round 5: fixes for Astra's fourth advice review (20 Dec 2026, FAIL 5/10, 6 blockers)

Review: /mnt/project-files/astra-advice-review-pr349-round4.md. Course pages stay 404 and the try-another switch stays off.

- **Public help held (blocker 1).** /first-hour, /emergency and mobile/www/emergency.html are back to the approved text on `ultimate` (CLM-901 to 904 restored). The proposed wording, with Astra's sentences, is held in docs/content/course/public-help-held-2026-12-20.md until it is registered against each surface, approved by Ben, signed off by a human editor for the 999 lines, and compared with the public render. "Last checked 3 July 2026" stays until that comparison.
- **Spent codes and pending payments (blockers 2 and 3).** Help now is now in this order: 999, an adult you trust ("If you're under 19, you can call Childline"), disconnect a device someone else can control, approved payments and shared bank codes to the bank, the suspect link by device type, school or work logins and other codes from a different trusted device, a "Get my account back" section, gift cards, a hacked account versus a fake profile, reporting by nation, then forwarding. The same text is in OPENED, ACCOUNT_STEPS and PAID. 4B and 4C endings now include the account steps.
- **Read Help now (blocker 4).** It reads the whole box: the incident lines, the pretend-number warning, the adult's response with the NSPCC hours, and "keepwise dot UK slash emergency".
- **Paper (blocker 5).** On paper, each guidance step is replaced by "Adult: read this step from the answer sheet now", at the same number. The answer sheet now carries every teaching point in order ("Read this together before the next case"). The JCQ rules and the 4A tool check print with the questions. Both sheets say they can point, pass, ask for an example or stop. The sample and mixed-review keys now show the cautious-choice prompt.
- **Return cards (blocker 6).** The choir and tabletop feedback now use Astra's wording. The copy arrays were regenerated from code, and ROOM_ACCESS matches the card. The pause step and both listening states are registered.
- **Should-fix items 7 to 19.**
  - Callbacks: another phone or a clear line, no answer, and someone else might have that phone.
  - Vouchers, the payroll stop and the cash fraud route. A payroll clue replaces the mule clue in 10C.
  - Text versus app reporting.
  - ID with the bank first, and home as the exception.
  - "No employer named? Leave the passport out."
  - Tool conditions on the standalone AI cards. The maker prompt now uses only a made-up name.
  - Personal statement: Jordan's facts, the referee line, the first name, and the settings answer.
  - Seller report, and "Check the awarding body and the rules for this task".
  - "30 gig posters". The poster maker check now includes both texts. "Drop it; plan and write what I really did".
  - Image permission waits for confirmation. The caption establishes only the date. Corroboration means a separate check.
  - Reasonable checks are now "fine", with "Which detail matches the plan? Point to it, say it or pass".
  - Ordering cards start in a wrong order. 10A answer positions are 2/2/1 and 10B 2/2/3. The hang-up step asks where to find a number.
  - Family plan: the collection rule prints outside the blanks. The mission is private. Collection wording updated. Return cases, script, accessible rehearsal and assessment order still need comparison.
- **Register.** Changed lines are updated in place. CLM-3030 to 3040 were added. CLM-232 was regenerated. Every new or changed course line is pending-ben.

Status at this revision: 653 claims, including 470 pending Ben's approval, and 683 scenes. Account recovery is complete in Help now and in the endings that need it. The full route, sample and mixed keys have the reason prompt. Print, speech, scripts and linked advice still need a human comparison. Astra's C-level items 18 (return exercise testing the taught action) and 19 (splitting long recovery paragraphs to three sentences) are only partly done. Approval and release remain held.


## Round 6 fixes (Astra advice round 5, FAIL 5/10)

Review: /mnt/project-files/astra-advice-review-pr349-round5.md. Course pages stay 404 and the try-another switch stays off. The three public help files are unchanged and match `ultimate`.

- **Route A codes (blocker 1).** The young lines now say: close the page, tell a grown-up, show which app sent the code, don't read it out. Bank code, bank login, card details or a payment go to the bank from another phone. Game or app codes go to that service from another trusted device. School logins go to school. "Bank code, bank login or card details" is used throughout.
- **Session 8 wrong choice (blocker 2).** The consequence is now "Close it. If you typed a password, use another device you trust to get the account back now." Help now and the account steps start with a device someone can control, then the bank, then account recovery, then the scan.
- **Callback card (blocker 3).** The take-home card prints the disconnect and bank lines, including approved payments, and "Don't wait for a debit, a scan or an adult". The taxi and bus checks hang up, use another phone or a clear line, try another trusted person if nobody answers, and don't pay while checking.
- **Public help (blockers 4 and 5, findings 9 and 22).** The held proposal is now complete, sequential copy for both pages: bank first, the line check before the bank call, "159 won't call you", spent codes recovered from a different device, no in-app card freeze, no "keep it safe", hacked accounts kept away from Report Harmful Content, and new sextortion, image, grooming and CEOP cards. The directory adds the Shout keyword, the NSPCC email note and the Report Remove holiday wording. It is still held for registration, Ben's approval, editor sign-off and a render comparison.
- **Register (blocker 6).** 38 new pending claims, CLM-3041 to 3078: every new Help now line and heading, the player states ("Time to pause", "Another message", "Skip this step", "Read aloud with this device", "Voice unavailable. You can keep reading on screen.", "Change route or restart", "Choose a full session route" and the restart, example and replay labels), the paper "Pause here" pointer, the printed adult prompt and the JCQ record line. An inventory match is not approval.
- **Base approvals (note 20).** CLM-900 to 907 and 971 are restored to their `ultimate` records (approved by Ben on 19 Dec 2026). The wording, sources and scope are identical. No approval was carried over to changed text.
- **Should-fix 7 to 15.**
  - Wages: a valid wage is stopped only if the destination changed without agreement.
  - Cash: Scotland "lives in or happened there".
  - Reporting and money-mule wording now in Help now.
  - The tool check comes before every independent tool case and loose card.
  - "A face and a uniform could help someone recognise you or your school."
  - The 4C settings card comes before the answer.
  - JCQ is now split into awarding body, record, submission and sanctions.
  - Image use is separated from evidence.
  - "I'll use my book instead" and other declines are accepted. "Asking is never wrong" before a retry is now "Asking can help". "Rejecting everything has a cost" is gone.
  - Missing premises are added: Quiz help, the £4.20 café entry, "You haven't entered a draw", the evening waiting list, the crop clue and the bowling turns.
- **Should-fix 16 to 19 (partly).**
  - 10B's four-option keys move from 1/0/2/1 to 1/1/1/1. Full balance across all 37 groups is still open.
  - The tells check now asks for unaided recall first. The wider return-testing redesign (finding 17) is still open.
  - Help now has short headings, and "Read Help now" is on the opening box.
  - Paper guidance prints "Pause here" and "read the matching step in the adult key now". The printed adult prompt comes before play.
  - Session 10's script uses the player's routines, adds the B and C week-later cases and uses the formal return order. The session 8 script carries the payroll action. The README storage line is corrected.
- **Notes 20 and 23.** "Of 691 claims, 499 are pending Ben's approval. The course inventory has 686 scenes. The active player and the public register still need reconciliation." CLM-901 to 904 now match `ultimate` in both wording and status.

Status at that revision: tsc, content-lint, the claims check and the full suite passed (4,708 tests).

### Findings 16 and 17 completed (same day)

- **Key balance (16).** The model answer's position now differs by at most one within every group of session, route and option count: 37 groups, in both the core and full courses. The model answer is the single longest option at most ceil(items ÷ options) times. (Round 6 addendum: at that revision core passed both checks and full passed the length check, but full positions still needed adjusting in 3A, 4A and 6A, because the test missed the worked examples. Fixed in round 7 below.) This needed 119 option reorders and 8 label edits. The script option lists follow the player order. `tests/course/key-balance.test.ts` keeps both rules.
- **Return testing (17).**
  - From session 3, a second recall asks about a skill from two sessions earlier.
  - Sessions 1 and 7 to 10 now have maker checks.
  - Session 7 B and C compare three inert results, each with a publisher, date and excerpt.
  - The tells check starts with unaided recall. (Round 6 addendum: not true at that revision, because the endings showed the answer in the same turn. Fixed in round 7 below.)
  - With the full course on, sessions 2 to 9 get a different paper case for a real seven-day return. Some cases are genuine. There is no tracking, and the key records what changed.
  - Code: `components/course/returns.ts`. Claims CLM-3079 to 3146 are pending-ben. CLM-232 now holds 692 scenes.
- Still open: a human comparison of print, speech and render. The standalone plan still lacks the trigger, action, private person and day.

Status at this revision: 759 claims, including 567 pending Ben's approval. tsc, content-lint, the claims check and the full suite pass.

## Round 7 fixes (Astra advice round 6 and addendum, FAIL 5/10)

Source: `astra-advice-review-pr349-round6.md` and its addendum. Every item was acted on. Emergency wording (999) still needs a human editor, and G2 is still Ben's call.

- **Blockers 1 and 2 (lost card details, a device someone controls).** Session 8 B and C now say to call the bank or card provider now, using the number on the card or statement, before anything about the parcel. Game and reading-challenge login misses say to recover the account from a different trusted device now, and to tell school IT for a school login. A "What if…" recovery follow-up now shows straight after a risky miss, not only after the right answer. Help now and `recovery.ts` now separate "Someone can see or control my screen" from "Only opened a link", put account recovery before any scan, and keep bank, school and game codes distinct.
- **Blocker 3 (Read Help now).** The opening Read Help now works before a route is chosen. It has Pause, Resume and Stop, the failed-voice line, and a "Hear this section" button for each section. A test covers it.
- **Blocker 4 (a low-risk request can't prove the sender).** Session 1 B and session 9 C use the reviewer's wording. The plan line is now "I check what it asks me to do, even when the details fit."
- **Blocker 5.** Course help puts "For impersonation or bullying only" before the escalation. The public pages are unchanged in this PR. The held proposal carries the reviewer's wording (line check before the callback, hacked versus impersonation, image card routing), and its line 3 no longer calls CLM-901 to 904 pending.
- **Blocker 6 (exact variants).** "Your checking steps", "Messages to sort", the order-button name, "Keep playing … at step …", "Restart on ", the step counter, the joined spoken adult introduction, "Hear this section" and every new Help, recovery, return and seven-day line are registered as pending-ben (CLM-349-501 and up), with the expansions named in scope. Generic one-word controls are left to CLM-232 so they don't collide with other pages.
- **Should-fix 11 to 22.** Applied: help lines split to at most three sentences (the long end cards are not yet shortened), PAID_OFFER and WORK_DATA reworded, tool-use prefixes on the practice prompts, phrase steps show and read the whole made-up message first, script prompts offer point, write, say or pass, session 10 routines regenerated from data, audit line 93 marked historical.
- **Addendum 16 (answer positions).** The balance test now counts the routes as both pages assemble them, with the worked examples. 3A, 4A and 6A openings now start with the model answer. Core and full pass both checks in all 37 groups. The README states the rule as ceil(items ÷ options).
- **Addendum 17 (recall and transfer).** No ending shows the warning signs. Sessions 7 to 10 open with "Which warning signs can you remember? Point, say them or pass." The four signs and an applied example ("before it goes" sets a deadline) appear only on request and in the adult key. Session 1 C now has its own warning-signs card. Each "And before that" recall gives a clue first ("Try first, or pass. Need a clue? …") and the answer only on request. Session 10 adds the session 8 sign-in code recall. 7C adds the awarding-body rule.
- **Addendum 1 (comparing results).** 7B and 7C now have three steps: point to the repeat, choose whoever runs the pool or event and the words that change the decision, then a newer update from the same source. The pool result is labelled "Town pool operator · council leisure service · updated Monday". Speech reads the post before the results. The session 7 script and decision table (7B.R1 to 7C.R3) carry the prompts and keys.
- **Addendum 2 and 6 (seven-day return).** `components/course/seven-day.ts` holds one reserved case per session, 1 to 9, used nowhere else. The paper page leaves it off the day-one print and gives it a separate "Print the seven-day page" button, opening with "Keep this page aside. Open it together in about seven days." Each case has a key naming what changed. The jump button now reads "Practise a pretend week now". Saving statements now say "We don't save your practice answers. If you mark this session finished, this browser keeps the session and day."
- **Claims.** 60 replaced lines withdrawn (4 composite lines that still render across split paragraphs were removed instead). CLM-232 regenerated: 704 scenes.

Status at this revision: 963 claims, including 716 pending Ben's approval. tsc, content-lint, claims lint, the claims check and the full suite pass.


## Round 8 fixes (Astra advice round 7, FAIL 5/10)

Source: `astra-advice-review-pr349-round7.md`. The emergency wording (999) still needs a human editor, and G2 is still Ben's call.

- **Blocker 1 (disconnect step missing from route endings).** The screen line is now first in every course repair set and in Help now: "Can someone see or control your screen? Disconnect that device from the internet now. Borrow another phone or get help in person." The young-route sets begin with "If someone can use your screen, stop and get a grown-up to disconnect it."
- **Blocker 2 (bank code on the wrong branch).** Help now and the repair sets put a bank login, bank code, card details, an approved payment or a seen bank screen on the bank branch, with a call to the bank now, even if nothing has left the account. Other passwords and sign-in codes go to the service's own recovery from a different device you trust.
- **Blocker 3 (parcel before bank on the paid branch).** In session 8, each pay option carries a repair (call the bank or card provider first), and the scene says "The parcel can wait."
- **Blocker 4 (recovery missing on some paths).** A new `repair` field on risky options appears first in the feedback. It applies on screen, in speech and in the paper key, in both the core and full courses. It now covers the S1 essay and till, the S8 parcel, payroll, game login and reading alert, the S9 bus, friend login and bike sign-in, and the S10 payroll. A "What if" follow-up shows with the repair as soon as a risky choice is made.
- **Blocker 5 (venue change taught as asking for nothing).** The S9 seven-day case now has the grown-up confirm the change on the usual club page. The model answer agrees how to get there and who will meet them. A reply to the sender is marked as unable to prove who sent the message. Decision table 8A.5 and 8B.7 are updated.
- **Blocker 6 (invented refund route).** The S7 changed-fact step now says the notice names no deadline and no payer. The model answer tells friends that Saturday is off and that ticket holders get an email about refunds. It also says to use the original booking and leave unexpected refund links alone.
- **Blocker 7 (public wording not registered).** All new and changed strings are registered as CLM-6229 to 6292 (pending-ben). The S5 lead claims CLM-8424 to 2859 now carry the new leads. Thirty-seven replaced round 6 lines that were never approved are deleted. Seven older lines are withdrawn.
- **Blocker 8 (emergency destination conflicts with the lesson).** The public pages are unchanged in this PR. The urgent write-up of the live wording problems is the first section of `public-help-held-2026-12-20.md`, for Ben to decide on.
- **Blockers 9 to 11 and 23 (held proposal).** Fixed in the held doc:
  - The first-hour page no longer sends people back to a phone someone controls.
  - The blackmail card adds removal routes.
  - The harmful-content card keeps the other categories.
  - The school staff and CEOP lines are reworded.
- **Should-fix items.**
  - 12: the seven-day case is kept out of every other print, and its key prints separately.
  - 13: seven-day answer positions are 3/3/3, with shorter model answers.
  - 14: say-step clues are separate and come only after "Show a clue". Recall prompts end "Try first, or pass."
  - 15: the "Which card says it?" step shows its cards, and the bell line names what we haven't checked.
  - 16 to 20: privacy, save-failure and record-page wording; "can help" softening; the S4 statement stays private; the S5 JCQ wording on naming the tool and date is updated; Scotland now reads "Qualifications Scotland".
  - 21: disclosure steps are separate paragraphs.
  - 22: the paper lede now says "Pause here".
  - 24: maker checks 9 and 10 are rewritten.
- **Still open.**
  - The age mapping in the exemplar benchmark (24).
  - Shortening the long end cards (21).
  - A per-section "Hear this section" control in the in-lesson Help strip. The opening Read Help now has one.
  - A human comparison of print, speech and render.

Status at this revision: 988 claims, including 734 pending Ben's approval. tsc, content-lint, claims lint, the claims check, the full suite (4,714 tests) and the mobile tests (119) pass. CLM-232: 704 scenes.

### Round 8 follow-up: the three items left open

- **Age mapping (24).** `exemplar-benchmark.md` now has one row for each session and route (30 rows). Each row gives the UKCIS 2020 strand and printed page, the matched decision, acceptable evidence, a later application on another surface, and the gaps. The 2020 edition has no AI statement, no date statement, and no 11–14 or 14–18 identity or code statement, so rows that rely on these are marked as KeepWise extensions. The table is still pending age-specific educator review.
- **Long end cards (21).** End cards no longer repeat the full recovery blocks. They give one first action per Help now heading, with the screen disconnect first (`FIRST_STEPS` and `FIRST_STEPS_YOUNG` in `recovery.ts`, CLM-6293 to 6306). The complete steps stay one tap away in Help now and print in full on paper. The topic-specific lines stay in place. Word counts:
  - 1C: 1,024 down to 322.
  - 10C: 942 down to 443.
  - 8C: 811 down to 337.
  - 9B: 829 down to 509.
- **Help on the in-lesson destination (21).** The Help now box that the in-lesson link reaches (`HelpVoice.tsx`) now has "Hear this section", with Pause/Resume and Stop beside the section being read. It uses an on-device voice only, and the failed-voice line also sits beside that section. On screen, each section shows its first action, with "More steps" one tap away. Paper prints every line. Tests: `tests/course/help-brief.test.tsx`.
