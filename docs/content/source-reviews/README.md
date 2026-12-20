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
