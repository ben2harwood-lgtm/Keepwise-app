# FIN-T4 — KW108 builder ledger

## Original-owner repair 1 — 2026-12-04

**Current state: repair candidate prepared; guarded browser delta check, A3 attribution, separate PR review and acceptance pending. Must not integrate.** Build 1 plus repair 1 used; one repair remains. The build-1 sections below remain historical evidence, including their original missing-dependency/test holds.

- Clean entry on `ult/fin-t4` at issued repair source `e988654712ab7133090b90c165c45c6386025e10`. Same saved session `01a23ddf-aff3-7720-bb92-7f2d0b03ef65`, current native claim `claim-95050-af504478381949aab645aa37f0614b2e`. Current claim/source/session/roots verified read-only. Outer `resume-repair1/host-admission.json` records verified ancestor and nested gate exit 0, PGID 95065, observed load 4.835, free memory 73%, disk 53.520 GiB, node count 1 and one heavy job. Its explicit test instruction is: “Use host heavy-slot after candidate return; actual test commands and results will be separate.” No additional coding worker or coordinator started.
- Original order, current card/AGENTS and original receipt reread; full Part B reading retained from build 1. BUILD_RULES and simplicity identities remain `c553f03710f3475578f320dea84ce5b9b2319bc9b76bfd2287d50cd05dff2e41` and `6951013f7f7c750002f3096a4e9d1c7a467fabe0a4a6b26972169f2493ffeee6`; current full files reread and `build-policy.py prompt` refreshed read-only (exit 0). Direct latest order retains shared two-worker limit and independent Codex checking. Requested Sol Medium; runtime metadata not independently confirmed. No new simplicity observation on this repair.
- Independent receipt read and SHA-256 verified: `/private/tmp/keepwise-fin-t4-independent.V1CE0G10/browser-2026-12-04T06-56-58-477Z/browser.json`, `b56ee106312f2b5a59106cf429381d3689261ba3c671908e98d40356a825a31f`. Receipt names candidate `d3b5db054810a5eaf5be965f0d8f55307627bd96`, tree `c1afe79103eac9830c19f3e1d4da0a3c5968b50b`, isolated checkout `/private/tmp/keepwise-fin-t4-independent.V1CE0G10/a3/candidate`, origin `http://127.0.0.1:3375`, runner PID 78723 and preview PID 79145. Its feature UI bytes match the issued repair baseline exactly (SHA-256 `107ee0986d9ff1b1d49b63f52f68dc7a526f1fdb39aa3e6cc2c7b8a353fafc8f`). This supplies finding provenance, not current-candidate verification.
- Finding: at 188 CSS px, Prepare a sample and I could not find the copy extend right to 216 and 266 px. The shared `.button` rule in `app/brand.css` supplies `white-space: nowrap`. Fixed only in the feature UI: all six drill buttons use the same local style with normal whitespace, a 100% border-box maximum, wrapping for long text, readable line height and vertical padding. Native buttons, original labels, focus styles and 44px minimum target height are retained. No text truncation, hidden overflow, font shrinking, shared CSS or chrome changes. The separately reported shared chrome 3px overflow remains separately attributed and unresolved by FIN-T4; no page-width correction or masking is introduced.
- Added `tests/ult/fin-t4/geometry.browser.mjs`, following the existing `tests/ult/t1/browser.mjs` esbuild/Playwright component harness pattern and installed dependencies. It mounts the actual feature with actual brand/result CSS and tests local button geometry at 375 and 188 CSS px through initial, prepared and missing-copy receipt states. It checks every visible button and rendered text bounds for full visibility, no clipping, minimum font/target sizes, keyboard activation and clear-focus return. Synthetic generated sample only; no real file or backup. An in-process fulfilled loopback document provides Web Crypto's secure context; all other HTTP requests are aborted, and runtime requests/errors must remain empty. It does not serve the app, bypass a guard or activate dark preview. No assertion subtracts shared document overflow. Full guarded app review remains independent.

Cheap checks on this repair, captured under `resume-repair1/cheap-checks.json` with logs:

