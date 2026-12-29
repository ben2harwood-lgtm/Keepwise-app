# Guide source reviews

One file per guide records a full source review: every step in the guide, the
source it relies on, and what that source said on the day it was read.

Rules:

- A guide gets `sourcesCheckedOn` in its frontmatter only when every part of
  the guide matched one of its own sources, read on that day. Since 28 December
  2026 there are no "advice" rows: family advice needs a source too (see "Every
  block, once, in full" and "What a check date means" below).
- If a source could not be read, or said something different, the guide was
  corrected or the step is listed as open, and the date is not set.
- Each link that was read on the day carries `consultedOn` with that date.
- Reviewer: these reviews were carried out by an AI model (Claude Opus 5.5),
  reading the official pages through a web reader. They are not a human
  editor's review. Ben, as editor, signs off the wording separately.

## What a check date means: the one rule (added 28 December 2026, full launch)

This is the only statement of the rule. The code holds the same words once, in
lib/trust/check-rule.ts (`CHECK_RULE`), and every page that shows, explains or
promises a guide check date takes its words and its decision from there: the
guide page, the member what's-changed and what's-changing pages, the footer,
/trust and /trust/freshness. tests/trust/check-rule.test.ts fails if the words
here and in the code differ.

**Meaning.** A check date means an AI model checked every part of that version of the guide against the sources it lists, on that day.

In practice: lib/trust/source-review.ts confirms a guide's date only when its
record in this folder passes every rule below. The record covers the guide's
title and summary, the intro, every section and every numbered step, each
quoted in full; each row cites one
of the guide's own source links that carries that day as its consultation
date; and the reviewer is an AI model only.

**When a check is overdue.** A check is overdue once it is more than 60 days old for an AI guide or more than 90 days old for any other guide, and then we stop showing its date.

The windows are `FRESHNESS_DAYS` in lib/trust/freshness.ts: AI guides 60 days;
setup, scam and family guides 90 days, counted from the check day. A guide of
any other kind counts as 90 days.

**What each page shows.** This fails closed and is the same everywhere:

| Page | Current check | Overdue check | No confirmed check |
|---|---|---|---|
| Guide page | An AI model checked every part of this version of the guide against the sources it lists on [date]. Sources headed "Checked against". | This guide's source check is overdue, so we no longer show its date. Until it is rechecked, compare each step with the sources it lists. | No full source check confirmed for this version. |
| Member what's-changed: recent checks | Listed, with the same line and date | Left out | Left out |
| Member pages: check status | Next source review due on [date] for [guide]. | Our check was due on [date] for [guide]. (shown first) | No full source checks are confirmed for the current guides. |
| Footer | Sources checked [date] for the newest current check (on a guide page, that guide's own current check), drawn in the reader's browser and only while it is current there | Left out | Nothing |
| /trust/freshness | The check date | Check overdue (the due day stays in Recheck due) | No full source check confirmed for this version. |
| /trust | The meaning and the overdue sentences, with the windows | | |

Guide pages are rendered when asked for while dates are unlocked, so an overdue
check never shows as current. Every per-guide check date (the guide's own line, the footer
date, the member pages' recent checks and next review, and the /trust/freshness
list) is drawn in the reader's browser, and only once the browser has confirmed
the check is current: the page sent from the server carries none, so a page read
without JavaScript, or whose script failed, never shows one (Astra roll-101 Q01
J01-2). The browser looks again at least once a minute and whenever the reader
comes back to the page (the tab shown again, the window focused, or the page
brought back from history). Once overdue it is hidden: the recent
check drops out, the next review reads as overdue, and the freshness list shows
Check overdue (Astra roll-65 Q01 and Q02, J01-2, and their review). The footer sits on pages built ahead of time, so
its date is drawn in the reader's browser; without JavaScript it doesn't show.
/trust/freshness says the day it was worked out ("As at [date]").

**Locked until approved.** Every page above shows none of this until the named
approval in lib/trust/guide-check-dates-approval.mjs is valid: the Astra run
that passed this full version, its PASS verdict, the commit it passed, the day
it passed and the day Ben agreed. The switch in lib/launch.ts is on; with the
record empty, dates stay hidden and the build carries on. Filling in the record
is its own commit.

## Removing a caution (added 21 December 2026, after review round 7)

A page that didn't load, or loaded only in part, is not evidence that a limit or exception is gone. Before removing an exception, limit or safety step, try a second first-party route: another locale, the help-centre search, or a companion help article. If it still can't be read, record "unverified, kept" and keep the step when it makes the advice more cautious. Removing a caution is a substantive change and needs a cited reason.

## What makes a check date show (added 26 December 2026, Astra B61 J01-2)

A `sourcesCheckedOn` date in a guide's frontmatter shows only when this folder's
record for that guide confirms it (lib/trust/source-review.ts). All of these
must hold, or the guide shows no check date:

- `- Date:` is the same day as `sourcesCheckedOn`.
- `- Result:` is exactly `PASS` or `PASS after corrections`.
- `- Reviewer:` is exactly `AI model (Claude <model> <version>), reading official
  pages through a web reader` (or `official help pages`, or `official pages and
  legislation`). Any other wording confirms nothing.
- Every table is a step table: its header has a `Step` and a `Result` column.
  Each row has a step and a result that is exactly one of Match, Corrected,
  Removed, Reworded, Restored, Rewritten, Added or Advice. Explanations don't go in
  the record (see below). At least one row must be a product result, not Advice
  (and since 28 December no row may be Advice: see "Every block, once, in full").
- `- Guide text: sha256 <hash>` matches the guide as it is now. The hash covers
  the whole guide file except its `updatedAt` and `sourcesCheckedOn` lines, so
  any edit to the steps, summary or source links needs a new review. Print it
  with `npx tsx scripts/content/guide-fingerprint.ts <slug>`.
- Every source link in the guide that carries `consultedOn` carries this date.

The review covers the whole guide. Since 28 December an Advice row confirms
nothing: every block needs a source (see "Every block, once, in full").

A record that confirms a date holds only these lines, and nothing else:

- one title, `# Source review: <slug>`, before the header lines;
- the header lines come before any table;
- the four header lines (`- Date:`, `- Reviewer:`, `- Result:`, `- Guide text:`),
  together, each once, with a blank line after them;
- step tables with outer pipes and Step, Says (or What the guide says), Source
  (or Source read) and Result columns. The Step cell is a number such as `3` or
  `3a`, `—` for the intro or an unnumbered section, or `Title` or `Summary` (see
  "The title and summary" below). The Says cell quotes the guide word for word, with no brackets,
  semicolons or colons (a Title or Summary row may hold them, because it must be
  the whole value exactly). The Source cell is one bare https link, exactly as
  it appears in the guide's own `sourceLinks` (an Advice row's Source cell is exactly `—`). A step
  row's Says quote comes from the guide's body; the Title and Summary rows quote the frontmatter. A Notes column is allowed, but each
  Notes cell is empty or `—`;
- blank lines.

No prose, no other headings and no notes text. Keep explanations in a separate
working file: anything else in the record means it confirms nothing.

None of the records below has a `Guide text` line yet, and their result cells
carry notes, so they need the format above when they're redone: each was written for an
earlier version of its guide, so no guide shows a check date until it is
reviewed again.

## Every block, once, in full (added 28 December 2026, Astra Q22 and its second review)

The table covers every step in the guide, and only those steps. Every line a
family reads is in at least one step: the intro and each unnumbered section are
steps too, so a claim in "What this does and doesn't do" needs a source just as
a numbered instruction does. For each step there is exactly one row whose Step
cell is the step's number (`—` for the intro and for unnumbered sections) and
whose Says cell is the step's **whole** text. A part of a step is not enough:
"turn off approval" does not match "Do not turn off approval", and a section's
heading alone does not cover the section. The record confirms nothing if a step
has no row, a step has two rows, a row names a step the guide doesn't have, or a
row's Says is not that step's full text.

**No Advice rows.** A guide doesn't mark which of its blocks are advice and
which are product facts, so an Advice row can't stand in for any step. Every
row has a resolved result (Match, Corrected and so on) and one of the guide's
own source links. A record with an Advice row still reads, but it confirms no
date. (This replaces the earlier allowance for Advice rows above.)

### The title and summary (added 29 December 2026, Astra roll-65 Q02, J01-1)

The guide page shows the frontmatter `title` and `summary` above the body, so a
family reads them as part of the guide. Each needs exactly one row of its own:
Step `Title` with the whole title as its Says, and Step `Summary` with the whole
summary, each with one of the guide's own source links consulted that day, like
any step. The page shows them as typed, not as Markdown, so the comparison is
exact apart from runs of spaces and one full stop at the end; a title or summary
that holds `*`, a bracket, a backtick or anything else Markdown might read can't
earn a date until it's reworded. A record with no Title row or no Summary row,
or with a row that quotes only part of either, confirms nothing, however well it
covers the body. The build passes the parsed frontmatter to the checker; without
it there is no date.

### Which lines are steps

The guide's body is read as the page shows it: the frontmatter is removed (the
build passes gray-matter's parsed content) and Windows line endings count as
ordinary line breaks. A step is:

- the **intro**: everything before the first heading, if it has any words. Its
  number is `—`;
- an **unnumbered section**, such as `## What this does and doesn't do`. Its
  number is `—`. Its text is the heading's words and every line under it, up to
  the next heading of any level;
- a **numbered heading**, such as `## 2. Turn off guest browsing` (any heading
  level, `2.` or `2)`). Its number is 2. Its text is the heading's words and
  every line under it, up to the next heading of any level;
- outside fenced code blocks, a **numbered list item**, such as
  `3. Turn off **Guest browsing**.` (or `3)`), at the start of a line or
  indented under a bullet. Its text is the item's words and every line that
  belongs to it: lines straight after it with no blank line between, and
  indented lines (a numbered list nested inside the item is part of its text,
  not a step of its own). It ends at the next numbered item at its own level, a
  bullet that isn't indented, a heading, or an unindented line after a blank
  line.

So every non-blank line of the body, fenced code included, belongs to the intro
or to one heading's block, and a numbered list item is also a step of its own.
Lists that restart at 1 in each section are fine, because a step is the pair of
its number and its text. If two steps have the same number and the same text,
the record confirms nothing, because a row can't say which one it covers. A
guide with no steps can't earn a date.

When comparing a Says cell with a step, only these differences are allowed
(changed 28 December 2026 for Astra roll-20 Q02 and roll-25 Q01, J01-1): genuine
`**bold**` and `*italics*` (the opening marker after the start, a space or an
opening quote or bracket and before a character that isn't a space; the closing
marker after such a character and before the end, a space or closing
punctuation, so CommonMark certainly renders it), a link written as
`[words](https://address)` read as its words,
runs of spaces and line breaks, and one full stop at the end. Every other
character must be there, in order, with the same capital letters. A step that
holds anything else Markdown might read as formatting gives no date at all: a
bracket that isn't such a link (so `Tap [Allow](only on your own device)` can't
be quoted as "Tap Allow"), a backslash escape (`@school\_help`), a backtick or
code block, a tilde, an angle bracket, an HTML entity, any other `*` (such as
the literal asterisks in `12*#*34`, or a `*` inside a link's words, such as
`*[123*](https://address)`, which a family sees as `*123*` because a link binds
before emphasis: Astra roll-65 Q01, J01-1), or an
underscore that isn't between two letters or digits. A Says cell can't hold a
colon, semicolon or bracket, so a step whose text has one can't earn a date
until it's reworded.

