# FIN-H8 — Own-account privacy reviews

2026-12-04. Build 1, repairs 0 of maximum 2. Builder candidate only; not independently checked, accepted, integrated or released.

## Entry and authority

Source/HEAD `761300a194352d2b734ddb655eb58600f61c0f93`, branch `ult/fin-h8`, clean entry. This issued pin supersedes the proposal card’s historical `e879590` baseline. FIN-00 and existing provider interfaces are retained. Session `01a23fe5-88a2-71d0-9731-d22042bd464e`. Requested route Sol Medium; runtime model/effort are not independently exposed to the builder.

Host admission `~/.local/share/astra-fanout/keepwise-fin-h8-current/host-admission.json`: label FIN-H8, claim `claim-99134-f948ac04b2d6443f9a2acb88ab24eaef`, exact source/cwd match, native ancestor verified, nested coding gate exit 0. Host observations at 2026-12-04T07:12:05.510530+00:00: process observation successful; load 5.0625; free memory 73%; disk 53.09481430053711 GiB; nodes/heavy jobs/test workers 0. These are outer-host admission observations, not current child measurements. Current shared rules and simplicity read; prompt refreshed with `build-policy.py prompt` exit 0. Rules SHA256 `c553f03710f3475578f320dea84ce5b9b2319bc9b76bfd2287d50cd05dff2e41`, simplicity `6951013f7f7c750002f3096a4e9d1c7a467fabe0a4a6b26972169f2493ffeee6`. Direct issued shared-two ceiling takes precedence over older pool wording. No additional writer/queue/coordinator created; queue publication remains with sole coordinator.

## Audit before mutation

Source inspection and authored tests are credited here, never reported as current runtime passes. Applicable Part B: KW040–042; W36; shared architecture/result semantics, data minimisation, source governance, accessibility, privacy and release acceptance. Existing tests `tests/ult/h8/privacy-review.test.tsx` are read-only. No real accounts, children, identifying fixtures, provider calls or held-out data inspected.

| Delivery | Every capability acceptance sentence and W36 constraint | Existing evidence at source | Demonstrated residual before build |
|---|---|---|---|
| KW040 | “Guide adults through visibility, contact, location and advertising preferences.” “Version and account applicability are explicit.” W36: “Own-account scope; source dates; no third-person tracing, face identity inference or automatic deletion claims.” | `guidance.ts`: whatsapp profile/group invitations, iphone-location, google-ads, each applies/limits/sources; iOS 26 explicit. `manifest.ts` adult, self-reported, draft/dark, no permissions. Original tests “declares a dark draft…” and “distinguishes the provider and device scopes…”; “combines selected checklists…” separates unknown from completion. | Not met explicitly across unversioned services: current-app wording can imply known current version. No universal stop/unknown explanation for mismatch, offline or denied access. Practice intro lacks explicit adult-only/own-account/no-live-operation boundary. |
| KW041 | “Help adults inspect their own public exposure and pursue supported removal routes.” “No searching for private information about unrelated people; removal is not guaranteed.” Same W36 constraint above. | own-page, publisher, search-result guides; original-page versus search-result distinction; Google decides eligibility and organisation may decline; no search field/fetcher. Original tests distinguish source page and result and reject undeclared actions. | Not met explicitly: own-page permits any authorised managed page; no direct prohibition on third-person tracing/face identity inference; no plain “removal is not guaranteed” statement. Provider requests need clearly inert practice context. |
| KW042 | “Explain and guide supported camera, speaker, TV and smart-device privacy choices.” “Advice distinguishes device capability, provider access and unknown settings.” Same W36 constraint above. | nest-camera microphone/recording/membership; nest-mini switch versus provider history; samsung-tv versus streaming apps; other-device unknown-model instructions. Original scope test names each distinction. | Core distinction already present: preserve, no rewrite. Add common unknown-version/availability/denied fallback and make device ownership boundary explicit in practice. |

