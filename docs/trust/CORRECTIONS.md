# Corrections: how a wrong step is fixed or withdrawn

Owner: Team 10 Trust and sources (docs/LANES.md). Plan of record: KW166 (correction log and promise), correction
drill (Phase 2, then quarterly). The public promise on `/trust` and `/trust/corrections` is claim CLM-010 in
`content/claims/register.json`.

## The promise

A wrong set-up step in published advice is **fixed or withdrawn within 48 hours of confirmation**. The clock starts
when KeepWise confirms the step is wrong (it has been compared with the official source), not at the first report.
If confirmation takes longer than a day, the page gets the "being rechecked" note while we look.

## Steps

1. **Report arrives** (email on `/trust`, the source watcher, or our own recheck). Note the date in the entry draft.
2. **Confirm**: open the official page the guide cites, follow the step on a real or emulated device where possible,
   and write down what the source says now. If the source moved, find the new official page.
3. **Decide**: correct the step if the right step is known and sourced; otherwise withdraw the guide or the step
   (a withdrawn guide says so and points to the official page) until it can be checked.
4. **Ship** through a normal PR. Correcting published advice is Tier 1, unless it touches legal, payment or privacy
   wording (Tier 2). Update the guide's `updatedAt` only if the whole guide was rechecked.
5. **Log** in `content/corrections/log.json` in the same PR: `id` (next COR-nnn), `page`, `title`,
   `action` (corrected or withdrawn), `what` changed, `why`, `reportedOn`, `confirmedOn`, `fixedOn`. Never delete or
   rewrite an entry; a later fix gets its own.
6. **Tell members** who used the guide, once member notices exist (scam radar for you / corrections to guides you used).

Changes made before a page was first published are drafts and are not logged.

## Out of hours

Ben is the named contact. If he is away with no cover, the promise can't be kept: withdraw CLM-010 (its
`withdrawWhen` says so) rather than leave it showing.
