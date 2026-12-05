# FIN-T15 — Browser search over admitted content

Source baseline: `e87959070a324483e28033f2d1ab64d050db5cd5`; branch on issue `ult/fin-t15`; target private `ultimate` via independent merge owner only.

Status: scoped proposal; not an admission or independent permission to start. Base is the FIN-00 source baseline below; coordinator must pin the actual merged provider candidate before issuing this leaf. One writer, exact roots only; stop on drift/overlap. Existing exported interfaces frozen. Dependencies that already meet their contract need evidence, not a rewrite.

Audit first: one ledger row per owned capability delivery scope, with every applicable Part B acceptance sentence, exact existing test/recorded walk or “not met” and reason. Credit existing code/tests/authored records, then build only demonstrated residual gaps in place. No restyle, moves, speculative abstraction or new library. Any unallocated legacy/shared path needs a coordinator amendment; this card cannot grant it.

Data and controls: dated private synthetic fixtures only; no real child data, live provider/key/calls, new accounts, purchases, outreach, deployment, DNS, credentials or switches. All builders are excluded from held-out scam data; only the separately designated FIN-SC5 author and independent evaluator receive their stage-specific access, never other builders or FIN-00. Preserve launch list, emergency/signpost pins and historical crosswalks. Authored material stays draft or A7-held; only accountable publication owners can approve/publish. Source consultation, technical test and content review are different evidence.

Acceptance process: one build and at most two repairs. Every PR requires a separate fresh Codex review session whose reviewer did not build it and receives the actual candidate, complete Part B and coverage map. Money, sign-in, cross-account data and child-safety wording require two independent Codex technical checks regardless of the minimum below. The builder cannot review, approve or merge its own work. Separate acceptance and the independent merge owner remain required. Serious reachable money/security/child-safety/data-loss/main-journey findings block; other findings go to this leaf’s later file. Initial review only: worthwhile LATER / SIMPLICITY with location, simpler approach and maintenance benefit; never a blocker. Sweeps return repairs to the owner within the same cap; exhausted serious-harm findings go to Ben, dark holds remain.

Required candidate checks through existing test/resource admission: content-lint; tsc --noEmit; installed Vitest with max 2/min 1 workers (Vitest2 threads/forks both capped); production build; every scripts/validate-*.mjs; Cloudflare build for server/shared shell work. Headless browser at phone375px and zoom200%, keyboard/focus/labels, unsupported/offline/denied and relevant privacy boundaries. Bind command exits, origins/processes/checkouts/tree/commit, hashes and holds in the existing leaf ledger. No historical pass count is a current pass. Device/provider/human evidence is a release gate, not fabricated by fixtures. Consumer changes after a provider merge require delta rechecks.

Mechanism/scope: audit then residual only. Delivery IDs: KW133.



Dependencies (merged, pinned and relevant interface frozen): FIN-CONTENT, FIN-H12. Downstream readiness is not simultaneous execution; sole coordinator owns queue and two total Codex coding workers shared across products; no additional KeepWise pool.

Minimum independent code checks: 1. Content approval and independent merge remain separate. New library: none. Disable/rollback: keep dark/current launch list and preserve prior history; owning provider supplies reversible state migration if needed. Release gates: G-RELEASE plus applicable G-REVIEWER/G-MAC/G-ADULTS/G-HOLDOUT/G-PROVIDER and held operations listed in index.

## Exact write allocation

- `features/library-search/`

Additional leaf-only evidence/test roots:

- `tests/ult/fin-t15/`
- `docs/ultimate/ledger/FIN-T15.md`
- `docs/ultimate/later/FIN-T15.md`

Existing exact files in these roots (new files only within those bounded roots, after demonstrated gap):

- `features/library-search/index-source.ts`
- `features/library-search/manifest.ts`
- `features/library-search/search.ts`
- `features/library-search/ui/index.tsx`
- `features/library-search/ui/search.tsx`

## Binding acceptance text

These are the verbatim capability requirements; for split IDs only the delivery scope above is writable. Full Part B is in FIN-00-RECEIPT.md. Shared architecture and detailed experiment/curriculum clauses also bind.

| KW133 | **Find it.** Search across published guides, lessons and tools, run in the browser. | 136 capabilities are useless if a worried parent cannot find the right one in ten seconds. | ULT-T15 |

## Reuse and implementation/import evidence

- `features/library-search/index-source.ts`: exports `buildSearchIndex`, `loadSearchIndex`; imports `node:fs`, `node:path`, `gray-matter`, `../../contracts/capability`, `../../lib/launch`, `../../lib/catalogue`, `../../lib/member/content`, `../../lib/member/types`.
- `features/library-search/search.ts`: exports `SearchKind`, `SearchEntry`, `MAX_QUERY_CHARS`, `searchLibrary`; imports .
- `features/library-search/ui/index.tsx`: imports `react`, `../../_shell`, `../index-source`, `./search`.
- `features/library-search/ui/search.tsx`: exports `SearchView`; imports `react`, `../../../lib/member/ui`, `../search`.

## Existing read-only check evidence

- `tests/ult/t15/library-search.test.tsx`: registers a single dark KW133 manifest; excludes draft, held, withdrawn, disabled, malformed and closed-route entries before client projection; loads the existing guarded guide, lesson and tool routes with launch coverage. Not rerun by FIN-00.