| Command | Result |
|---|---|
| `node --check tests/ult/fin-t4/geometry.browser.mjs` | Exit 0; syntax only. |
| `node scripts/content-lint.mjs` | Exit 0; zero violations across 822 files. |
| `git diff --check` | Exit 0. |
| Exact write allocation and preserved-boundary byte check | PASS in candidate-hashes generation; current base retained. |

**Not run by builder:** geometry browser, Vitest, TypeScript, production/Cloudflare builds and full A3. Local dependencies remain absent; tests are assigned to host heavy-slot after return. No fresh browser dimensions, origin or browser/server PID exist for this repaired candidate. Prior receipt's functional/offline/denied/download/guard observations remain attributed to its exact prior candidate and must not be counted as this delta's passes.

Independent continuation: run `node tests/ult/fin-t4/geometry.browser.mjs` through existing resource admission, then guarded targeted browser check on the actual pinned repaired candidate, including 188px and 375px full labels, focus, preserved originals, renamed exact matches, missing/changed/wrong-version/unreadable/unsupported and offline comparison. Report feature spills separately from the unchanged shared chrome 3px spill. Bind actual origin/process/checkouts/tree/commit/hashes; attribute A3 to this delta and preserve required workers max 2/min 1. Separate fresh PR review and acceptance remain mandatory before serial private merge. Any device/provider/human and release gates remain held. No real data, account/payment action, provider connection, publication or activation. Logic, manifest, exported interfaces, data handling, launch/guard and signpost pins unchanged. No commit/push/merge by builder.

Current manifest is `resume-repair1/candidate-hashes.json` in the original registered output root, with task/source/native claim/session and a `files` array of path, SHA-256 and baseline SHA-256 (`absent` for the new geometry test). The sole coordinator owns queue publication and final pinning. The candidate is this source plus the hashed uncommitted delta; no candidate commit is claimed.

---

2026-12-03. Build 1; repairs 0 of 2. Prepared candidate, independent checking and acceptance pending. No integration or release credit.

## Entry and authority

Clean entry on `ult/fin-t4`, HEAD/source `ddcf17dd7b03ee1aa03f022bc22183716effa4d8` (direct issued base supersedes the historical card base). Full Part B in `docs/ultimate/FIN-00-RECEIPT.md`, FIN-T4 card, repository AGENTS, master spec, current BUILD_RULES, simplicity rule and session policy read. The direct bounded order controls over historical unlimited/pool language. Two total coding workers; no helper dispatched. `build-policy.py prompt` refreshed current rules read-only (exit 0).

Native claim: `claim-85071-cb525f5edc6a4fed9c40a24db3f20702`; saved session `01a23ddf-aff3-7720-bb92-7f2d0b03ef65`; normal output root `~/.local/share/astra-fanout/keepwise-fin-t4-current`. Outer `host-admission.json` binds source/cwd/claim, verified native ancestor, nested coding gate exit 0 and host group 85086. This session does not modify the claim/sole coordinator queue. Requested Sol Medium; runtime model/effort not independently exposed. No account/route fallback.

## Initial audit before implementation

Existing evidence is source inspection and authored tests, **not a fresh pass**. One owned delivery scope:

| Scope | Every binding KW108/W56 acceptance sentence | Exact existing evidence and residual disposition |
|---|---|---|
| KW108 / W56 | Generate a distinctive test file and record its local hash. Guide the adult to back it up and later select a restored copy; compare locally and issue a scoped receipt. Do not delete any original or perform a device restore. Acceptance: an exact restored sample matches; changed, missing and wrong-version files are explained; the receipt claims only that this sample matched at this time. The backup provider and restoration route are adult-reported unless separately observed. W56: Matching/missing/wrong-version cases; restoration path labelled adult-reported; no file deletion or whole-backup guarantee. | `features/backup-restore-drill/logic.ts`: UUID sample, SHA-256, capped strict reference parser, exact bytes plus digest comparison, dated sample-only receipt. `tests/ult/t4/backup-restore-drill.test.ts`: distinct samples/hash; resumed reference and renamed match; missing/changed/unrelated/wrong-version cases; digest mismatch; oversize/denied; strict reference parsing; dark draft and preparation UI. Existing UI provides separate-location restore and keep-original instructions, location self-report, scoped result and clear. Residual: explicit no-device-restore/sample-only/no-upload guidance; explain changed bytes and unobserved provider/route; show exact timestamp/hash; invalidate prior reference when loading a replacement fails so a different drill cannot remain active accidentally. Human scope comprehension and current browser/runtime checks not met: independent evidence still required. |

