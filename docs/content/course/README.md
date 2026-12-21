# AI, Fakes & What to Trust: session scripts

The flagship family course (FIN-FLAGSHIP). Outline and decisions: https://claude.ai/artifact/6Vrkcg4o4N4v7ywTEekwUy

All scripts are **drafts**. The session and paper entry points return 404, including on preview and study.
The adjacent draft components are for offline review. Reconnect only after wording and release checks pass
and verify private access before sharing any review link. Study output remains unverified.

Planned pages outside the launch list include
`/course` (progress path and certificate; progress is opt-in and kept on the device only, in `lib/course/progress.ts`),
`/course/record` (paper record, nothing stored), `/course/the-voice-and-the-ask` (free sample) and
`/course/<session>` for sessions 2 to 10, each with a `/paper` version (adult key on screen only). Answers stay
in the player's memory. Step data: `components/course/session-01.ts` and `components/course/sessions/`, kept in step
with the scripts.

**Sign-off (decided by Ben, 7 Dec 2026):** Ben is the course's named educator and safeguarding lead and signs off each
session. Family testing (ages 8 to 18) waits until the course is finished. Copy never says "expert reviewed".

### Before involving children

1. **Recruitment is on hold.** Finish the course and have adults check the sessions first. Before inviting children,
   Ben must confirm the testing sequence and record the safeguarding, age suitability, education, accessibility and
   privacy reviews for the proposed study. A working study site or a session pilot does not authorise recruitment.
2. **Before each session**, obtain parental consent and the child's own assent. Explain that either can stop
   immediately, without giving a reason. If either declines or changes their mind, stop. Follow the
   [assessment plan](assessment.md) and keep observations anonymous.
3. **Before release**, check the results for each age route. Each session still needs Ben's sign-off, the safeguarding,
   educator and accessibility reviewer checks and the 10/10 checks. Keep the course out of R0 and R1 pending
   safeguarding, audience and privacy decisions. Child-alone versions also wait for G2 and the KW152 children's
   privacy assessment.

| # | Session | File |
| --- | --- | --- |
| 1 | The voice and the ask (free sample) | `session-01-the-voice-and-the-ask.md` |
| 2 | AI writes, it doesn't know | `session-02-ai-writes-it-doesnt-know.md` |
| 3 | A source can exist and still not back the claim | `session-03-a-source-can-exist.md` |
| 4 | What never goes in | `session-04-what-never-goes-in.md` |
| 5 | AI and schoolwork | `session-05-ai-and-schoolwork.md` |
| 6 | Real, changed or can't tell yet | `session-06-real-changed-or-cant-tell-yet.md` |
| 7 | Who posted it first | `session-07-who-posted-it-first.md` |
| 8 | The code on your phone | `session-08-the-code-on-your-phone.md` |
| 9 | When you can't tell | `session-09-when-you-cant-tell.md` |
| 10 | Our family plan (and the certificate) | `session-10-our-family-plan.md` |
| Held | AI that acts like a friend | Not written: waits for the safeguarding review (G2) |

Age routes: A Together (8 to 11, co-play), B Alongside (12 to 14), C Hard cases (15 to 18). Answers are "forward or act",
"wait", "check somewhere else", with no scores. Routes may reword the three answers for the age group; each maps to one of the three. Source material: Own Mind / Workings AI Learning Lab in
`ben2harwood-lgtm/next-gen-learning-platform` (branch `integration/own-mind-reconciled-2026-08-21`) and the academy
tracks in `content/academy/`.

## Learning Review · 60-second demonstration

Internal walkthrough of session 1, Together, step 2. Start after “Wait, leave the code alone”.
Use the existing fictional contact book. The timings guide the demonstrator. Learners can take
as long as they need. No filming, recordings or voice acting.

| Time | Show on screen | Ask or observe |
| --- | --- | --- |
| 0–15 s | Read the contact choices without giving a hint. | “Which one would you choose? Who would answer?” |
| 15–30 s | Try replying to the new number. Read the outcome, then rewind. | Can you tell who received the reply? Check the outcome disappears on rewind. |
| 30–45 s | Call the contact saved before today. | What changed when you chose a different number? |
| 45–60 s | Continue to “What will you say?” Leave the example hidden. | Ask for a first sentence before showing the example. |

### Compare text first, optional listening last

1. Check the text alone against the paper case. Keep the same decision and feedback available
   when no voice works. Resolve any missing clues, early reveals or access barriers first.
2. Only after that check, start a fresh comparison with the same text, choices and order.
   Compare text alone with text plus optional **Read aloud**. Use fresh participants for each
   condition after approval. Someone who has seen the answer cannot supply a fresh first choice.
   Explain that the device reads the screen. Its voice is not evidence about the sender.
