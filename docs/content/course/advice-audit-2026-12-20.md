# Course advice and fact audit, 20 Dec 2026

Scope: every fact, number and piece of advice in all 10 sessions of "AI, Fakes & What to Trust", read from the fully rendered course with all draft features on. The facts in the table below were checked against current UK pages on 20 Dec 2026. Each piece of advice was tested against three questions: is it right in every case the course shows, is it defensible from a named source, and does the learner know what to do if it has already gone wrong.

## Facts checked

| Line in the course | Verdict | Source read 20 Dec 2026 | Claim |
|---|---|---|---|
| Some computer tools can copy how a voice sounds from a short recording | Holds. "Short" sits well within the source's "as little as 3 seconds". CLM-2650 now cites Age UK and Police Scotland. The full inventory (CLM-232) still lists some overseas references. | Age UK, AI scams; Police Scotland, Voice cloning scams | CLM-2650 |
| A familiar name or number on screen doesn't prove who sent this | Holds. | Ofcom, Phone spoof scam ("Scammers can change their caller ID") | CLM-2800 |
| 159 for participating banks after an unexpected financial call | Holds. "Participating" matters: 159 covers listed banks and phone providers only. | Stop Scams UK, Get help now | CLM-2451 |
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
- No emergency wording (999) was added. Emergency lines need a human editor's sign-off before merge.

## Status

All new and changed lines are pending-ben in content/claims/register.json. CLM-232 (full course copy and 683 scenes) was regenerated. 1,032 tests passed, along with tsc, content-lint and the claims check (553 claims).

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

- **Suspect phone first (blocker 1).** Help now and every recovery ending now say: opened the link on your phone? Close it and don't use that phone for banking until it's been checked. Then the branches: nothing entered or downloaded, a file downloaded, anything installed, a password typed (change it from a different trusted device). Bank calls happen from another phone. 8 to 11: "Close it and tell a grown-up now. Ask them to use another phone for the bank." Placed in sessions 1, 8, 9 and 10 before any bank instruction.
- **Split by what escaped (blocker 2).** Bank code, card details or money: the bank. Gift card: the shop or card company. School or work login: their IT team. Any other code: open the service yourself and start account recovery, then change reused passwords, sign out other devices, two-step verification, remove email forwarding rules you didn't set, check purchases, warn contacts another way. On screen and paper for sessions 1, 8, 9 and 10 and the exemplar cards.
- **ID and location (blocker 3).** Astra's Scotland-correct ID paragraph, credit checks and the issuer. Separate home-and-school warning with "another adult you trust, such as a teacher". Club card follow-up in 9A.
- **Personal statement (blocker 4).** Nothing is sent until the whole draft is checked. The AI question is a practice card. The model answer keeps health, family and referee details out and writes the true example privately. The opening line no longer turns a family event into school. Recovery order: clear unsent text first. Team list follow-up in 4A.
- **Print (blocker 5).** The family plan's own print path now includes Help now, the adult disclosure note and keepwise.uk/emergency as text, with "If the worry is about the adult with you, tell another adult you trust. Childline 0800 1111."
- **Should-fix 6 to 18, 20 to 22, 25, 26, 28:** live crime (999/101) before fraud reports, reporting by nation, 7726 for caller numbers; independent callbacks everywhere ("We don't know who would answer... If someone else might have that phone"); gate code access; money muling plan without liability judgements; wages, cash and posted items; collection only when staff confirm, with a no-answer branch, and a locked door at home; Report Harmful Content after 48 hours; a cautious choice now completes the step ("That works") instead of a retry; age, permissions and task check before any real tool; Room 1, 3 and 4 wording; the avatar birthday rule; coursework repair for all ages, the paid seller and exam leaks; "For work covered by JCQ" and the Qualifications Scotland line; the reading-study teach-back; calibrated image evidence; who can agree to sharing (with an adult note on ages); corrections that reach the same people; neutral questions on paper; decisions not given away in the lead; spaced practice with a new case and the four tells.
- **Register.** CLM-2933 to 2964 updated to the new text, CLM-2956 withdrawn (merged into the single pressure signpost), CLM-2965 to 3003 added, including all 24 return cards with their choices and feedback. CLM-232 regenerated (683 scenes). All pending-ben.

Still open, by design: G2 safeguarding wording (Ben), the 999 lines (human editor), timing each route before publishing durations, and a full sync pass of the session scripts beyond the lines Astra named. Family outcomes, educator acceptance and return rates are unverified; no impact claim.