Shared Part B acceptance applied to this scope: result vocabulary (examined/observed/unknown/next/repeat), phone and 200% zoom, keyboard/focus/labels, usable empty/denied/unsupported/offline states, inspectable export, bounded local processing, preserved originals, no private content in telemetry/logs/URLs/storage and honest clear/download limits. Existing shared `features/_kit/result.tsx`, native labels/fieldsets/status, size caps and temporary React state are reused. No new receipt shape, store, library, route, guard or provider. Detailed Mac/scam/curriculum clauses were read: native DNS, message analysis, held-out evaluation and curriculum authorship are outside FIN-T4; only their shared evidence/privacy/accessibility principles apply. CUR-15-L2 and MIS-15-B require distinguishing sample assurance from whole-backup assurance; linked editorial delivery remains its own owner. A selected matching file alone does not prove its route. No real files/backups are allowed for this build.

## Candidate changes

`features/backup-restore-drill/ui/index.tsx`: explicit harmless-sample-only/local-processing guidance; original/device-restore warning; route/whole-backup limitations; precise comparison timestamp; wrapped visible reference digest; adult-reported location label; repeat and downloaded-file limits. Failed replacement reference imports now clear the previous sample/reference/location before reading so no stale drill remains available. Cancellation with no file leaves the current drill unchanged. Existing comparison logic, manifest, receipt format and exported interfaces remain frozen. No substantial new complexity required.

`tests/ult/fin-t4/restore-boundary.test.ts`: authored synthetic regressions for up-front scope/data wording, unavailable digest remaining unreadable, actual-byte limits despite understated file sizes and denied reference reads. Included by the existing `tests/**/*.test.{ts,tsx}` Vitest pattern; **not executed here**. Existing `tests/ult/t4/backup-restore-drill.test.ts` remains unchanged and must be rerun alongside it. No new library or copied implementation.

## Actual checks and holds

Output logs and exits are in the registered output root, `builder-checks.json`. Node `v24.17.0`, npm `11.13.0`; no installed `node_modules/.bin/vitest` or local dependency tree. No dependency installation or network calls performed. Lightweight checks:

| Command | Actual result |
|---|---|
| `node scripts/content-lint.mjs` | Exit 0; 0 violations across 822 files. |
| `node scripts/validate-content.mjs` | Exit 1; `MODULE_NOT_FOUND`, missing `vite-node/vite-node.mjs`. Not a content pass. |
| `node scripts/validate-sims.mjs` | Exit 0; 50/50 authored simulation graphs. This is graph validation only, not restore evidence. |
| `git diff --check` | Exit 0. |
| `/bin/ps -axo pid=` | Denied: operation not permitted. |
| `/usr/sbin/sysctl -n vm.loadavg` | Exit 1: operation not permitted. |

`tsc --noEmit`, installed Vitest, production build and headless browser are **HELD, not run**: dependencies absent and current process/load observations unavailable inside this sandbox. Heavy-slot policy requires successful current observations; the outer coding admission does not admit heavy tests (its historical load was 9.084, above the <8 heavy limit). No heavy process, alternate checkout, server or browser was launched. No served origin/PID exists for this candidate. Cloudflare build: not applicable to this leaf-only client component delta; remains part of independent integration A3 as required by the coordinator. Both discovered `scripts/validate-*.mjs` were attempted. No historical passes are carried forward.

