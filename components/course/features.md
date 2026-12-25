# Course learning features: one switch

Each feature keeps its own default-off flag. `NEXT_PUBLIC_COURSE_FULL=1` requests the draft features together. The preview workflow requests the full set. Study output remains unverified. Set it at build time: the hints and
interactions are built into the page.

| Feature | Own flag | In the bundle |
| --- | --- | --- |
| Consequence scenes | `KEEPWISE_COURSE_CONSEQUENCES=1` | Yes |
| Hints after two retries | `NEXT_PUBLIC_COURSE_HINTS=1` | Yes |
| Worked example then fade | `KEEPWISE_COURSE_WORKED_EXAMPLES=1` | Yes |
| Tap the phrase, order, sort (sessions 2 to 9) | `KEEPWISE_COURSE_INTERACTIONS=1` | Yes |
| Mixed review after sessions 3, 6 and 9 | `COURSE_MIXED_REVIEW=1` | Yes |
| Two sittings for every route: **on by default** (Ben, 21 Dec 2026) | `COURSE_TWO_PART=0` turns it off | Yes |
| Try another message next visit | `KEEPWISE_COURSE_TRY_ANOTHER=1` | **No.** Waits for the KW152 children's privacy assessment update. |

Set in: `.github/workflows/preview-deploy.yml` (preview build) and `scripts/study/study.env` before compilation, plus `wrangler.study.jsonc` (study build).
The live site does not set it, and the course stays off the R0 and R1 launch lists (`lib/launch.ts`).
All wording behind these flags is pending Ben's approval in the claims register.
