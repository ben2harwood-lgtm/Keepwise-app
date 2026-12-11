# Research library: design (rev 2.1)

Owner: thread "Build the KeepWise research library". Route: `/research` (not on the launch list; publishing is Ben's
call). Rev 1 was reviewed by a second AI model (Astra) on 11 Dec 2026: PASS WITH FIXES, 7 must-fixes. Rev 2 responded
to them. Astra's re-check of the build (11 Dec, `3b3f989`) was a FAIL: fixes 1 to 5 and 7 only partly met, 6 not met.
Rev 2.1 responded to that re-check; round 3 (`2503b44`) was a FAIL, closer. Rev 2.2 responded to round 3; round 4 (`dcf8b8f`) was a FAIL, close. Round 5 (`220a8d3`) was PASS WITH NOTES; rev 2.4 tidies its notes (split cumulative and quarterly refund claims, overlap and precision records, dates on every status). Rev 2.3 responded to round 4 (freshness promise and the Q8 deadline, see below; Q7 remaining-password advice, split chatbot figures, appraisal records). Whether each fix is now met is for the next review to say, not this document.

## Known gaps after rev 2.1 (honest list)

- **Source watcher coverage.** Closed by Team 10's PR 73: `scripts/sources/watch.mjs` now collects every URL in
  `content/research/sources.json` and keeps a separate figures hash, so a figures-only change raises a recheck. A
  raised recheck shows on the digest as "source changed". Public pages still make no weekly-watch claim until the
  workflow has run on the default branch; review dates remain the safeguard.
- **Check passages.** Model checks record result, date and notes, and every claim shows the reader its locator. The
  source passage is required for Ben's check (`ben.passage`) but not yet stored for model checks.
- **Free-text assertions.** Tests stop figures appearing outside registered claims, but can't judge every comparative
  word. Short answers are written to restate their linked claims; reviewers check the rest.
- **Served-page freshness (Q8 deadline).** Pages are built at deploy time and the Workers Static Assets cache can't
  revalidate, so the server-rendered status can't change by itself. Fix: `components/research/OverdueNotice.tsx`, a
  small client check, compares the reader's own clock with the review-due date after load and shows "Review overdue"
  on the digest and its home card once the date has passed (so Q8 reads overdue from 11 Jan 2027 on a 10 Jan
  deadline, with no rebuild). Without JavaScript, the printed due date and "read the sources themselves" still
  stand. Pages promise only that. A wrong device clock could hide or show the notice early; the printed date covers it.
- **Model-check records** keep result, date and note, not the passage or the exact wording reviewed.
- **Overlap and precision not measured.** DSIT and EYSTAG overlap, and Alberts precision, are recorded as "not measured by us" with how that limits the label; we don't count agreeing reviews as extra evidence.
- **Watcher and linked documents.** If only the URL of a document a source page links to changes (a replacement PDF), both watcher fingerprints stay the same (Team 10 told). Parliamentary steps are checked by hand.
- **Linked destinations.** `/first-hour` was unlinked from the fraud digest pending a safeguarding decision (it covers intimate images of under-18s). `/emergency` stays linked from the held-shelf note as the safety signpost.
- **Comprehension test and Ben's approval** are still to do before publication.
- **Overlapping studies.** Reviews drawing on the same studies are not yet flagged automatically.
- **Corrections.** The trust centre's 48-hour promise covers set-up steps. The library doesn't extend it: it promises
  a visible "being rechecked" state once checking starts and a logged correction. Extending the 48 hours is Ben's call.

## What it is

Plain-English digests of selected studies, official advice, statistics and law about family life online. Families
enter through **big-question digests** (one question parents actually ask, several sources brought together). The
trust centre's evidence cards (`content/evidence/`, Team 10) still explain why KeepWise gives a particular piece of
advice; digests link to them.

## The seven fixes, and where they live

1. **What a source is, separate from how sure we are.** `kind` on every source (research review, single study,
   official advice, official statistics, industry figures, survey, charity report, law) is shown as a description,
   never as a strength. `certainty` (Strong / Mixed / Limited) is used only for a research conclusion and always comes
   with a reason. Mixed means only "relevant studies found different results"; a consistent link with uncertain cause
   is Strong for the link and Limited for the cause (see the teenage mental health digest). Government plans are
   "Government policy", regulator pages "Official advice", and only instruments and statutory codes "Law or
   regulation". An answer carries exactly one of the two (`lib/research/library.ts`, tested). Strong and Mixed reuse
   the trust centre's label names from `lib/trust/evidence.ts`.
2. **One claim is the unit of checking.** Every figure or finding a reader sees is a claim in
   `content/research/sources.json` with question, population, geography, period, denominator (required for any
   percentage), unit, source version, page/section, any discrepancy with a news summary, each model's check, and
   Ben's check (date + source passage) once he has done it. Free text in digests may contain no figures (tested with
   the gate's own FIGURES patterns).
3. **Legal status.** Law digests list each measure with status (proposed, laid, approved, in force), territory, who
   it applies to and the date of the duty. Required on the law shelf (tested).
4. **Routes to the right evidence.** Rule questions go to the instrument; "how common" to the best survey or
   administrative series; "does it work" to trials and reviews appraised for comparison, bias, precision and
   follow-up; "what is it like" to qualitative research. UK Finance is "industry figures reported by member firms".
   Five years is a search starting point; we check what appeared after a review's last search (`lastSearch`).
5. **Dates and event triggers.** Review by = the earlier of checked-on + shelf window (AI 60, scams 90, law 30 until
   26 May 2027 then 90, others 180; capped at 90 when a digest backs published advice) and the day after the next
   known event (release, consultation close, legal step). States: checked, review overdue, source changed (the
   watcher flagged a source and nobody has started), being rechecked (a person has started). Legal steps without a
   known date (votes, the regulations being made) are checked by hand and listed on the page as such.
6. **A checking promise we can demonstrate.** Public wording: "These are AI-drafted summaries. The notes beside each
   figure and finding show the AI source checks we recorded. Ben has not yet approved these drafts." No weekly-watch
   or "every figure checked against the original" claims. "Approved by Ben" appears only on approved digests; "Ben
   checked the sources" is worked out from his dated check on every claim the digest shows (`benCheckedAll`), never
   stored as a flag. No "best", "most up to date" or "expert reviewed" (tested).
7. **Safeguarding hold (G2) travels with the topic.** The serious-harms shelf is held. Only the four cleared topics
   may appear, within the limits recorded in `G2_CLEARANCE_LIMITS`. Held terms are refused in digests, change notes,
   claim statements and every trust card or guide a digest links to (tested). A word list can't judge an example's
   scope, so the safeguarding review still reads each digest before publication.

## Data

- `content/research/sources.json`: sources and their claims.
- `content/research/digests/*.json`: one digest per file.
- `content/research/changes.json`: dated public change notes.

## Next

- Team 10: add `content/research/sources.json` to the source watcher's `collectSources` (asked 11 Dec).
- Before publishing: Ben approves each digest; confirm the PSR dashboard figures on the live page (our reader saw the
  July version); add Astra's suggested sources after appraisal; run the three-task comprehension test on a phone.
