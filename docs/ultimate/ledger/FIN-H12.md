# FIN-H12 ledger: fictional demo and honest availability catalogue (KW002)

Builder: Claude (build thread), 5 December 2026. Base: `ultimate` after PR 20. **Tier 1** (demo page wording and a display rule; no personal data, money or sign-in). Audit first, then residual gaps only.

## Audit

| Requirement | Evidence | Result |
|---|---|---|
| KW002: next useful action, relevant change and optional practice in one calm view | `features/ultimate-demo/ui/demo.tsx` renders the fictional household's next action from `buildProgramme`; `tests/ult/h12/ultimate-demo.test.tsx` "advances and resets fictional next actions" | Met for the fictional demo. The real household view is FIN-H1 (merged in PR 20). |
| KW002: every card opens the correct current action and preserves progress | Same test: marking advances to the next action (first phone, travel), records one completion, and a reset starts empty. It never touches browser storage. | Met (fictional state only, by design) |
| Card: availability distinguishes configured, mechanism-tested, content-approved, hosted and released | `availability.ts` took route settings from the launch list, and the page says hosted, device and provider evidence is separate. **Gap:** a manifest that was content-approved (`published`) but switched off (`release: "dark"`) showed as "Preview", the same as a draft. | **Residual built** (below) |
| Card: no inherited test count | Page never shows test counts; test asserts no "tests passed" text | Met |
| Held and withdrawn content stays out | Existing test | Met |

## Residual built

- `features/ultimate-demo/availability.ts`: content approval and the release switch are now separate facts. Approved-but-dark content shows "Content approved, switched off in this build". It is never linked and never called available. The other labels are unchanged, and so is the exported shape.
- New test case in `tests/ult/h12/ultimate-demo.test.tsx`. It fails on the previous code, which shows "Preview".

## Not claimed here

Mechanism tests, hosting and the live release stay outside this build's knowledge. The page says so and does not invent them. Release evidence belongs to lane S2 and the release cards.

## Checks (local)

- tsc, content lint: pass. vitest `tests/ult/h12`: 6 pass. The full suite was run before the PR.
- The demo's layout and markup are unchanged apart from one label, so no new browser walk was run. The existing H12 walk is the record.
