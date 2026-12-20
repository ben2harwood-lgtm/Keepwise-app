# Course advice and fact audit, 20 Dec 2026

Scope: every fact, number and piece of advice in all 10 sessions of "AI, Fakes & What to Trust", read from the fully rendered course (all draft features on, 53,715 words). Each fact was checked against the current official UK page on 20 Dec 2026. Each piece of advice was tested against three questions: is it right in every case the course shows, is it defensible from a named source, and does the learner know what to do if it has already gone wrong.

## Facts checked

| Line in the course | Verdict | Source read 20 Dec 2026 | Claim |
|---|---|---|---|
| Some computer tools can copy how a voice sounds from a short recording | Holds. "Short" sits well within the source's "as little as 3 seconds". Swapped the US FTC source for UK ones. | Age UK, AI scams; Police Scotland, Voice cloning scams | CLM-2650 |
| A familiar name or number on screen doesn't prove who sent this | Holds. | Ofcom, Phone spoof scam ("Scammers can change their caller ID") | CLM-2800 |
| 159 for participating banks after an unexpected financial call | Holds. "Participating" matters: 159 covers listed banks and phone providers only. | Stop Scams UK, Get help now | CLM-2451 |
| If you can, call from a different phone | Holds. Was unsourced. | NatWest, Vishing ("in case the fraudster has kept the line open") | CLM-2933 (new) |
| JCQ: work must be your own; misuse is malpractice; penalties | Holds against the 20 Nov 2026 revision. | JCQ, AI Use in Assessments | CLM-2700, 2702 |
| JCQ: keep prompts and output in a form you can't edit | Was incomplete. JCQ also requires the record to be submitted with the work, and the original kept if AI changed it. Fixed. | JCQ, as above | CLM-2701 |
| Childline 0800 1111 | Holds. | Childline | existing |
| The NHS sleep figure (Session 2, 15 to 18) | Not asserted. It is a planted claim the learner is taught to hold until checked; the right answer writes only what the practice page says. No change. | n/a | CLM-232 |

## Advice fixed

1. **Money mules (Session 8, 15 to 18).** Three lines said "It's not your fault." The National Crime Agency's advice is to break off contact, not receive or move any money, and ask someone you trust. Moving money for others is a crime even when the person is also being exploited, so "not your fault" can't be defended in that case. New wording keeps the warmth without the promise: "don't move it. Tell your bank now", "Quick action helps, even if you feel embarrassed", "Tell them everything, even if you're worried". The adult note now says "You did the right thing telling me, and this happens to careful people." (CLM-2935)
2. **Reporting was missing (Session 8, 15 to 18).** The course told learners to tell their bank but never how to report. Added, with an adult: forward scam texts to 7726 for free; report to Report Fraud online or on 0300 123 2040 (Report Fraud replaced Action Fraud); in Scotland, Police Scotland on 101. Wording follows Ofcom's page exactly. (CLM-2934)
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