Shared requirements: existing ResultCard supplies examined/observations/unknown/next/undo; ticks are self-reported, never an observed setting or removal. Existing `useState` only, no inputs/forms/uploads/storage/network/provider adapter or account operation. Clear resets only this checklist. Shared-browser privacy is not established by transient state; no persistent-private-mode promise. Source consultation 2026-11-27 remains historical, not a new provider update date, hands-on test or accountable content approval. Source→reviewer/withdrawal integration remains held with FIN-CONTENT/FIN-X3/publication owners; no shared paths allocated here. Responsive/keyboard/screen-reader/phone375/zoom200 and actual-app offline/denied/privacy evidence are not met by source inspection. No curriculum, Mac or scam implementation owned here; their detailed clauses are preserved, with no access to held-out data. No new stored format, fields, library, server or shared-shell changes proposed.

## Intended smallest residual

Clarify practice boundaries and unknown fallback in the existing screen; narrow own-page wording to the adult’s own exposure; remove implied known current app versions and state removal uncertainty. Retain IDs, types, sources/dates, guide count, statuses, plan functions, launch list and emergency pins. Add bounded regression tests only for these user-visible limits and existing manual failure/state boundaries.

## Execution admission

`~/.local/bin/heavy-slot FIN-H8-checks /usr/bin/true` returned exit 75: `HOLD: admission ancestor process observation unavailable; remain held`. No child process/host observation workaround, gate bypass or heavy execution. This prevents required runtime checks here; host must bind fresh admission and rerun against final hashes. Local node_modules is absent; existing installed dependencies in keepwise-ultimate are read-only reuse leads, not a test pass.

## Built residual and caller/regression coverage

Only two product files changed: `guidance.ts` makes WhatsApp/Google web/Nest app version availability explicitly unknown, narrows own-page to own exposure, and explicitly disclaims removal outcomes in publisher/search guides. `ui/index.tsx` shows printable adult fictional-practice/no-third-person/no-scan/no-provider-contact/no-live-settings limits, manual-versus-observed status, offline/denied/mismatch fallback and the distinction between source consultation, provider update, device test and approval. The ResultCard retains removal uncertainty after every step is ticked. No substantial new complexity, abstraction, dependencies or interfaces.

Caller search: guidance feeds plan and UI; direct consumers are the original H8 tests. The generic `app/library/x/[feature]/page.tsx` resolves through the generated shell catalogue, guarded before rendering; Next generates draft registrations only for the existing private local preview. No shared caller edits or new fields. `ReviewTask`, `Review`, `PrivacyPlan`, `TaskStatus`, all IDs, statuses, ten guides and twenty tasks are unchanged. No saved state, schema or migration. `manifest.ts`, `plan.ts`, `privacy.module.css`, `lib/launch.ts`, `lib/signpost.ts` remain byte-identical to the issued baseline.

Coverage after build (authored, execution held):

- KW040: original catalogue/applicability/manual-plan tests retained; new FIN-H8 tests assert visible practice/mismatch/denied/offline uncertainty, unknown service versions, and completion→unknown→pending reversal without changing a separate review. This demonstrates intended regressions, not a current pass.
- KW041: original source-page-versus-result tests retained; new tests assert own exposure and explicit removal limits. No third-person lookup, free text or network action was added. The printable boundary precedes the no-print selection and is asserted by static-markup test. Provider-request instructions remain draft reading material for fictional practice, not actions performed by KeepWise.
- KW042: original device/provider/history/streaming-app scope tests retained; only Nest applicability wording changes, plus the common unknown/denied/offline fallback. All other connected-home task mechanics credited in place without rewrite.

## Checks actually performed

| Check | Current result |
|---|---|
| Required host heavy-slot preflight | **HOLD**, exit 75, exact reason above. No heavy job executed. |
| TypeScript `transpileModule` on both changed product files and new FIN-H8 test, installed TypeScript read-only from `~/.codex/worktrees/keepwise-ultimate/AI Safety Build/node_modules/typescript` | Exit 0, no syntax diagnostics. This is syntax only, neither typecheck nor Vitest. No output files generated. |
| `node --check tests/ult/fin-h8/browser.mjs` | Exit 0. Syntax only; no browser launch. |
| `git diff --check` | Exit 0. |
| `npm run content-lint` | NOT RUN: execution admission held. |
| `npm run typecheck` (`tsc --noEmit`) | NOT RUN: execution admission held. |
| Installed Vitest, existing H8 plus new FIN-H8 regressions and required suite | NOT RUN: execution admission held. No historical test count reused. |
| `npm run build` | NOT RUN: execution admission held. |
| Every `scripts/validate-*.mjs`: `validate-content.mjs`, `validate-sims.mjs` | NOT RUN: execution admission held. |
| Production/preview browser at phone375, zoom200, keyboard/focus/labels, offline/denied/privacy | NOT RUN: execution admission held. Authored runner below is not execution evidence. |
| Cloudflare build | No server/shared-shell change in FIN-H8; conditional here, required at independent integration. NOT RUN. |

