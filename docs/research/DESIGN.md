# Research library: design (rev 2)

Owner: thread "Build the KeepWise research library". Rev 1 was reviewed by a second AI model (Astra) on 11 Dec 2026:
PASS WITH FIXES, 7 must-fixes. Rev 2 applies all seven. Route: `/research` (not on the launch list; publishing is Ben's call).

## What it is

Plain-English digests of selected studies, official advice, statistics and law about family life online. Families
enter through **big-question digests** (one question parents actually ask, several sources brought together). The
trust centre's evidence cards (`content/evidence/`, Team 10) still explain why KeepWise gives a particular piece of
advice; digests link to them.

## The seven fixes, and where they live

1. **What a source is, separate from how sure we are.** `kind` on every source (research review, single study,
   official advice, official statistics, industry figures, survey, charity report, law) is shown as a description,
   never as a strength. `certainty` (Strong / Mixed / Limited) is used only for a research conclusion and always comes
   with a reason. An answer carries exactly one of the two (`lib/research/library.ts`, tested). Strong and Mixed reuse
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
   known event (release, consultation close, legal step). States: checked, review overdue, being rechecked (only when
   a person has started, or the weekly source watcher flagged one of its sources).
6. **A checking promise we can demonstrate.** Pages say AI drafts and a second AI model reads each item against the
   original, and that a second model can miss a mistake. "Approved by Ben" appears only on approved digests, and "Ben
   checked the sources" only when every claim has his check. Corrections reuse the trust centre's promise: fix or
   withdraw within 48 hours of confirming a mistake, shown as "being rechecked" meanwhile, logged publicly. No
   "best", "most up to date" or "expert reviewed".
7. **Safeguarding hold (G2) travels with the topic.** The serious-harms shelf is held. Only the four cleared topics
   (cyberbullying, online challenges, livestreaming, doxxing) may appear. Held terms are refused anywhere in digests
   and change notes (tested).

## Data

- `content/research/sources.json`: sources and their claims.
- `content/research/digests/*.json`: one digest per file.
- `content/research/changes.json`: dated public change notes.

## Next

- Team 10: add `content/research/sources.json` to the source watcher's `collectSources` (asked 11 Dec).
- Before publishing: Ben approves each digest; confirm the PSR dashboard figures on the live page (our reader saw the
  July version); add Astra's suggested sources after appraisal; run the three-task comprehension test on a phone.
