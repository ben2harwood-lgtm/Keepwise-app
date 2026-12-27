# The 10/10 gate, Part A (automated)

Owner: Team 1, Gate and release. The bar comes from the plan of record, "KeepWise Ultimate: the 10/10 product",
and its gate definition in "KeepWise: the road to 10/10 on every lens" (Ben adopted both on 6 Dec 2026).
Part B (the scored 7A review plus "Wow") and Part C (written reviewer questions) are done by reviewers, not CI.

The quick checks run on every push: `gate.yml` ("10/10 gate"), `ci.yml` and `cloudflare-build.yml`. The browser checks
are slow, so they run once per change, when the pull request is marked ready for review (`browser.yml`). A pull
request fails if any line below fails for what it touches. `browser-nightly.yml` checks every page each night, or
when run by hand, and reports without failing.

## Marking a change ready

Six checks must pass on a pull request's latest commit before it can merge into `ultimate`. Until the browser checks
have run on that commit, GitHub shows "Axe, Lighthouse, screenshots" as expected and blocks the merge.

1. Work as a draft pull request, and push as often as you like.
2. When the quick checks are green and review is done, mark it ready for review. That starts the browser checks.
3. If you push again, start them again: convert it to a draft, then mark it ready.

```sh
gh api -X POST repos/{owner}/{repo}/pulls/{n}/ccr/convert_to_draft   # from a Claude cloud session
gh api -X POST repos/{owner}/{repo}/pulls/{n}/ccr/ready_for_review
```

If the check stays missing after you mark it ready:

- A pull request opened as ready never sent the signal. Convert it to a draft and back.
- GitHub runs nothing while there is a merge conflict. Resolve it, then convert and mark ready again.
- A pull request stacked on another branch can't pass. Change its base to `ultimate`, then convert and mark ready again.
- A pull request opened by a workflow starts no checks. So the source watcher only saves a branch and updates an issue.
  Open its pull request yourself, as a draft. If the watcher adds to that branch later, close and reopen the pull
  request by hand for the quick checks, then convert it and mark it ready.

GitHub counts a skipped job as passed. So no required check may have an `if:` or a path filter that could skip it.
`tests/gate/browser-workflow.test.ts` holds that rule.

| Check | Pass means | Script |
| --- | --- | --- |
| Release authority | Release cards and records cite no superseded order. Sensitive wording has independent, scoped approval before promotion. | [Vitest in CI](../../tests/gate/release-authority.test.ts) |
| Typecheck, tests, content lint | Green (existing `CI` workflow) | `ci.yml` |
| Glossary lint, design lint `--strict`, claims register | Green; no raw colours outside the tokens | `gate.yml` job 1 |
| Claims lint | No "safe/safer", "protected", "guarantee", "detects deepfakes/scams", "AI-proof", no fake urgency, and every percentage, £m/£bn figure, "1 in 4", "3 times more" or "better than" on a public page sits in a register claim that lists that file | `claims-lint.mjs` |
| Rendered claims | Visible registered wording has Ben's approval. Each statistic falls within approved wording on a listed page. | `rendered-claims.mjs` |
| Unregistered wording | Every sentence a pull request adds to a launch page, a guide or a member content page is in the claims register, pending or approved. Older unregistered sentences are counted, not blocked. Labels and buttons are ignored | `unregistered-wording.mjs` |
| Privacy guard | Every network call, cookie, local/session storage key, IndexedDB/Cache name, analytics event and analytics field is on `privacy-allow.json` | `privacy-guard.mjs` |
| Axe | 0 serious or critical issues at 375px and 1280px, light and dark | `browser.mjs` |
| Lighthouse, mobile | Performance 95+, Accessibility 100, Best Practices 100, SEO 100 | `browser.mjs` |
| Speed budgets | LCP under 2.0 s, CLS under 0.05, TBT under 200 ms (lab stand-in for INP), under 150 KB of JavaScript added per route against the base branch | `browser.mjs` |
| Screenshots | 375px and 1280px, light and dark, plus 375px at 200% zoom, attached to the run; no sideways scroll, no clipped text | `browser.mjs` |

Thresholds live in `config.json`. Raising one is Tier 1. Lowering one, or adding a route to `notYetGated`, needs Ben.

## Exact free and paid builds

