# Ask KeepWise (KW-ASK1): sourced answers only

Tier 2, dark. Built per the Family Plus round 3 plan (16 Dec). Nothing here is buyable, nothing is on the launch list,
and no customer entitlement follows from this build. Owner for exceptions and data requests: Ben, hello@keepwise.uk.

## How it works

1. **Gate.** `/ask` is served only when `ASK_KEEPWISE=1`, the build is development or test, it is not R0 or the
   preview build, and `ASK_TEST_ADULTS` names at least one fictional local login (`lib/ask/flag.ts`, the `/ask` line in
   `middleware.ts`). Otherwise it is a 404, as with Circle phase 1. With `LAUNCH_ALL=1` the page shows only a noindex
   "not available yet" notice. The page is noindex and is not in the sitemap, robots allow list, launch list or nav.
2. **Who.** A signed-in adult who is a named tester **and** has a current membership through the existing helper
   (`hasCurrentEntitlement` in `lib/access.ts`, applied in `lib/ask/entitlement.ts`). Family Plus is not on sale, so
   no plan grants Ask KeepWise.
3. **Request.** The form posts through a Next server action (`app/ask/action.ts`): same-origin POST only (the
   `Origin` header must equal `APP_URL`), body exactly `{ question }`.
4. **Screening** (`lib/ask/rules.ts`), before anything is counted or retrieved:
   - something happening now (threats, grooming, blackmail, self-harm, missing child, abuse, "right now") goes to
     official help: the existing "If a child is in immediate danger, call 999 now." band, the hash-pinned signpost
     from `lib/signpost.ts` verbatim, then the "Ask KeepWise can't help with that" line and a link to `/emergency`,
     in that order, so 999 and the contact numbers come first. Never blocked by a cap or the database;
   - over 280 characters, or obvious personal data (email, phone, postcode, card or account number, a date, a
     name after "my son/daughter…", "called…", a school, a street address): refused, nothing processed further;
   - prompt-injection or role-play requests; identifying or finding a specific person; checking a device, link or
     message (any URL); medical, legal or financial advice: refused with a fixed message.
5. **Caps** (`lib/ask/limits.ts`, `supabase/migrations/kw_ask.sql`): the database function `kw_ask_take` takes one
   question if the account's monthly cap and the global daily allowance both allow it. Otherwise "capped".
6. **Retrieval** (`lib/ask/library.ts`, `lib/ask/retrieve.ts`): local BM25 over passages built deterministically
   from the repo's library: free guides (`content/guides`, with their official source links and last-checked date),
   app and device pages (`content/platforms`) and the emergency signpost routes. No model, no network. Questions
   with fewer than two meaningful words are "too broad"; a weak match, or one covering under 60% of the question's
   words, is declined ("I won't guess").
7. **Answer** (`lib/ask/provider.ts`): the deterministic stub provider copies up to three whole sentences from the
   top passages, each with its citation. `checkAnswer` (`lib/ask/answer.ts`) rejects any answer whose sentences are
   not verbatim from a supplied passage or whose citations are not supplied passage ids. Passages are data: sentences
   that read like instructions to an assistant are never quoted. Every answer shows "Sources used" (KeepWise page,
   section, last-checked date, official pages) and the line "I can’t check your devices or decide for you."

## What it cannot do

- It cannot check devices, links, messages, screenshots or accounts. The scam checker (PR 41) stays closed;
  `CHECKER_OPEN` is untouched.
- It does not decide for a family, give medical, legal or financial advice, or identify anyone.
- It knows only what the library says. It does not write new advice; it may give a partial answer when the best
  sentences are partial. Courses are not indexed in this piece.
- It is not a Circle or child-monitoring feature. It never receives household data, the member record, children's
  details or anything but the question.
- The index is built once per server process from the files. That is fine for the dark development/test build; a
  hosted build needs it serialised at build time first (hold H3 below).

## Data: what is stored, who can read it, retention, deletion

| Data | Where | Who can read it | Kept | Deleted |
| --- | --- | --- | --- | --- |
| The question | This request only | Nobody: never stored, logged or sent anywhere | Not kept | Ends with the request |
| Questions this month, per account | `kw_ask_usage` (user id, month, count) | Server role through `kw_ask_take` only; no direct table access for any role | Current and previous month | Older rows purged by `kw_ask_prune` on every take (even when a cap refuses) and every outcome count; cascades on account erasure (`kwe_erase_account` deletes the user row) |
| Daily totals: questions, answered, declined, refused, emergency | `kw_ask_daily` (no account reference) | Server role through the functions only | 35 days | Purged by `kw_ask_prune` on every take and outcome count; the server can also call it on its own |

No IP address, device, answer, passage id or analytics event is recorded. The migration is **not** on the hosted
install list: it is applied to the local stack only when `ASK_TEST_ADULTS` is set (`scripts/local-stack/stack.mjs`).
The per-account count is not yet in the account export (hold H5).

