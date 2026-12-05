# FIN-CONTENT — Versioned publication catalogue and compilation boundary

Source baseline: `e87959070a324483e28033f2d1ab64d050db5cd5`; branch on issue `ult/fin-content`; target private `ultimate` via independent merge owner only.

Status: scoped proposal; not an admission or independent permission to start. Base is the FIN-00 source baseline below; coordinator must pin the actual merged provider candidate before issuing this leaf. One writer, exact roots only; stop on drift/overlap. Existing exported interfaces frozen. Dependencies that already meet their contract need evidence, not a rewrite.

Audit first: one ledger row per owned capability delivery scope, with every applicable Part B acceptance sentence, exact existing test/recorded walk or “not met” and reason. Credit existing code/tests/authored records, then build only demonstrated residual gaps in place. No restyle, moves, speculative abstraction or new library. Any unallocated legacy/shared path needs a coordinator amendment; this card cannot grant it.

Data and controls: dated private synthetic fixtures only; no real child data, live provider/key/calls, new accounts, purchases, outreach, deployment, DNS, credentials or switches. All builders are excluded from held-out scam data; only the separately designated FIN-SC5 author and independent evaluator receive their stage-specific access, never other builders or FIN-00. Preserve launch list, emergency/signpost pins and historical crosswalks. Authored material stays draft or A7-held; only accountable publication owners can approve/publish. Source consultation, technical test and content review are different evidence.

Acceptance process: one build and at most two repairs. Every PR requires a separate fresh Codex review session whose reviewer did not build it and receives the actual candidate, complete Part B and coverage map. Money, sign-in, cross-account data and child-safety wording require two independent Codex technical checks regardless of the minimum below. The builder cannot review, approve or merge its own work. Separate acceptance and the independent merge owner remain required. Serious reachable money/security/child-safety/data-loss/main-journey findings block; other findings go to this leaf’s later file. Initial review only: worthwhile LATER / SIMPLICITY with location, simpler approach and maintenance benefit; never a blocker. Sweeps return repairs to the owner within the same cap; exhausted serious-harm findings go to Ben, dark holds remain.

Required candidate checks through existing test/resource admission: content-lint; tsc --noEmit; installed Vitest with max 2/min 1 workers (Vitest2 threads/forks both capped); production build; every scripts/validate-*.mjs; Cloudflare build for server/shared shell work. Headless browser at phone375px and zoom200%, keyboard/focus/labels, unsupported/offline/denied and relevant privacy boundaries. Bind command exits, origins/processes/checkouts/tree/commit, hashes and holds in the existing leaf ledger. No historical pass count is a current pass. Device/provider/human evidence is a release gate, not fabricated by fixtures. Consumer changes after a provider merge require delta rechecks.

Mechanism/scope: audit then residual only. Delivery IDs: KW049.

Sole owner of compilation/validation/CI integration and the publication boundary consumed by every player. L2 requests graph validator changes here. Preserve only-published production loading and paid access guards. No publication decisions, held-to-draft changes, or fabricated source consultations.

Dependencies (merged, pinned and relevant interface frozen): FIN-CONTRACT. Downstream readiness is not simultaneous execution; sole coordinator owns queue and two total Codex coding workers shared across products; no additional KeepWise pool.

Minimum independent code checks: 2. Content approval and independent merge remain separate. New library: none. Disable/rollback: keep dark/current launch list and preserve prior history; owning provider supplies reversible state migration if needed. Release gates: G-RELEASE plus applicable G-REVIEWER/G-MAC/G-ADULTS/G-HOLDOUT/G-PROVIDER and held operations listed in index.

## Exact write allocation

- `content/_schema/`
- `scripts/content/`
- `scripts/validate-content.mjs`
- `scripts/content-lint.mjs`
- `scripts/validate-sims.mjs`
- `.github/workflows/`

Additional leaf-only evidence/test roots:

- `tests/ult/fin-content/`
- `docs/ultimate/ledger/FIN-CONTENT.md`
- `docs/ultimate/later/FIN-CONTENT.md`

Existing exact files in these roots (new files only within those bounded roots, after demonstrated gap):