A line belongs to an open numbered item only when it is indented at least as far
as the item's words (its indent, marker and the spaces after it; three columns
for `1. `). Any numbered item indented less is a new step, so `1. Open
Settings.`, a blank line and `  2. Tap Family.` are two steps (Astra roll-20
Q02 and roll-25 Q01, J01-2). A tab in the indent, or a tab or five or more
spaces after a marker, leaves the nesting uncertain, so the guide can't earn a
date.

**Each citation carries the day.** Every row's Source is one of the guide's own
source links that carries the claimed day as its `consultedOn`. An unrelated
link dated that day can't vouch for another row (Astra roll-25 Q01, J01-4).

**No Removed rows.** Every row stands for a step that is still in the guide, so
a row whose result is Removed means the record confirms nothing (Astra roll-20
Q02, J01-3). Leave a removed step out of the table instead.

## The approval record (changed 29 December 2026, Astra roll-65 Q01, J01-3)

lib/trust/guide-check-dates-approval.mjs unlocks dates only with all seven fields:
the Astra run (`roll-31/Q01`), its verdict `PASS`, the full 40-character hash of
the commit Astra passed, `checker` (the sha256 fingerprint of the checker files
at that commit: lib/trust/source-review.ts, lib/trust/check-rule.ts,
contracts/primitives.ts, lib/trust/freshness.ts, scripts/generate-mdx.mjs and
lib/trust/approval-answer.mjs,
listed as `CHECKER_FILES` and printed by `checkerFingerprint` in
lib/trust/checker-fingerprint.mjs), the day Astra
passed it and the day Ben agreed. Both days must be real calendar days, Ben's
not before Astra's, and neither after today, so a record dated ahead unlocks
nothing. The build
gives no guide a date unless the checker files it runs have that fingerprint,
and the release test (tests/trust/guide-check-dates-lock.test.ts, run by
`npm run release:ready`) fails unless the commit is in this version's history
and the checker files there are the ones here, byte for byte. Any change to the
checker after the approval locks dates again until a new approval names it.

