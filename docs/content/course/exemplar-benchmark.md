# Course benchmark against exemplar courses (19 Dec 2026)

Status: desk benchmark by Claude of "AI, Fakes & What to Trust" as it stands with the open rebuild PRs
(320, 334, 339, 340, 341, 342) combined, plus the steps added with this document. No child or family has used
the course and no outside educator has read it. Scores are judgements on the course **design**. They are not
evidence that it works. Never describe the course as "expert reviewed" or "proven". Until families have used it,
the honest line is "built on published evidence".

## 1. The exemplars, and what each one teaches us

Chosen because each has published evaluation results, not because it is popular. Sources were opened on 19 Dec 2026.

| Exemplar | What it does well | What the evaluation found | What we take from it |
| --- | --- | --- | --- |
| **Civic Online Reasoning** (Stanford History Education Group, now Digital Inquiry Group) | Teaches the moves fact-checkers use: leave a site to find out who is behind it (lateral reading), look past the first or paid result (click restraint), find the original. | Randomised study, about 500 US high-school students, six 50-minute lessons: students were twice as likely to spot dubious websites, but still scored only half marks. Wineburg and colleagues, *Journal of Educational Psychology*, 2022. [Stanford summary](https://ed.stanford.edu/news/it-doesn-t-take-long-learn-how-spot-misinformation-online-stanford-study-finds) | Teach the expert move itself on a realistic surface, not a checklist. A short course can shift skill, but not all the way. |
| **Bad News / Go Viral!** and Google Jigsaw's prebunking videos (Cambridge Social Decision-Making Lab) | "Inoculation": name the manipulation technique and let people see a weak dose of it, often by playing the manipulator. | Bad News reduced how reliable people rated fake posts in four languages (Roozenbeek, van der Linden and Nygren, *HKS Misinformation Review*, 2020, [link](https://misinforeview.hks.harvard.edu/article/global-vaccination-badnews/)). 90-second technique videos improved recognition of manipulation, including in a YouTube field test (Roozenbeek and colleagues, *Science Advances*, 2022, [link](https://pmc.ncbi.nlm.nih.gov/articles/PMC9401631)). | Give the tricks names the family reuses, and let learners play the trickster once. |
| **The caution on inoculation** | | A reanalysis found the games mostly made people say "false" to everything, rather than telling true from false better (Modirrousta-Galian and Higham, *Journal of Experimental Psychology: General*, 2023, [link](https://eprints.soton.ac.uk/475360/)). | Every session needs cases where the right move is to trust, reply or use it. We teach discernment, not suspicion. |
| **Be Internet Awesome** (Google, with Interland) | Friendly, game-like, well-known primary curriculum. | Cluster randomised trial, 14 US schools, 1,072 pupils aged about 9 to 12: knowledge and confidence rose; the targeted behaviours did not change (Jones and colleagues, 2023, [link](https://link.springer.com/doi/10.1007/s40688-023-00465-5)). | Knowledge is not behaviour. Rehearse the action, make an if-then plan, and follow it up at home. |
| **Common Sense Digital Citizenship** (with Harvard Project Zero) | Dilemma-based lessons, thinking routines, family tips. | Quasi-experimental study, 15 US middle schools, report dated Oct 2026: knowledge rose at every grade; some behaviours (limiting app data, reconsidering posts, telling an adult) rose in grades 7 and 8 but not grade 6 (Jones and colleagues, University of New Hampshire, [report](https://www.unh.edu/ccrc/sites/default/files/media/2026-10/COMMON%20SENSE%20DIGITAL%20CITIZENSHIP%20EVAL%20FINAL%20REPORT%20FINAL.pdf)). | Younger children need a different, more concrete design, which our Together route already aims at. Results take time and follow-up. |
| **Education for a Connected World** (UK Council for Internet Safety, 2020) | The UK progression framework: eight strands with age-banded outcomes. [gov.uk](https://www.gov.uk/government/publications/education-for-a-connected-world) | A framework, not an evaluated course. | One map showing which strand each session serves (section 4). |

The learning-science backbone stays as in the education-rigour bar of 18 Dec 2026: practice testing and spacing
(Dunlosky and colleagues, 2013), the IES practice guide (2007), and EEF guidance on feedback. Limits: most of this
evidence comes from classrooms. For a family at home it is a design hypothesis.

## 2. The 10/10 rubric

Each dimension says what 10 looks like, anchored to an exemplar, and how to check it from the files.
A 10 on dimension 14 needs observed family use. Nothing else can stand in for that.

| # | Dimension | 10/10 looks like | Check |
| --- | --- | --- | --- |
| 1 | Decide first, case based | Every case asks for a decision before any rule. Realistic, fictional cases. | First step after recall is a choice; "What you just did" follows the first case. |
| 2 | Named tricks | The family shares names for the tricks (trouble, a deadline, a secret, an ask) and uses them in every session. | Tells named in session 1 and reused in later feedback and recall. |
| 3 | Discernment | Every route of every session has at least one case where the right move is to trust, reply or use it, and over-checking feedback never says checking is wrong. | Count "no check needed" decisions per route: 1 or more. |
| 4 | Expert moves | Learners practise lateral reading, click restraint and going to the original, on a surface that looks like the real thing. | Search-result cases for ages 12 and up in the source sessions. |
| 5 | Learner as maker | Learners play the trickster at least once, and teach the check back to someone. | A "be the trickster" case and a teach-back in every session. |
| 6 | Feedback and consequences | Every wrong or partial choice shows what happens next and gives a task. Hints never name the answer. | Consequence lines on every option; hint test. |
| 7 | Retrieval, spacing, interleaving | Recall at the start of each session, a real return a week later, mixed review across sessions. | Recall step, return hook, mixed review rounds. |
| 8 | Behaviour change | An if-then plan said aloud, a mission with a named person and a day, a family plan in session 10. | If-then and mission in every route. |
| 9 | Variety and real surfaces | At least three interaction shapes per session, and messages on a phone-like surface. | Step kinds per route. |
| 10 | Right size | Under 12 minutes a sitting for 8 to 11, under 20 for 12 to 18. Reading level by age. | Two-part split; word counts; reading grade. |
| 11 | Inclusion | Read aloud, paper version, keyboard route, easy-read, checked by real users. | Paper and read-aloud tests; user checks logged. |
| 12 | Safeguarding and calm | Disclosure script on every page, no held topics, fear never the lever, nothing stored beyond session and day. | Lint, tests, safeguarding notes. |
| 13 | Curriculum coherence | One map from each session to the UK framework, with a stated progression. | Section 4 below. |
| 14 | Evidence of impact | Observed family testing and the four-week unseen check, scored for discernment (risky and genuine cases separately). | Pilot results. |

## 3. Scores

"Today" is `ultimate` at 400e93e with the course features as they ship (flags off). "Rebuild" is the open
rebuild PRs combined. "This PR" adds the steps below. Where a feature is built but off, the score assumes it is on
and says so; with the flags off the course scores lower on 6, 7, 9 and 10.

| # | Dimension | Today | Rebuild | This PR | What still stops a 10 |
| --- | --- | --- | --- | --- | --- |
| 1 | Decide first | 8 | 9 | 9 | Observed use. |
| 2 | Named tricks | 6 | 7 | 8 | The four tells should sit on a card in every session, not only in feedback and recall. |
| 3 | Discernment | 5 | 6 | 9 | Every route now has a case where no check is needed. The four-week sealed set is 7 risky to 2 genuine for two routes; the next sealed set should be closer to even. |
| 4 | Expert moves | 6 | 6 | 8 | Lateral reading added for 12 to 18 in sessions 3 and 7. A real search surface (not cards) would make it 9. |
| 5 | Learner as maker | 5 | 7 | 8 | Trickster case added in session 6 for 12 to 18. Together has role swap in session 1 only. |
| 6 | Feedback and consequences | 7 (off) | 8 (off) | 8 | On in preview and study builds through `NEXT_PUBLIC_COURSE_FULL` ([features](../../../components/course/features.md)). Observed use. |
| 7 | Retrieval and spacing | 5 | 8 | 9 | Mixed review now on in preview and study. Try-another stays off until the KW152 update. |
| 8 | Behaviour change | 6 | 9 | 9 | Observed use. |
| 9 | Variety and surfaces | 5 | 5 | 8 | Tap the phrase, order and sort now in sessions 2 to 9 (on in preview and study). A real search surface for lateral reading would add more. |
| 10 | Right size | 5 | 7 (off) | 8 | Two sittings for 8 to 11 on in preview and study. Sessions are now 13 to 19 steps, so timings need a stopwatch run. |
| 11 | Inclusion | 6 | 7 | 7 | Screen-reader and dyslexia checks by real users; easy-read version. |
| 12 | Safeguarding and calm | 8 | 9 | 9 | Outside safeguarding read is Ben's call. |
| 13 | Curriculum coherence | 6 | 6 | 8 | Map added below. Online bullying and self-image sit in the Academy, not the course. |
| 14 | Evidence of impact | 2 | 2 | 2 | Pilot and observed family testing. |

Design average (1 to 13): today 6.0, rebuild 7.2, this PR 8.3. The built features are on in the preview and study builds;
the live site does not set the switch and the course stays off the launch lists.
The path to 10 is in section 6.

## 4. Curriculum map: Education for a Connected World strands

| Session | Main strand | Also serves |
| --- | --- | --- |
| 1 The voice and the ask | Privacy and security | Online relationships; Managing online information |
| 2 AI writes, it doesn't know | Managing online information | Copyright and ownership (citing sources) |
| 3 A source can exist | Managing online information | |
| 4 What never goes in | Privacy and security | Online reputation |
| 5 AI and schoolwork | Copyright and ownership | Managing online information |
| 6 Real, changed or can't tell yet | Managing online information | Self-image and identity (edited images) |
| 7 Who posted it first | Managing online information | Online reputation (corrections) |
| 8 The code on your phone | Privacy and security | |
| 9 When you can't tell | Online relationships | Health, wellbeing and lifestyle (asking for help) |
| 10 Our family plan | All of the above | Health, wellbeing and lifestyle |

Not covered by the course: Online bullying (Academy tracks cover cyberbullying) and most of Self-image and identity.
Progression: each session runs the same routine at three levels. Together (8 to 11) practises the action with an
adult; Alongside (12 to 14) adds evidence and labels; Hard cases (15 to 18) adds money, work, study and judging sources.

## 5. What this PR adds (all wording is new and needs Ben's card)

All in [`components/course/exemplar-steps.ts`](../../../components/course/exemplar-steps.ts), each spread in just before the
week-later case. Rows are in the [decision table](decision-table.md) with suffixes C, L and T.

- **No check needed (14 routes).** Every route that had no case where trusting was right now has one: a goldfish name
  idea, a party theme, a shift-swap email the learner wrote, a library poster, a council timetable, a French quiz, a
  cover-letter line, a times-tables app, a spelling-and-grammar rule, the school's own trip photo, the school's own
  sports-day post, a sign-in code the learner asked for, a password reset they started, and a text from Grandad.
  Over-checking options say "Checking is never wrong" and then why it isn't needed here.
- **Lateral reading (3 routes, ages 12 to 18).** Search results for a science site, a screen-health "institute" and a
  news-style account. The right first click is what others say about the source, not its own About page, the advert
  at the top, or how many people liked it.
- **Be the trickster (2 routes, ages 12 to 18).** Pick the caption that would mislead most on a real photo or clip,
  then name the check that catches it (the first upload and its date).

## 6. The path to 10

1. Ben approves the wording on the rebuild PRs and this one. Neon reviews (Tier 2).
2. Done in this PR for preview and study: consequences, hints, worked examples, interactions, mixed review and two sittings,
   under one switch. Try-another waits for the KW152 update.
3. Done in this PR: tap the phrase, order and sort in sessions 2 to 9.
4. Put the four tells on a card in every session's opening.
5. Stopwatch run of each route; split any 8 to 11 sitting over 12 minutes.
6. Real-user screen-reader and dyslexia checks; easy-read version of session 1.
7. Observed family testing, then the four-week check, scored for risky and genuine cases separately.