No browser origin, preview PID, server process, runtime served tree or browser observation is claimed. Source binding: exact HEAD above, tree recorded in output manifest, plus SHA256/baseline SHA256 for every candidate file. Host execution must record process ownership, checkout/source/tree, actual loopback origin, command exits/logs, candidate hashes and holds in this existing ledger before review. No commit, push, merge, deployment, release, payments, credentials, external messages or live provider/account operation.

## Independent host continuation — not dispatched by this writer

Use the existing host test/resource admission and the exact final candidate hashes. Do not repeat the child gate or bypass missing process observations. Standard check commands, from this exact checkout with its existing lockfile-compatible dependencies made available by the admitted host:

```sh
npm run content-lint
npm run typecheck
npm test -- --maxWorkers=1 --minWorkers=1 --poolOptions.threads.maxThreads=1 --poolOptions.threads.minThreads=1 --poolOptions.forks.maxForks=1 --poolOptions.forks.minForks=1 --no-cache tests/ult/h8/privacy-review.test.tsx tests/ult/fin-h8/privacy-boundaries.test.tsx
npm test -- --maxWorkers=1 --minWorkers=1 --poolOptions.threads.maxThreads=1 --poolOptions.threads.minThreads=1 --poolOptions.forks.maxForks=1 --poolOptions.forks.minForks=1 --no-cache
npm run build
node scripts/validate-content.mjs
node scripts/validate-sims.mjs
```

The host supplies the ordinary private synthetic app preview with dark capability registration and valid synthetic entitled-adult access using the existing shell/guard workflow. Do not weaken access checks or change release flags. Then supply `FIN_H8_BASE_URL` (loopback HTTP), `PLAYWRIGHT_CHROMIUM_EXECUTABLE` (host-admitted), and, if needed, `FIN_H8_SYNTHETIC_STORAGE_STATE` (synthetic only) to `node tests/ult/fin-h8/browser.mjs`. The runner exercises the actual `/library/x/privacy-review` page at 375/640/1280, every guide’s choice/reopen, manual completion separate from unknown, denied storage after hydration, native Tab/ArrowDown, offline choices, print limits, clear/focus, blocked external egress and whole-document geometry at CSS zoom1/2. It intentionally fails if access/preview is unavailable or any whole-document overflow exists, including shared-shell overflow. A 640px viewport is equivalent 1280px/200% reflow; CSS zoom2 is scoped evidence, not native browser-menu zoom.

Host must additionally verify native browser zoom200%, assistive reading/labels/focus, normal-route dark denial, signed-out/direct-resource denial, cold offline navigation, reload/back/restart clearing, synthetic two-adult switch boundaries, no sensitive storage/log/network writes and no provider operation. Auth guard remains shared-owner scope; the scoped runner neither creates accounts nor bypasses denials. Record device/provider/current-source/human suitability evidence separately; simulated choices do not establish real settings, current source accuracy or successful removal.

## Remaining holds and rollback

Two independent Codex technical checks, a separate fresh non-builder PR review with actual candidate/complete Part B/this coverage map, separate acceptance and independent private integration remain mandatory. No checker was impersonated or automatically commissioned from this builder. Initial-review LATER / SIMPLICITY belongs to the fresh reviewer if worthwhile; this build is not its own review. Coordinator publishes actual claim/completion/held-check observations through the existing sole queue, which is outside FIN-H8’s allocation.

Source currency, accountable advice/suitability approval, source→instruction/reviewer publication integration, actual supported device/provider evidence, representative adult accessibility/comprehension and applicable G-RELEASE/G-REVIEWER/G-MAC/G-ADULTS/G-HOLDOUT/G-PROVIDER gates remain open. Draft/dark and current launch list remain in place. No guaranteed removal, observed setting or private persistent-workspace claim is made. Rollback: independent owner reverses the two product-file deltas; no state migration required and prior history preserved. Host tests and reviews must return any repair to this same session within the remaining two-repair cap.
