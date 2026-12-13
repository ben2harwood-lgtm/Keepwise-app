# The 10/10 gate, Part A (automated)

Owner: Team 1, Gate and release. The bar comes from the plan of record, "KeepWise Ultimate: the 10/10 product",
and its gate definition in "KeepWise: the road to 10/10 on every lens" (Ben adopted both on 6 Dec 2026).
Part B (the scored 7A review plus "Wow") and Part C (written reviewer questions) are done by reviewers, not CI.

Workflow: `.github/workflows/gate.yml` ("10/10 gate"). On a pull request it fails if any line below fails for what the
PR touches. On a push to `ultimate`, or run by hand, it checks every public route and reports without failing.

| Check | Pass means | Script |
| --- | --- | --- |
| Typecheck, tests, content lint | Green (existing `CI` workflow) | `ci.yml` |
| Glossary lint, design lint `--strict`, claims register | Green; no raw colours outside the tokens | `gate.yml` job 1 |
| Claims lint | No "safe/safer", "protected", "guarantee", "detects deepfakes/scams", "AI-proof", no fake urgency, and every percentage, £m/£bn figure, "1 in 4", "3 times more" or "better than" on a public page sits in a register claim that lists that file | `claims-lint.mjs` |
| Rendered claims | Visible registered wording has Ben's approval. Each statistic falls within approved wording on a listed page. | `rendered-claims.mjs` |
| Privacy guard | Every network call, cookie, local/session storage key, IndexedDB/Cache name, analytics event and analytics field is on `privacy-allow.json` | `privacy-guard.mjs` |
| Axe | 0 serious or critical issues at 375px and 1280px, light and dark | `browser.mjs` |
| Lighthouse, mobile | Performance 95+, Accessibility 100, Best Practices 100, SEO 100 | `browser.mjs` |
| Speed budgets | LCP under 2.0 s, CLS under 0.05, TBT under 200 ms (lab stand-in for INP), under 150 KB of JavaScript added per route against the base branch | `browser.mjs` |
| Screenshots | 375px and 1280px, light and dark, plus 375px at 200% zoom, attached to the run; no sideways scroll, no clipped text | `browser.mjs` |

Thresholds live in `config.json`. Raising one is Tier 1. Lowering one, or adding a route to `notYetGated`, needs Ben.

## What "touches" means

- Browser checks run on every public route whose page, layouts or imports (followed through TypeScript) changed.
  A change to content, data, config, CSS or `public/` checks every public route (`allRoutesWhenChanged`).
- A route whose own folder changed must meet the full bar. A route reached only through shared code (components,
  `lib/`, styles, layouts, content) must be no worse than on the base branch: no new problem, no more instances of an
  old one, and Lighthouse numbers within lab noise (performance 3 points, LCP 150 ms, TBT 60 ms, CLS 0.01). The base
  build is checked in the same run. Old problems are listed as notes so the page's owner can see them.
- The claims lint fails on problems in files the PR changed. Older problems elsewhere are listed, and they block the
  next PR that edits that file. Touch a page, bring it to the bar.
- When the browser job runs, rendered claims checks every signed-out launch page, including every generated slug
  in the production build. It uses the ordinary launch list even when CI serves drafts. It checks visible body
  text after loading, without clicking. For `/plan` it supplies fictional answers in a fresh browser context and
  waits for the plan. Pending and withdrawn wording fails anywhere, including shared components.
  Each numeric match from the claims lint must occur inside an approved claim on one of its `surfaces`. The
  script also checks common forbidden product promises. Reviewers still need to judge new wording and paraphrases.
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
