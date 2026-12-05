# FIN-H1 ledger — household programme, next action, evidence and life events

Builder: Claude (build thread), 5 December 2026. Base: `ultimate` at `d41afb4`. Writes only `features/household-home/`, `tests/ult/fin-h1/` and this ledger. Under Ben's 5 Dec KeepWise review rule this is **Tier 2** (household data in browser storage): green CI plus a Codex review before merge.

## Audit (existing work credited first)

| ID | Part B acceptance | Before this change | Residual built |
|---|---|---|---|
| KW001 | Relevant inputs produce different explainable programmes; unsupported needs stay visible. "Editable sequence." | Met for different programmes, reasons and visible gaps (`tests/ult/h1`). **Not met** for editable: only a focus choice changed order. | Set aside and put back (`toggleSkipped`), adult's own order (`moveAction`, beats focus order; first-phone step stays first). |
| KW002 | Every card opens the correct current action and preserves progress. | Met (`tests/ult/h1`: exact first-phone anchor, confirmations kept across events). | Next action now also follows the adult's order, skips set-aside items and returns a due recheck. |
| KW003 | Record what was configured, when, **by whom**, and whether confirmed or technically checked. Manual confirmation never appears as automatic verification. | Met for when and "Marked complete by you". **Not met** for by whom. | Confirmation records a fixed role (`you` / `another-adult`), shown as "Marked complete by another adult in your household, as you recorded it". No observed or verified wording anywhere. |
| KW005 | Each programme assembles maintained components rather than duplicated guidance. | Met (actions reference existing courses, tools, practice). | None. |
| R1 founding offer (plan 3.2) | Assign who's responsible; set a review date, leave and come back. | Not in household home. | Responsibility role per action (fixed roles from `TASK_OWNER_ROLES`, never names) sets `task.ownerRole`. Review date per action sets `task.reviewDate`; once it arrives a confirmed action becomes `needs-recheck` and the next action. Calendar file via FIN-T16's `downloadCalendarReminder` (no email, no server). |

## Data boundary

The slice stays fixed choices only: optional `skipped`, `order`, `assignments`, `reviews` and confirmation `by` are enumerations or valid days. Earlier saved slices read unchanged. Free text, names, unknown roles, duplicates and impossible dates are refused (`tests/ult/fin-h1/editable-plan.test.tsx`). Existing exports and props are unchanged; new view props are optional.

## Checks run (local, 5 Dec)

- `tsc --noEmit` pass; content lint pass; glossary lint pass
- `vitest run tests/ult/fin-h1 tests/ult/h1 tests/ult/h18`: 70 passed; full suite run before push
- `node tests/ult/fin-h1/browser.mjs` (headless Chromium, intercepted origin, 375px): reorder, assign, mark, who, review date, calendar download, set aside, reload, put back, 200% zoom without overflow; no page errors; no outside requests

## Holds

Real device, screen reader and adult walks (X1, X4) remain release gates. Sharing with another adult stays held (FIN-D1).