The [CI workflow](../../.github/workflows/ci.yml) also builds `KEEPWISE_RELEASE=r0` and `r1` in separate
jobs with billing off. Both must pass. The [release walk](../../tests/gate/exact-release.ts) checks the compiled
flags, signed-out pages, generated slugs, sample plan, internal link destinations and exclusions.
It runs axe and checks reflow at 320 CSS pixels with reduced motion. R1 uses the local synthetic member
for the library, account, receipt and export. It also verifies that checkout stays closed.

[`critical.mjs`](critical.mjs) checks the Vitest JSON reports from the full unit run, the database run and
each release walk. It requires every assertion in the listed files to pass, including all top-level unit files
and the gate, R0, claims, free tools, notices, household, sync, trust and guides suites. Missing files,
empty results, skips and todos fail the check. The full unit suite still runs outside that selection.

These walks run under `next start` (Node), where a page can read project files and build code from strings. The
Worker can do neither, so the [Cloudflare bundle workflow](../../.github/workflows/cloudflare-build.yml) also runs
[`workerd-pages.mjs`](workerd-pages.mjs) on the r1 Worker from its dry run. It opens the member pages in workerd as a
made-up paid member, an adult with no membership and a signed-out visitor, with a stand-in for the sign-in and data
provider. It fails on any page that errors or misses its own heading and text (in the page a reader sees, not only the
RSC payload), on member text shown to anyone else or in a public file, on held material (held courses, content/ MDX
the build does not serve) in the Worker, a public file or a response, on a course list that differs from what
courses.json makes available, and on a missing or empty public folder. For the two non-member visitors it searches every
response body, whatever the page ends as (a redirect, not found or an error), RSC payload included, plus the payload a
client navigation and a prefetch ask for; some pages must end a set way for them (the sharing page is public). Signed
out, it also crawls every public page reachable from the home page. Member text is every prose line, table cell and
compiled text run of every legacy library article (age-band packs, playbooks, modules, conversations, the what's-changing
note), both as written and as the compiled body stores them (JSON text runs split at markup, beside the source in
`lib/content.generated.mjs`), every lesson line, tool label, practice line and app guide field; a line exactly equal to
public guide wording, or listed as public in the script, is left out. The age-band, playbook and
conversation pages themselves are off the launch list, so only a `LAUNCH_ALL=1` build opens them. Locally, after the bundle steps in that workflow:
`npx wrangler deploy --dry-run --outdir .wrangler/dry-run && node scripts/gate/workerd-pages.mjs`. It also checks the family dashboard's approved wording, and every member tool (`/library/x`) the build registers; an r1
build registers none, so run it with `LAUNCH_ALL=1` on an all-routes build to cover them.

Record the commit and both Next build IDs from the job logs. Before sign-off, a named independent reviewer
must match the actual candidates, walk links (including fragments and external destinations), labels, dates,
exports, notices and exclusions, and resolve serious accessibility or data discrepancies. Record real
iPhone/VoiceOver, Android/TalkBack, desktop keyboard and screen reader, 400% zoom, large text, reduced motion,
slow connection and monochrome print results separately. Repeat on a changed candidate. Release and live
charging still need separate approval.

## Release authority

Keep history here, outside release records. These replacements cover renewal, access and release permission only.
Live charging stays closed. Ben must give a separate go for the exact release.

