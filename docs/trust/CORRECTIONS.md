# Corrections: how a wrong step is fixed or withdrawn

Owner: Team 10 Trust and sources (docs/LANES.md). The 48-hour deadline from confirmation (KW166, CLM-010)
is withdrawn from `/trust` and `/trust/corrections`. See [the drill](DRILL.md) before considering reinstatement.

## Source watcher

The Source watcher workflow runs weekly, or by hand. It saves its results to the `watch/source-rechecks` branch and
updates the public issue "Source watcher results". It comments there when it raises a recheck or a run fails. Open a
draft pull request from the branch and review it before merging, because the results change `/trust/report`. Then
delete the branch: the next run stops if the branch is already merged. The first fetch of each URL establishes its
baseline. Only subsequent fetches can show a change. Check the listed failures and
dependent pages by hand, then retry. An empty queue alone gives no evidence of coverage.

`content/watch/state.json` records the latest run even on quiet weeks. Last full fetch means every URL in
that run's non-empty inventory returned usable content. It says nothing about whether anyone checked the advice.
The public report uses the merged snapshot. Compare its date with the scheduled run and investigate gaps.
Open the source before acting on a recheck: some sites send the watcher a holding page instead of the real one.
After checking all pages for a changed URL, run the workflow by hand with that address in its `clear` box. It clears
the recheck, checks every source again and says so on the issue. To do it on a branch instead, use
`node scripts/sources/watch.mjs --clear URL` and review the state and queue changes together. Clearing a recheck
does not count as a fetch.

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

Ben still needs to name the operator and deputy. Record handover and acknowledgement times. Keep CLM-010
withdrawn whenever cover is unavailable.
