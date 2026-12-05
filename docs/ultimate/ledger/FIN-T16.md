# FIN-T16 ledger — calendar reminders (KW134)

Builder: Claude (build thread), 5 December 2026. **Tier 2** together with FIN-H1 (same PR).

| ID | Acceptance | Before | Residual built |
|---|---|---|---|
| KW134 | Any review or recheck date can be saved as a calendar file. No email, no server, no cost. | Calendar file logic, download and a standalone preview existed (`tests/ult/t16`); only the first session offered it. | Shared `CalendarReminderButton` (`features/calendar-reminders/ui/button.tsx`) shown only for a saved valid date, with distinct screen-reader context and a status message. Wired into the household core: responsibility board recheck dates and the short family review (H2 file `coordination.tsx`, two buttons), and household home review dates (FIN-H1). |

Still to wire (each in its owner's file, later): real-cost-lab follow-up date (after PR 12), recovery map, practice-before-freedom trial, situation help, supportive conversation.

Checks: `tests/ult/fin-t16/button.test.tsx`, existing `tests/ult/t16`; `tsc`; full vitest.
