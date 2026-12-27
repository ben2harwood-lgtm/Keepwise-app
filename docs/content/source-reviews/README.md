# Guide source reviews

One file per guide records a full source review: every step in the guide, the
source it relies on, and what that source said on the day it was read.

Rules:

- A guide gets `sourcesCheckedOn` in its frontmatter only when every step that
  states how a product works matched a readable official source on that day.
  Steps that are family advice, not product facts, are marked "advice".
- If a source could not be read, or said something different, the guide was
  corrected or the step is listed as open, and the date is not set.
- Each link that was read on the day carries `consultedOn` with that date.
- Reviewer: these reviews were carried out by an AI model (Claude Opus 5.5),
  reading the official pages through a web reader. They are not a human
  editor's review. Ben, as editor, signs off the wording separately.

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
  the record (see below). At least one row must be a product result, not Advice.
- `- Guide text: sha256 <hash>` matches the guide as it is now. The hash covers
  the whole guide file except its `updatedAt` and `sourcesCheckedOn` lines, so
  any edit to the steps, summary or source links needs a new review. Print it
  with `npx tsx scripts/content/guide-fingerprint.ts <slug>`.
- Every source link in the guide that carries `consultedOn` carries this date.

The review covers product instructions. Family advice is marked "advice" and
recorded separately; it isn't checked against a maker's page.

A record that confirms a date holds only these lines, and nothing else:

- one title, `# Source review: <slug>`, before the header lines;
- the header lines come before any table;
- the four header lines (`- Date:`, `- Reviewer:`, `- Result:`, `- Guide text:`),
  together, each once, with a blank line after them;
- step tables with outer pipes and Step, Says (or What the guide says), Source
  (or Source read) and Result columns. The Step cell is a number such as `3` or
  `3a`. The Says cell quotes the guide word for word, with no brackets,
  semicolons or colons. The Source cell is one bare https link, exactly as
  it appears in the guide's own `sourceLinks` (an Advice row's Source cell is exactly `—`). The Says
  quote comes from the guide's body, not its frontmatter. A Notes column is allowed, but each
  Notes cell is empty or `—`;
- blank lines.

No prose, no other headings and no notes text. Keep explanations in a separate
working file: anything else in the record means it confirms nothing.

None of the records below has a `Guide text` line yet, and their result cells
carry notes, so they need the format above when they're redone: each was written for an
earlier version of its guide, so no guide shows a check date until it is
reviewed again.
