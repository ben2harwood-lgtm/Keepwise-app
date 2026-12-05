# FIN-H18 ledger — first ten minutes (KW135)

Builder: Claude (build thread), 5 December 2026. **Tier 2** (writes the household slice), same PR as FIN-H1 and FIN-T16.

| ID | Acceptance | Before | Residual built |
|---|---|---|---|
| KW135 | A guided first session that always ends with one real output. | Met on paper: a printable action card and a calendar file (`tests/ult/h18`). The card was lost on reload and never reached the household plan. | "Keep it in your household plan" writes the situation, who starts (fixed role) and the review date onto the first action in the FIN-H1 slice, keeping earlier confirmations, then links to the plan. `keepCardInHome` refuses anything outside the card's fixed choices. Screen split into a server wrapper (`ui/index.tsx`, passes the member schema) and the client session (`ui/session.tsx`). |

Checks: `tests/ult/fin-h18/keep-card.test.ts`, existing `tests/ult/h18`; `tsc`; content lint; full vitest.

## Codex review fixes (5 Dec)
- A due recheck is completed with one press: the press records a fresh confirmation, and a confirmation made on or after the review date counts as complete (`reviewDue` in state.ts, used by programme.ts).
- First-session card: keeping saves the choices the shown card was made from, not later form edits, and reports "kept" only after storage accepts the write (`useMember().update` now returns true/false). Covered by `tests/ult/fin-h18/browser.mjs`.