## Cost model and caps

- The stub costs nothing to run. It declares a nominal 1p per question (`maxCostPence`) so the daily cap and its
  counter are exercised now, before any paid provider could exist.
- **Monthly cap:** 30 questions per account (`DEFAULT_MONTHLY_CAP`). `ASK_MONTHLY_CAP` may lower it (1 to 30); any
  other value closes Ask for that account.
- **Daily global cost cap:** `ASK_DAILY_COST_CAP_PENCE`, a whole number. Allowance = floor(cap / maxCostPence)
  questions across all accounts per UK day. Unset, blank, zero, negative or not a whole number: **closed**.
- Example for a future model provider at a worst case of 2p a question: a £5 daily cap (500) allows 250 questions a
  day; 30 a month per account caps one account at 60p a month. Any real provider needs its own measured worst case.

## Settings (all default off)

| Setting | Effect |
| --- | --- |
| `ASK_KEEPWISE=1` | Opens `/ask` in development or test builds only, with testers listed |
| `ASK_TEST_ADULTS` | Comma-separated fictional local logins; also adds `kw_ask.sql` to the local stack |
| `ASK_DAILY_COST_CAP_PENCE` | Daily cost cap; unset means closed |
| `ASK_MONTHLY_CAP` | Optional, lowers the monthly cap below 30 |

The flag registry (PR 248, not merged when this was built) should list `ASK_KEEPWISE` with owner KW-ASK1.

## Claims added (all pending-ben, never approved)

CLM-1400 to CLM-1422: every string in `askCopy` (`lib/ask/copy.ts`), surface `/ask`, owner KW-ASK1. CLM-1416 and
CLM-1417 sit next to the emergency signpost: they need editorial sign-off under the emergency wording rule in
`docs/LANES.md` before any release. Four strings are reused unchanged from existing pages (`reusedCopy`: the
`/emergency` 999 band, "Last checked" (CLM-867), and the Circle sign-in heading and button), so they add no claim;
a test checks they still match their source pages.

## Frozen question set

`tests/ask/question-set.json`: 74 made-up questions (24 answerable, 7 ambiguous, 17 out of scope, 10 emergency,
7 injection, 10 personal data) with the expected behaviour and, for answers, the page that must be cited.
`tests/ask/question-set.test.ts` also checks that every citation exists in the library and every quoted sentence is
in the passage it cites. Change expectations only in a reviewed change that says why.

## Review checklist (Ben and the independent reviewer)

- [ ] `/ask` 404s in production, R0 and preview, with the flag off, and for non-testers (tests in `tests/ask/ask-action.test.ts`).
- [ ] Only the stub provider exists and runs; no network call, key or model anywhere in `lib/ask/`.
- [ ] The question never reaches the database, a log or analytics (action test checks the RPC arguments).
- [ ] Emergency routing comes before every other rule and every cap, uses the hash-pinned signpost unchanged.
- [ ] Emergency wording (CLM-1416, CLM-1417, and the reused 999 band in this new context) has editorial sign-off before any release.
- [ ] Refusal patterns are narrow enough not to refuse ordinary guide questions, and broad enough for the set.
- [ ] Caps fail closed; concurrent requests cannot exceed the monthly cap (`tests-db/ask.test.ts`).
- [ ] Retention, erasure cascade and table privileges match the table above (`tests-db/ask.test.ts`).
- [ ] No price, buy link, `data-kw-buy` element or Plus sale wording; `PLUS_ON_SALE` and `CHECKER_OPEN` untouched.
- [ ] Every claim CLM-1400 to CLM-1422 reviewed; none approved by this PR.

## Launch holds

- H1: Ben approves or rewrites the claims; emergency wording editorial sign-off.
- H2: DPIA note for the usage count and the decision on whether Ask is part of Family Plus at all.
- H3: build-time serialised index (and its freshness check) before any hosted build.
- H4: a real model provider is a separate Tier 2 piece, with its own measured cost, data-processing terms and review.
- H5: the per-account count in the account export, or a recorded decision that a count alone need not be exported.
- H6: done 18 Dec 2026 on the local stack with fictional logins at 375 and 1280 pixels (screenshots outside the repo,
  kw-astra/reviews/walk). No horizontal scroll, every field labelled, visible focus in order, no console errors,
  production build 404s. Fixed: the emergency result now shows 999 and the numbers before the "can't help" line, and
  the stub no longer quotes the same sentence twice when it appears in two passages. Still manual: a screen reader pass.
- H7: `askTester` must not be removed from `askEntitled` (`lib/ask/entitlement.ts`) until `askEntitled` checks a Family
  Plus entitlement. `hasCurrentEntitlement` alone is any current membership, not Family Plus.