The run must be real (changed 29 December 2026, Astra roll-101 Q01, J01-3). Its
answer is saved word for word at
docs/content/source-reviews/approvals/<run>.md (`roll-31/Q01` is
`roll-31-Q01.md`), and the record carries a seventh field, `answer`, that file's
sha256 (`answerFingerprint` in lib/trust/approval-answer.mjs). The saved answer
must be the question the run names, give once Astra's line `Owner: ... Version
<hash>... Verdict: **PASS**. Passed <n>, failed 0, not checked 0.` with the
record's commit as the version, and say `none` under "Findings, word for word".
While the file is missing, differs or says anything else, the build gives no
guide a date and the release test fails; the release test also needs the file
saved no earlier than the day Astra passed it.

## History of the switch

- 28 December 2026 (Astra roll-20 Q02): dates were switched off for a separate
  free opening on 3 January.
- 28 December 2026 (Astra roll-25 Q01): the switch was locked to a named
  approval, with J01-1 (literal asterisks), J01-2 (uneven sibling indentation)
  and J01-4 (citations carrying the day) left open.
- 28 December 2026 (full launch, FULL-LAUNCH.md): there is one launch. The code
  is back on, J01-1, J01-2 and J01-4 are fixed above, and the rule is written
  once. Dates stay locked until the approval record is filled in after Astra
  passes this full version and Ben agrees.