| Superseded instruction | Current decision |
| --- | --- |
| 4 Dec 2026 master, manual repurchase. The original order is absent from this checkout. [5 Dec snapshot of the old terms](https://github.com/ben2harwood-lgtm/Keepwise-app/blob/757114f0ee5f6e093ea5ed3d1bcddb116c7d3614/app/terms/page.tsx#L38) | 6 Dec 2026 [automatic renewal](../../docs/launch/SUBSCRIPTIONS.md#what-ben-decided) |
| Christmas sale with January access. [6 Dec 2026 decision for access on 18 Jan 2027](https://github.com/ben2harwood-lgtm/Keepwise-app/blob/a53c5982a473d9f87d0e194a9a8c58388b7f3761/docs/launch/SUBSCRIPTIONS.md#L11) | 11 Dec 2026 [access starts at payment](https://github.com/ben2harwood-lgtm/Keepwise-app/blob/881afeb14991f50802d1b4f5a0da953a82483507/docs/launch/SUBSCRIPTIONS.md#L37) |
| [BEN_SWITCH_ON_STEPS](../../docs/launch/BEN_SWITCH_ON_STEPS.md), written 13 Nov 2026, commercial decision 15 Nov | [R0 release-specific permission](../../docs/release/R0-FREE-SITE.md) and [separate live sales checks](../../docs/launch/SUBSCRIPTIONS.md#before-subscription_billing_ready-can-be-switched-on-live-sales) |

Run `npx vitest run --minWorkers=1 --maxWorkers=1 tests/gate/release-authority.test.ts`.
CI checks all of `docs/release/`, including subfolders. Markdown cards are plans only. Mark sensitive plans
“This card switches nothing on.” Record evidence as one [ReleaseEvidence](../../contracts/release-evidence.ts)
object per JSON file. Even a draft fails if it cites an old order, including in a link, finding or approval ID.

For [Tier 2 review](../../docs/LANES.md#review-tiers-keepwise-only), list every affected area in `wordingAreas`.
The gate also looks for sensitive terms in the record. Beyond draft or withdrawn, record different
`reviewModels.author` and `reviewModels.independentChecker` (Claude, Codex or Astra). Claude builds require a Codex review.
The named independent checker must approve each area in the review scope. Use the safeguarding role for emergency and safeguarding,
and the subject role for legal and payment. Keep unreviewed wording held. The gate checks recorded evidence.
Reviewers still verify the actual wording, scope, model identities and Ben’s permission.

## What "touches" means

- The browser checks cover every public route whose page, layouts or imports (followed through TypeScript) changed.
  A change to content, data, config, CSS or `public/` checks every public route (`allRoutesWhenChanged`).
- A route whose own folder changed must meet the full bar. A route reached only through shared code (components,
  `lib/`, styles, layouts, content) must be no worse than on the base branch: no new problem, no more instances of an
  old one, and Lighthouse numbers within lab noise (performance 3 points, LCP 150 ms, TBT 60 ms, CLS 0.01). The base
  build is checked in the same run. Old problems are listed as notes so the page's owner can see them.
- The claims lint fails on problems in files the PR changed. Older problems elsewhere are listed, and they block the
  next PR that edits that file. Touch a page, bring it to the bar.
- The pages are split into up to five parts that run at the same time (`shards.mjs`).
- When the browser job runs, rendered claims checks every signed-out launch page, including every generated slug
  in the production build. It uses the ordinary launch list even when CI serves drafts. It checks visible body
  text after loading, without clicking. For `/plan` it supplies fictional answers in a fresh browser context and
  waits for the plan. Pending and withdrawn wording fails anywhere, including shared components.
  Each numeric match from the claims lint must occur inside an approved claim on one of its `surfaces`. The
  script also checks common forbidden product promises. Reviewers still need to judge new wording and paraphrases.
- Rendered claims compares the text a reader sees, so a claim registered with Markdown, MDX or HTML around it still
  matches the page (`visible-text.mjs`).
- A page that crashes fails, even though its error text has no pending wording. Member pages are not checked for pending
  wording yet.
- Ben reads emergency and child-safety wording, the final privacy notice and terms, anything about Ben, and the lines listed by id
  in `BEN_READS`, each after Astra has passed it. Astra's check is enough for the rest (Ben, 22 December 2026). The claim then
  says `approvedBy: "Astra"`, never Ben, and a Claude review never counts as Astra's. `docs/astra/` holds the text sent and
  Astra's answer unchanged, and the check reads the verdicts from that answer. A named reviewer compares the saved answer with
  the message in which Ben handed it over. A line Astra failed blocks any approval until a later check passes it. The rules and
  the format are in `scripts/astra-approval.mjs`. Its word list can't judge meaning, so if a line might be about a child's
  safety, add `"reader": "Ben"` to its claim.
- Each approval is tied to the exact words approved (`content/claims/approved-wording.json`). If the words change and
  the approval stays, or a merge joins new words to an old approval, the claims check fails. Set the claim back to
  `pending-ben`. After the new words are approved, run `node scripts/approved-wording.mjs CLM-1234`, naming each claim.
- An approved course or Academy claim needs a review for each age group that sees it (`audienceReviews`), then an
  approval on the same day or later, from Ben, or from Astra for lines Ben doesn't read. The format is at the top of `scripts/age-group-review.mjs`. The check can't tell which
  course route shows a line, so every line of a course claim needs a pass for every age its reviews list.
- A new claim's id carries its pull request's number: CLM-384-001, then CLM-384-002. Open a draft first to get the number.
  Two branches can then never pick the same id (`new-claim-ids.mjs`). Ids already on `ultimate` keep their plain numbers,
  as do those that open branches used or had set aside on 22 December 2026 (`content/claims/plain-claim-ids.json`).
- A change to the gate itself (`gateSelfCheck` in `config.json`) touches no page, so it checks the front page and a few
  member pages instead, no worse than base. That proves the gate, member sign-in included, still runs.
- Dynamic routes need a sample URL in `config.json` (`dynamicSamples`); the gate fails until one is added.
- Member screens (`/account`, `/library/*`, see `member` in `config.json`) are checked signed in as a made-up paid
  member (`member.mjs`), with no change to app code. CI starts the local test stack (`scripts/local-stack`: real
  PostgreSQL from the SQL files plus the stand-in for sign-in and data) behind a TLS proxy with a certificate made for
  that run, because a production build only accepts an https `SUPABASE_URL`. Second app servers on 3101 (this change)
  and 3201 (base) use the same builds with that stack and `APP_URL=https://localhost:<port>`. The member signs in the
  real way (`/auth/request`, the code from the stand-in outbox, `/auth/code`), then gets a made-up auto-renewing
  membership through the same database functions the payment provider's events use (`kws_bind_subscription`,
  `kws_apply_event`), so `/account` shows the membership card. Each member route gets a fresh session. A member
  page that sends the browser elsewhere fails as "member session refused". Nothing leaves the machine, nothing
  calls `/api/account/membership` (it talks to the payment provider), and the gate never presses a button.

## Dark routes (404 until released)

The browser job builds with `LAUNCH_ALL=1`, but a page built dark behind a default-off flag still answers 404 there.
Such a page goes in `darkRoutes` in `config.json`, with a reason naming the flag that keeps it dark. A key ending in
`/` covers only the pages below it. This is Tier 1, because the gate still checks the route:

- It must answer exactly 404 in every view. Nothing else is scored, and the report marks it "dark until released".
- A listed route that serves a page (it was released, or its flag now defaults on) fails until it is taken off the list.
- A listed route, or key, that is on the launch list (`lib/launch.ts`) fails, in the unit tests and in the browser job.
- A key without a reason fails.
- Every route not listed still fails on any 404, member routes included. Member routes never go in `notYetGated`.

A PR that builds a page dark adds one line, for example:

```json
"darkRoutes": {
  "$comment": "...",
  "/library/app-cards": "App cards (KW-APPCARDS): 404 unless APP_CARDS_PREVIEW=1 on a test server (lib/appcards/flag.ts), until Ben releases it."
}
```

When the page is released, the same PR that adds it to the launch list or turns its flag on removes its line.

## Exceptions

- `claims-allow.json`: a real deadline or a sourced line that trips a rule. Legal copy, so Tier 2.
- `privacy-allow.json`: each approved call, key or event with a reason. Security and privacy, so Tier 2.

## Running it locally

Member pages, after `LAUNCH_ALL=1 npm run build`:

```sh
node scripts/gate/member.mjs up --out gate-out/member &        # wait for gate-out/member/member.env
(set -a; . gate-out/member/member.env; set +a; APP_URL=https://localhost:3101 LAUNCH_ALL=1 npx next start -p 3101 &)
node scripts/gate/member.mjs pay --out gate-out/member --server http://localhost:3101
node scripts/gate/browser.mjs --member gate-out/member/member.json --member-url http://localhost:3101 --routes /account,/library
```

```sh
node scripts/gate/claims-lint.mjs --base origin/ultimate
node scripts/gate/privacy-guard.mjs            # --list prints the full inventory
node scripts/gate/routes.mjs --base origin/ultimate

# Browser checks need a production build and the gate tools (kept outside the repo so they never touch the app):
mkdir -p /tmp/keepwise-gate-tools && cp scripts/gate/tools/package*.json /tmp/keepwise-gate-tools/
npm ci --prefix /tmp/keepwise-gate-tools
LAUNCH_ALL=1 npm run build && LAUNCH_ALL=1 npx next start -p 3100 &
CHROME_PATH=/path/to/chrome node scripts/gate/rendered-claims.mjs --url http://localhost:3100
CHROME_PATH=/path/to/chrome node scripts/gate/browser.mjs --url http://localhost:3100 --routes /,/pricing
```

Reports land in `gate-out/` (`report.md`, `report.json`, `screens/`).