3. Compare unaided first choices and explanations of who receives each response. Check whether
   listening removes a reading barrier or creates confusion. Keep only aggregate observations.
   Remove media that helps neither access nor the decision. Hold expansion if evidence is missing.
   Apply the [pilot stopping rules](assessment.md#learning-review-pilot) and recruitment hold above.

### Evidence and remaining checks

The offline tests in `tests/course/front-door.test.tsx` use simulated voices. They check that
the same two actions are available before either outcome, speech starts only on request,
pause, resume, replay and stop work, and a failed voice leaves the text usable. The player
checks voice availability up front. No audio file is shipped or fetched (0 of 150 KB), and
the demonstration uses no paid media or paid speech service.

Still to verify on devices: use Tab and Enter through the controls, rewind and continue.
Check focus after Stop and on the next heading, screen-reader feedback, 200% zoom, actual
offline speech, no overlap after a step change and network bytes. Check the built route against
the [speed budget](../../../scripts/gate/README.md). No learner comparison or release approval is recorded here.

## For the adult running a session

Read this once before session 1. It's shown again, briefly, at the start of every session.

- **Anyone can stop or skip at any time.** Every case has a skip button and "We'll stop here" is always fine.
- **If your child tells you something worrying** (about a person, a message, an image, or how they feel), stop the
  activity and say: "Thank you for telling me. I'm listening. You did the right thing."
  If someone is in danger now, call 999 first. Otherwise, let them speak at their own pace, and ask only what you need
  to know to check whether anyone is in danger. Don't investigate or confront anyone, and don't promise to keep it
  secret. Don't view, ask to see, save, screenshot, copy or forward any pictures or videos. Tell them who you'll tell and what happens next. If you suspect abuse, contact your
  local children's services (in Scotland, your council's social work service; in Northern Ireland, the Gateway team at
  your local Health and Social Care Trust) or the police on 101. For advice about a child, call the NSPCC Helpline on
  0808 800 5000, Monday to Friday, 10am to 4pm. Children can call Childline free on 0800 1111. The
  [emergency signpost](/emergency) lists the right service. You don't need to have the answer.
- **If the worry is about you, the adult running it,** the child can tell a different adult they trust. The help box
  on every screen and every printed sheet says so.
  The player, the paper version and the first-session page all show this same wording, from `components/course/Disclosure.tsx`.
  Change it there and here together.
- **Children choose whom they trust.** In session 9, offer the example of a teacher outside home.
  Let them keep the choice private or pass. They can try another trusted adult if the first cannot help.
  Check the [Childline details](https://www.childline.org.uk/get-support/contacting-childline/) before approval.
- **Keep answers private.** Leave names, contact details, check words and worries out of the exercise.
- **Mistakes are part of it.** If your child chooses the risky option, use the retry; never tease or score.

## Return practice and answer positions (20 Dec 2026, Astra rounds 5 and 6)

The wording lives in `components/course/returns.ts` and `components/course/seven-day.ts`. The player, paper and speech use it directly. This script set describes it below. The session 7 script carries the comparison exercises and their adult keys.

- **Two recalls.** From session 3, every route asks one question from two sessions earlier ("And before that") after the usual "Last time" question. Session 3 recalls session 1, and so on up to session 10 recalling session 8 (a sign-in code). The prompt ends with "Try first, or pass. Need a clue?" and a clue for that session. The answer is shown only on request and in the adult key. For 15 to 18 in session 7, the answer adds the awarding-body rule for assessed work.
- **Warning signs, recalled before they are shown.** Sessions 7 to 10 open with "Which warning signs can you remember? Point, say them or pass." The four signs and an applied example appear only on request and in the adult key. Session 1 teaches the four signs on their own card in every route. No ending shows the signs any more.
- **Maker checks.** Every session now has one. Sessions 1 and 7 to 10 were added. The learner changes one detail on a pretend item, shows the adult what changes, then puts it back.
- **Comparing results.** Session 7 B and C add three steps before the week-later case. First, point to the result that repeats the claim. Second, choose the update from whoever runs the pool or event and point to the words that change the decision. Third, the same source posts a newer update, and the learner says what changes. The post is read before the results in every format.
- **A real seven-day return.** The in-session "A week later" case is still practice on the day, and its button reads "Practise a pretend week now". With the full course on, the paper page for sessions 1 to 9 adds **Seven days later**: one reserved case per session that appears nowhere else. It is left off the day-one print and has its own button, "Print the seven-day page". Each case has a key that names what changed and what a good answer does. Session 9's case is genuine. We don't save practice answers, and no new tracking is added. Session 10 keeps its four-week formal return.
- **Answer positions.** In each session, route and option count, the model answer's position differs by at most one. The model answer is the single longest option no more than ceil(items ÷ options) times. The check counts the routes as both pages assemble them, including the worked examples (`tests/course/key-balance.test.ts`). Core and full both pass (37 groups each, checked 20 Dec 2026). The option lists in these scripts follow the player order.

## Progress and privacy (requirements for the course player, Tier 2)

The progress path and certificate are built (Tier 2, Codex-reviewed 7 Dec 2026); the KW152 children's privacy
assessment is still to do.

For the proposed **Try another message** option, see the [KW152 study notes](../../study/STUDY-DEPLOY.md#kw152-notes-for-optional-return-practice).
Cards rotate while this page stays open. With tracking on, this browser stores completed sessions and their first
completion days. No answers or case numbers are stored. Leave this option off pending assessment.

1. **Progress shows only which sessions are done.** Ten steps, ticked when the family finishes. No scores, first
   choices, times, streaks or rankings in the shared view.
2. **Keep secrets and disclosures out of progress.** There are no text boxes for names, worries or answers.
3. **Use blank routines.** The warning precedes the spoken or pointed plan. Practice examples stay off the
   printed worksheet. Anyone with the paper or saved file may see it.
4. **The certificate is made on the device.** It has no names field.
   Wording: "Our family marked all ten sessions ... finished on [date]. It records completion, not a score or a
   measured skill." Public copy may describe what families practise; it must not claim they finish it, use it unaided
   or keep the skill until testing results exist.
5. **The 4-week rehearsal reminder is opt-in**, and the family chooses how it arrives.
6. **Measurement data is separate and anonymous** (see `assessment.md`): only with consent, never linked to names.
