# FIN-H2 ledger: coordination, agreements, roles, review and local worksheets

Builder: Claude (build thread), 5 December 2026. Base: `ultimate` after PR 20. Audit only. **No residual code gap found at the day-one scope (R3–R4).** Sharing between accounts (R5) is held, as the card's release column says.

| ID | Acceptance | Evidence | Result |
|---|---|---|---|
| KW061 Living household agreement | Changes are understandable, versioned and explicitly accepted | Rule checkboxes plus "Accept and save revision" (`coordination.tsx`). `state.ts` requires an adult commitment and keeps numbered versions with a reason. Test: "requires an adult commitment and keeps accepted, corrected and reverted versions" | Met |
| KW062 Responsibility board | Permissions and concurrent edits preserve the correct owner and state | Per-task owner role, state, review date and completion date. Writes go through `expectedRevision` plus a Web Lock. Tests: "preserves responsibilities and completion dates when unrelated tasks change", "rejects a stale write". Calendar file for a recheck date added by FIN-T16 (PR 20) | Met (one browser, local) |
| KW063 Short family review | Can be skipped or resumed without punitive streaks | Review keeps its step when paused or rescheduled, can be skipped, and completes with a date. No streaks or counts anywhere. Test: "persists a paused review, keeps its step when rescheduling, and finishes with a date" | Met |
| KW064 Two-home coordination | Ending sharing stops new access without deleting each home's own records | R3 local planning: printable two-home sheet built from the Caregiver and Two-Home tool's wording. No sharing exists, so nothing can leak. | R3 met. **R5 sharing held** (needs accounts and the household sync gate) |
| KW065 Temporary carer brief | Link forwarding does not grant access to a different account | R3 local pack: printable carer brief, no links, no account data | R3 met. **R5 invited-adult access held** |
| KW066 Decision history | No unnecessary narratives; correction, export and deletion work | Reasons come from a fixed list (no free text). Correction is a reason. Export and restore go through household data (S2). "Clear coordination choices" asks for confirmation. Test: "round-trips through S2 export/import and clears only the coordination slice" | Met |
| KW071 Family verification card | No account secrets or actual verification phrase are stored | Printable checking card tells families to agree any phrase offline and leave it off. There is no input for a phrase or secret. | Met |

## Holds

- KW064/KW065 sharing: R5. Needs authenticated household sharing (G3-SYNC), which is not approved for this build.
- Device, screen-reader and real-adult evidence stay release gates (G-MAC, G-ADULTS), not fixture claims.

## Checks (local)

- `tests/ult/h2/household-coordination.test.ts` passes in the full vitest run on this base.
