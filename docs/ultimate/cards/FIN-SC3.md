# FIN-SC3 — Request-check UI, result application and isolated route

Source baseline: `e87959070a324483e28033f2d1ab64d050db5cd5`; branch on issue `ult/fin-sc3`; target private `ultimate` via independent merge owner only.

Status: scoped proposal; not an admission or independent permission to start. Base is the FIN-00 source baseline below; coordinator must pin the actual merged provider candidate before issuing this leaf. One writer, exact roots only; stop on drift/overlap. Existing exported interfaces frozen. Dependencies that already meet their contract need evidence, not a rewrite.

Audit first: one ledger row per owned capability delivery scope, with every applicable Part B acceptance sentence, exact existing test/recorded walk or “not met” and reason. Credit existing code/tests/authored records, then build only demonstrated residual gaps in place. No restyle, moves, speculative abstraction or new library. Any unallocated legacy/shared path needs a coordinator amendment; this card cannot grant it.

Data and controls: dated private synthetic fixtures only; no real child data, live provider/key/calls, new accounts, purchases, outreach, deployment, DNS, credentials or switches. All builders are excluded from held-out scam data; only the separately designated FIN-SC5 author and independent evaluator receive their stage-specific access, never other builders or FIN-00. Preserve launch list, emergency/signpost pins and historical crosswalks. Authored material stays draft or A7-held; only accountable publication owners can approve/publish. Source consultation, technical test and content review are different evidence.

Acceptance process: one build and at most two repairs. Every PR requires a separate fresh Codex review session whose reviewer did not build it and receives the actual candidate, complete Part B and coverage map. Money, sign-in, cross-account data and child-safety wording require two independent Codex technical checks regardless of the minimum below. The builder cannot review, approve or merge its own work. Separate acceptance and the independent merge owner remain required. Serious reachable money/security/child-safety/data-loss/main-journey findings block; other findings go to this leaf’s later file. Initial review only: worthwhile LATER / SIMPLICITY with location, simpler approach and maintenance benefit; never a blocker. Sweeps return repairs to the owner within the same cap; exhausted serious-harm findings go to Ben, dark holds remain.

Required candidate checks through existing test/resource admission: content-lint; tsc --noEmit; installed Vitest with max 2/min 1 workers (Vitest2 threads/forks both capped); production build; every scripts/validate-*.mjs; Cloudflare build for server/shared shell work. Headless browser at phone375px and zoom200%, keyboard/focus/labels, unsupported/offline/denied and relevant privacy boundaries. Bind command exits, origins/processes/checkouts/tree/commit, hashes and holds in the existing leaf ledger. No historical pass count is a current pass. Device/provider/human evidence is a release gate, not fabricated by fixtures. Consumer changes after a provider merge require delta rechecks.

Mechanism/scope: audit then residual only. Delivery IDs: KW007, KW016.

Owns existing SC4 isolation files as part of this same no-network analysis journey. Nothing transmitted or retained by default; online/offline capture, cancellation, back/reload, unavailable advice and CSP tests required.

Dependencies (merged, pinned and relevant interface frozen): FIN-SC2, FIN-H10, FIN-CONTENT. Downstream readiness is not simultaneous execution; sole coordinator owns queue and two total Codex coding workers shared across products; no additional KeepWise pool.

Stage prerequisite before final tuning: FIN-SC5 Stage A pre-tuning freeze/hash and independent template-separation attestation. This is not a dependency on Stage B evaluation; do not read the pack. Record the freeze before any final rule/analyser/UI tuning; evaluator later reads the completed pinned target once.

Minimum independent code checks: 2. Content approval and independent merge remain separate. New library: none. Disable/rollback: keep dark/current launch list and preserve prior history; owning provider supplies reversible state migration if needed. Release gates: G-RELEASE plus applicable G-REVIEWER/G-MAC/G-ADULTS/G-HOLDOUT/G-PROVIDER and held operations listed in index.

## Exact write allocation

- `features/request-check/manifest.ts`
- `features/request-check/ui/`
- `features/request-check/isolated/`

Additional leaf-only evidence/test roots:

- `tests/ult/fin-sc3/`
- `docs/ultimate/ledger/FIN-SC3.md`
- `docs/ultimate/later/FIN-SC3.md`

