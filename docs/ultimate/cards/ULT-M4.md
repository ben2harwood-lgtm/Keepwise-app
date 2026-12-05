# ULT-M4 — Server export/deletion retention and account controls

Source baseline: `e87959070a324483e28033f2d1ab64d050db5cd5`; branch on issue `ult/m4`; target private `ultimate` via independent merge owner only.

Status: scoped proposal; not an admission or independent permission to start. Base is the FIN-00 source baseline below; coordinator must pin the actual merged provider candidate before issuing this leaf. One writer, exact roots only; stop on drift/overlap. Existing exported interfaces frozen. Dependencies that already meet their contract need evidence, not a rewrite.

Audit first: one ledger row per owned capability delivery scope, with every applicable Part B acceptance sentence, exact existing test/recorded walk or “not met” and reason. Credit existing code/tests/authored records, then build only demonstrated residual gaps in place. No restyle, moves, speculative abstraction or new library. Any unallocated legacy/shared path needs a coordinator amendment; this card cannot grant it.

Data and controls: dated private synthetic fixtures only; no real child data, live provider/key/calls, new accounts, purchases, outreach, deployment, DNS, credentials or switches. All builders are excluded from held-out scam data; only the separately designated FIN-SC5 author and independent evaluator receive their stage-specific access, never other builders or FIN-00. Preserve launch list, emergency/signpost pins and historical crosswalks. Authored material stays draft or A7-held; only accountable publication owners can approve/publish. Source consultation, technical test and content review are different evidence.

Acceptance process: one build and at most two repairs. Every PR requires a separate fresh Codex review session whose reviewer did not build it and receives the actual candidate, complete Part B and coverage map. Money, sign-in, cross-account data and child-safety wording require two independent Codex technical checks regardless of the minimum below. The builder cannot review, approve or merge its own work. Separate acceptance and the independent merge owner remain required. Serious reachable money/security/child-safety/data-loss/main-journey findings block; other findings go to this leaf’s later file. Initial review only: worthwhile LATER / SIMPLICITY with location, simpler approach and maintenance benefit; never a blocker. Sweeps return repairs to the owner within the same cap; exhausted serious-harm findings go to Ben, dark holds remain.

Required candidate checks through existing test/resource admission: content-lint; tsc --noEmit; installed Vitest with max 2/min 1 workers (Vitest2 threads/forks both capped); production build; every scripts/validate-*.mjs; Cloudflare build for server/shared shell work. Headless browser at phone375px and zoom200%, keyboard/focus/labels, unsupported/offline/denied and relevant privacy boundaries. Bind command exits, origins/processes/checkouts/tree/commit, hashes and holds in the existing leaf ledger. No historical pass count is a current pass. Device/provider/human evidence is a release gate, not fabricated by fixtures. Consumer changes after a provider merge require delta rechecks.

Mechanism/scope: audit then residual only. Delivery IDs: KW006.

Serial lane. API erasure/export and SQL/script changes are M1-provider requests; billing lifecycle changes are M2 requests. Preview exact retention categories/server/browser/download/provider limits. No invented retention approval.

Inherited privacy hold: adult A signs out and adult B can see or export A's previous choices/progress from browser-wide storage. Server authorization alone does not fix this. FIN-SHELL is the sole browser/member-state writer; ULT-M3 supplies identity requirements and tests without writing those files. Before lifting the hold, require two synthetic adults in the same browser profile: A saves choices/progress, signs out, B signs in, then switch/back/reload/restart/export/restore and inspect retained storage, caches and downloaded/exported data. B must not see or export A's private state. Explain retained downloaded copies and shared-profile limits; no persistent-private claim until the protection boundary is designed and tested. A failing or absent check keeps the privacy/release hold. Consumer regressions and delta checks follow each provider correction.

Dependencies (merged, pinned and relevant interface frozen): ULT-M3. Downstream readiness is not simultaneous execution; sole coordinator owns queue and two total Codex coding workers shared across products; no additional KeepWise pool.

Minimum independent code checks: 2. Content approval and independent merge remain separate. New library: none. Disable/rollback: keep dark/current launch list and preserve prior history; owning provider supplies reversible state migration if needed. Release gates: G-RELEASE plus applicable G-REVIEWER/G-MAC/G-ADULTS/G-HOLDOUT/G-PROVIDER and held operations listed in index.

## Exact write allocation

- `app/account/page.tsx`
- `app/account/BrowserPrivacy.tsx`
- `app/account/receipt/`

Additional leaf-only evidence/test roots:

- `tests/ult/fin-ult-m4/`
- `docs/ultimate/ledger/ULT-M4.md`
- `docs/ultimate/later/ULT-M4.md`

Existing exact files in these roots (new files only within those bounded roots, after demonstrated gap):

- `app/account/page.tsx`
- `app/account/BrowserPrivacy.tsx`
- `app/account/receipt/page.tsx`

## Binding acceptance text

These are the verbatim capability requirements; for split IDs only the delivery scope above is writable. Full Part B is in FIN-00-RECEIPT.md. Shared architecture and detailed experiment/curriculum clauses also bind.

| KW006 **Data and account controls** | Provide export, account recovery, deletion, sharing controls and usable cancellation. | Build; W09; R3 | A customer can manage access and their data without founder intervention. |

## Reuse and implementation/import evidence

- `app/account/page.tsx`: exports `dynamic`, `metadata`; imports `react`, `next/link`, `next/navigation`, `../../components/SiteHeader`, `../../components/SiteFooter`, `../../lib/auth/session`, `../../lib/db`, `../../lib/billing/account`.
- `app/account/BrowserPrivacy.tsx`: exports `BrowserPrivacy`; imports `react`, `../../lib/first-phone/choices`, `../../lib/first-phone/progress`.
- `app/account/receipt/page.tsx`: exports `dynamic`; imports `react`, `next/link`, `next/navigation`, `../../../components/SiteHeader`, `../../../components/SiteFooter`, `../../checklist/PrintButton`, `../../../lib/billing/account`, `../../../lib/auth/session`.

## Existing read-only check evidence

- `tests/account-routes.test.ts`: denies cross-origin and unauthenticated refund and export calls before purchase lookup; a browser purchase ID never selects someone else; rejects extra and repeated fields, reports an expired window, and confirms only explicit confirmation. Not rerun by FIN-00.
- `tests/account-view.test.ts`: does not describe a live self-service refund window or access period on a refunded account; labels a renewal receipt with its original purchase type and amount. Not rerun by FIN-00.
- `tests/account.test.ts`: includes day 14, denies future captures, refunds and the next millisecond; requires development, explicit off mode, the stand-in key and exact loopback URL; allows exact account APIs and partner roots without opening held route families. Not rerun by FIN-00.