Independent continuation, before acceptance: install/use dependencies through existing admission, rerun content validation/typecheck/production build and installed Vitest capped at max 2/min 1 workers, including the old and new FIN-T4 tests; A3 and real candidate browser check at 375px and 200% zoom, keyboard/focus/labels, offline and unavailable-crypto/denied-file states. Exercise prepare/download/reference reload, renamed exact match, changed/missing/wrong-version, receipt contents and exact time, repeated comparison, location-change invalidation, clear/focus and no-file cancel. Specifically prepare a drill, attempt malformed/denied replacement reference, confirm old compare controls/downloads disappear, load a valid reference and compare again. Capture network/storage and confirm selected sample/reference bytes, filenames and hashes do not leave the local comparison context. Existing guard must still deny unauthorized routes. Bind exact origin/PID/checkout/tree/hash/commit; no real backups/files/provider connections permitted.

Human comprehension of the scoped receipt, screen-reader/representative adult use, device/provider observations and applicable G-RELEASE/G-REVIEWER/G-ADULTS/G-PROVIDER gates remain outstanding. Fixtures establish only their own layer. Fresh independent PR review, separate private acceptance and independent merge owner follow return; builder did none of these. Initial independent review alone may record worthwhile LATER / SIMPLICITY in the allocated later file; no builder self-review is claimed. Build 1 used, no repairs used.

## Boundary and provenance

Only the allocated UI, leaf tests and this ledger changed. Logic, manifest (`draft`, `dark`), launch list, emergency/signpost pins, shared contracts, access guard, historical crosswalks and all provider paths remain byte-identical to the base. Clear affects tab state only; downloads remain adult-controlled. No real data, backups, remote calls, accounts, connections, activation, publication, upload, commit, push, release or merge. Rollback is restoring this bounded UI delta while keeping current dark controls.

`candidate-hashes.json` in the registered output root binds task/source/native claim, all changed paths with current SHA-256 and baseline SHA-256 (new paths `absent`), plus preserved boundary hashes. Source/tree identity is the pinned base plus that exact uncommitted file set; it is not a candidate commit. Sole coordinator must record returned writer completion/claim observations in its existing queue.

```yaml
session_record_version: 1
task_id: FIN-T4
project: KeepWise Ultimate
role: builder
thread_id: 01a23ddf-aff3-7720-bb92-7f2d0b03ef65
surface: codex-cli
host: builder-mac.local
authorised_route_ref: native claim-85071-cb525f5edc6a4fed9c40a24db3f20702
repository: keepwise
integration_target: private ultimate
integration_target_revision: ddcf17dd7b03ee1aa03f022bc22183716effa4d8
worktree: ~/.codex/worktrees/keepwise-fin-t4/AI Safety Build
branch: ult/fin-t4
starting_base_revision: ddcf17dd7b03ee1aa03f022bc22183716effa4d8
source_pin: ddcf17dd7b03ee1aa03f022bc22183716effa4d8
candidate_revision: uncommitted; registered candidate-hashes.json
last_validated_revision: file hashes in registered candidate-hashes.json; lightweight checks only
allowed_files_ref: direct FIN-T4 card exact allocation
governing_contract_ref: issued FIN-T4; complete Part B in FIN-00-RECEIPT.md
model_requested: Sol
effort_requested: medium
model_runtime_confirmed: unknown
effort_runtime_confirmed: unknown
runtime_confirmation_ref: not independently exposed; outer native admission retained
last_completed_turn: build 1 handoff
last_receipt_ref: docs/ultimate/ledger/FIN-T4.md
state: prepared; not tested completely; must not integrate pending independent checks
resumed_from_thread_id: none
successor_reason: none
preflight_ref: clean pinned base; registered host-admission.json
result_id: FIN-T4-build-1-20261203
acknowledgement_ref: pending sole coordinator
ci_evidence_ref: registered builder-checks.json; A3 pending
reviewer: pending fresh independent Codex session
review_evidence_ref: none
accepting_actor: pending independent owner
acceptance_evidence_ref: none
outstanding_holds: dependency/resource admission; A3; browser; fresh review; private acceptance/merge; product release gates
builder_finished_at: 2026-12-03
coordinator_acknowledged_at: unknown
integrated_at: none
merged_revision: none
```