Existing exact files in these roots (new files only within those bounded roots, after demonstrated gap):

- `features/request-check/manifest.ts`
- `features/request-check/ui/RequestCheck.tsx`
- `features/request-check/ui/RequestResult.tsx`
- `features/request-check/ui/analysis.worker.ts`
- `features/request-check/ui/present-result.ts`
- `features/request-check/ui/release.ts`
- `features/request-check/ui/request-check.module.css`
- `features/request-check/ui/selection.ts`
- `features/request-check/ui/use-analysis.ts`
- `features/request-check/isolated/build.mjs`
- `features/request-check/isolated/entry.tsx`
- `features/request-check/isolated/index.html`
- `features/request-check/isolated/publication.ts`
- `features/request-check/isolated/serve.mjs`
- `features/request-check/isolated/vite-env.d.ts`

## Binding acceptance text

These are the verbatim capability requirements; for split IDs only the delivery scope above is writable. Full Part B is in FIN-00-RECEIPT.md. Shared architecture and detailed experiment/curriculum clauses also bind.

| KW007 **Message scam assistant** | An adult selects or pastes redacted text to inspect requests, pressure, suspicious claims and verification options. | Build + integrate; W19; R2 → R4 | Known limitations, missed cases and false alarms are evaluated before release. First prototype performs no message transmission, URL fetching or runtime-model analysis. |

| KW016 **Explain the result** | Give a concise explanation, uncertainty, source or signal, and a useful next step for every check. | Build; W19; R2 → R4 | A user can distinguish evidence from inference and unknowns. |

## Reuse and implementation/import evidence

- `features/request-check/ui/RequestCheck.tsx`: exports `RequestCheck`; imports `react`, `react-dom`, `../logic/analyse`, `../logic/text-span`, `./RequestResult`, `./release`, `./selection`, `./use-analysis`.
- `features/request-check/ui/RequestResult.tsx`: exports `RequestFailure`, `RequestResult`; imports `react`, `../../../contracts/scam-analysis`, `../../_kit/result`, `../logic/text-span`, `./present-result`, `./release`, `./request-check.module.css`.
- `features/request-check/ui/analysis.worker.ts`: imports `../logic/analyse`, `./release`.
- `features/request-check/ui/present-result.ts`: exports `DisplayRequest`, `presentMatches`; imports `../../../contracts/scam-analysis`, `../logic/text-span`, `./release`.
- `features/request-check/ui/release.ts`: exports `RequestCheckRelease`, `RequestCheckRun`; imports `../logic/bundle`.
- `features/request-check/ui/selection.ts`: exports `REDACTION`, `countWithinLimit`, `replaceSelection`; imports `../logic/analyse`.
- `features/request-check/ui/use-analysis.ts`: exports `useRequestAnalysis`; imports `react`, `../../../contracts/scam-analysis`, `./release`.
- `features/request-check/isolated/build.mjs`: exports `requestPath`, `buildRequestCheck`; imports `node:crypto`, `node:url`, `vite`.
- `features/request-check/isolated/entry.tsx`: imports `react`, `react-dom/client`, `../ui/RequestCheck`, `../ui/analysis.worker?worker&inline`, `./publication`.
- `features/request-check/isolated/publication.ts`: exports `release`; imports `../ui/release`.
- `features/request-check/isolated/serve.mjs`: exports `serveRequestCheck`; imports `node:http`, `node:url`, `./build.mjs`.

## Existing read-only check evidence

- `tests/ult/sc3/browser.test.ts`: checks reviewed text on demand offline, exposes exact words and keeps input out of requests, storage and logs; keeps supported no-match, unsupported, unavailable and expired outcomes distinct; requires the user to confirm English and does not analyse other or unknown languages. Not rerun by FIN-00.
- `tests/ult/sc3/result.test.ts`: registers the adult checker as dark and draft; bounds Unicode code points rather than UTF-16 units; 🏡. Not rerun by FIN-00.
- `tests/ult/sc4/isolated-build.test.ts`: has a single integrity-locked local entry and no fictional or draft release content. Not rerun by FIN-00.
- `tests/ult/sc4/isolation-browser.test.ts`: serves the actual CSP and leaves the normal build without an editor; checks online and offline without requests or storage and clears on navigation and reload; blocks connection attempts in both the document and its blob workers. Not rerun by FIN-00.