- `content/_schema/.gitignore`
- `content/_schema/README.md`
- `content/_schema/academy.generated.d.mts`
- `content/_schema/catalogue.ts`
- `content/_schema/paths.mjs`
- `content/_schema/read-catalogue.ts`
- `content/_schema/server.ts`
- `scripts/content/compile.ts`
- `scripts/content/fixture.ts`
- `scripts/content/legacy-courses.ts`
- `scripts/content/legacy-trace.mjs`
- `scripts/content/run.ts`
- `scripts/validate-content.mjs`
- `scripts/content-lint.mjs`
- `scripts/validate-sims.mjs`
- `.github/workflows/ci.yml`
- `.github/workflows/cloudflare-build.yml`

## Binding acceptance text

These are the verbatim capability requirements; for split IDs only the delivery scope above is writable. Full Part B is in FIN-00-RECEIPT.md. Shared architecture and detailed experiment/curriculum clauses also bind.

| KW049 **Twelve-course curriculum** | Deliver the full proposed topic catalogue with suitable routes for children, teenagers and adults. Expanded target: 12 core tracks plus six applied labs, 90 lesson briefs total. | Build; W23; R3 → R4; expanded labs W71 | Published lessons have educational review, clear outcomes and practical activities. |

## Reuse and implementation/import evidence

- `content/_schema/catalogue.ts`: exports `AcademyRecord`, `PublishedCatalogue`, `ContentContext`, `sameVersion`, `sameVariant`, `currentAcademy`, `currentSource`, `selectContent`; imports `../../contracts/capability`, `../../contracts/lesson`, `../../contracts/mission`, `../../contracts/primitives`, `../../contracts/simulation`, `../../contracts/source`.
- `content/_schema/paths.mjs`: exports `compiledContentPath`, `academyFolders`, `sourceFolder`, `workflowFolder`, `authoringFolders`; imports .
- `content/_schema/read-catalogue.ts`: exports `openCatalogue`; imports .
- `content/_schema/server.ts`: exports `loadPublishedContent`; imports `next/cache`, `../../contracts/primitives`, `../../lib/guard`, `./catalogue`, `./read-catalogue`.
- `scripts/content/compile.ts`: exports `filesUnder`, `compileCatalogue`, `writeCatalogue`; imports `node:fs`, `node:path`, `node:crypto`, `../../contracts/lesson`, `../../contracts/mission`, `../../contracts/simulation`, `../../contracts/source`, `../../contracts/workflow`.
- `scripts/content/fixture.ts`: exports `draftMarker`, `paidMarker`, `fixtureFolder`, `draftContent`, `draftLesson`, `publishedFixture`, `writeFixture`, `dynamic`; imports `node:crypto`, `node:fs`, `node:path`, `../../contracts/learning-content`, `../../contracts/lesson`, `../../contracts/mission`, `../../contracts/simulation`, `../../content/_schema/paths.mjs`.
- `scripts/content/legacy-courses.ts`: exports `writeRuntimeCourses`; imports `node:fs`, `node:path`, `../../lib/member/types`.
- `scripts/content/legacy-trace.mjs`: exports `contentTrace`; imports `node:fs`, `node:path`, `gray-matter`, `../../content/_schema/paths.mjs`.
- `scripts/content/run.ts`: imports `node:url`, `node:fs`, `node:path`, `typescript`, `../../content/_schema/paths.mjs`, `./compile`, `./fixture`, `./legacy-courses`.
- `scripts/validate-content.mjs`: exports `runContentCommand`; imports `node:child_process`, `node:module`, `node:url`.
- `scripts/content-lint.mjs`: imports `node:fs`, `node:path`, `node:url`, `../lib/content-lint.mjs`.
- `scripts/validate-sims.mjs`: imports `node:fs`, `node:path`, `node:url`, `../features/academy/sim/logic/graph.mjs`.

## Existing read-only check evidence

- `tests/ult/s3/content-access.test.ts`: runs the existing server entitlement check before opening the membership catalogue. Not rerun by FIN-00.
- `tests/ult/s3/content.test.ts`: generates an ordinary course catalogue without the legacy held lesson material; does not change compiled bytes or gzip size when the 174 draft records are added; omits held, withdrawn, expired, replaced and future effective records. Not rerun by FIN-00.
- `tests/offlaunch-content-safety.test.ts`: (a) every screenshot step warns against copying the image; \n; (b) 17-18 keeps the child routes and never says they no longer apply. Not rerun by FIN-00.
