# Advanced library (KW-ADVLIB, dark, Tier 2)

Three longer tracks from pricing/family-plus-round3 (16 Dec): **Teens, together** (a parent and a teenager),
**AI at work** (grown-ups using chatbots at work) and **Grandparents and a first phone**. Each has six short sessions.
The page opens with the aim ("After this, you can ...") and a line for whoever runs it. Then the course player runs:

1. **Scene and first choice** (`scene`): decide before any rule is given.
2. **What you just did** (`rule`, then the registered `summary`): the rule, named after the attempt.
3. **Two or three more cases** (`cases`): at least one `changed` case, where the first answer isn't enough by itself,
   and exactly one `genuine` case, where the best answer says yes after a fair check.
4. **Say it** (`say`): teach it back, and finish an "If ..., then I ...".
5. **Recall and return** (`recall`, `back`): a question from memory, and when to come back. Nothing is stored.

Below the player: the **family action** (a day, a person, an if-then last) and two questions to talk about.

Every choice has three options: one best (`ok`), one sensible but incomplete (`hmm`) and one tempting wrong turn (`no`,
from `lib/academy/steps.ts`, which adds no "trick" opener). Partial and wrong options end with a next thing to look at.
Best answers move position, and are the longest option in at most one choice per session.

`minutes` is the practice round only: 8 for the teens track, 6 or 7 for the adult tracks. The test works it out from the
word count, thinking time and time to talk. The family action comes on top, which is why each track's `how` says about
10 minutes, or 10 to 15.

## Where things are

| What | File |
| --- | --- |
| Flag, types, helpers, page wording | `lib/academy/advanced.ts` |
| Session content | `content/academy-advanced/teens.ts`, `ai-at-work.ts`, `grandparent.ts` |
| Pages | `app/library/advanced/page.tsx`, `[track]/page.tsx`, `[track]/[session]/page.tsx` |
| Tests | `tests/academy-advanced.test.ts`, `tests/academy-advanced-walk.test.tsx` |
| Claims | `content/claims/register.json`, CLM-1600 to CLM-1635, all `pending-ben` |

The existing academy tracks (`lib/academy/tracks.ts`), the family course and their pages are unchanged. The pages reuse
the course player (`SessionPlayer`, `SessionData`) and the academy paper copy (`PaperActivity`) without editing them.

## Dark switch

| Flag | Default | Opens | Never opens on | Owner | Go-live needs |
| --- | --- | --- | --- | --- | --- |
| `ADVANCED_LIBRARY_PREVIEW=1` | unset (off) | `/library/advanced/**` for a signed-in member with library access | production builds, `KEEPWISE_RELEASE=r0`, `KEEPWISE_PREVIEW=1` | Team 11 Programmes and academy | Ben approves CLM-1600 to CLM-1635, child-facing review of the teens track, a Plus entitlement decision, launch list entry by its owner |

Paste this row into `docs/launch/FLAG-REGISTRY.md` once PR 248 (flag registry) merges; it is not on `ultimate` yet.

- With the flag off every page calls `notFound()` before anything else. In production the route is also absent from
  the launch list (`lib/launch.ts`), so middleware returns 404 even before the page runs.
- To see the pages on a development server, also set `LAUNCH_ALL=1` (as `docs/launch/LOCAL_RUN.md` does for
  unlaunched pages): middleware applies the launch list in development too, so the flag alone still gives 404.
- With the flag on, the existing `requireLibraryAccess()` guard (`lib/guard.ts`) applies. There is no Family Plus
  entitlement helper in the code yet and nothing sells Plus, so the pages use the existing library guard. When a
  Plus helper exists, swap it in on the three pages.
- Every page is `noindex, nofollow` and is not in the sitemap, robots, search pages, member nav or library home.
- No prices, buy links, `data-kw-buy` elements, plan names or checker links.

## Data

None. Practice answers stay in the page's memory. No progress is saved: `TrackSession` is tied to the family course
sessions and renders nothing for these ids, and the player only writes course progress when given return cards,
which these pages never pass. Nothing is sent to a server.

## Wording rules followed

Calm UK English; every case made up; no claims that anything works, no certificates, no statistics; nothing asks a parent
to watch a child's phone, messages or location. Family actions are agreed together. The callback habit matches the
family course (`components/course/hints.ts`) and the programmes (`lib/programmes/catalogue.ts`). AI at work always puts
the employer's own policy first.

The session page carries the academy's disclosure script on the teens and grandparent tracks.

Outside facts, all from the National Cyber Security Centre, read 21 December 2026:

| Said in | Fact | Source |
| --- | --- | --- |
| What not to paste; Your own details in chatbots | Don't put sensitive information into public chatbots | https://www.ncsc.gov.uk/blog-post/chatgpt-and-large-language-models-whats-the-risk |
| Check the output; AI and homework | AI tools can present incorrect statements as facts | https://www.ncsc.gov.uk/guidance/ai-and-cyber-security-what-you-need-to-know |

These lines have no claims-register entry yet.

## Holds before release

- Ben approves or rewrites CLM-1600 to CLM-1635. The aims, cases, facilitator lines and the four NCSC lines are new
  draft wording outside the register: add entries before release.
- The teens track is child-facing (with a parent): test with teenagers under Team 8's copy rules. "Friends made
  online" stays on personal details and is kept away from topics held for the safeguarding review (G2).
- Decide the Plus entitlement and replace the library guard with it.
- Independent Tier 2 review by a different model.
