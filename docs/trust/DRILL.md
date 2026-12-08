# Correction drill

Owner: Team 10 Trust and sources. Plan of record: first drill in Phase 2, then quarterly. Pass mark (roundtable
7 Dec): the wrong step is **withdrawn within 4 hours** of the drill starting, and the fix shows offline (in a saved
or printed copy's "check for updates" route and in the PWA's cached guide once that exists). The public promise is
48 hours (CLM-010); the drill holds us to a much tighter bar so the promise has room.

## Automated part (every PR)

`tests/trust/source-watch.test.ts` plants a material change in a source page and checks that the watcher raises a
recheck naming the guide, keeps the old baseline until a person clears it, ignores date-only noise, reports an
unreachable source without a recheck, and never edits the guide file.

## Live drill (a person, quarterly)

1. **Start the clock.** Ben (or the drill runner) picks a published guide and a step, and writes down the time.
2. **Plant.** Add an entry for that guide's source to `content/watch/rechecks.json` with reason "Correction drill"
   (or run the watcher against a changed copy). Merge: the guide shows "being rechecked" on `/trust/freshness`.
3. **Confirm** the step is "wrong" (by agreement for the drill) following `docs/trust/CORRECTIONS.md`.
4. **Withdraw** the step through a normal PR and add a `COR-nnn` entry to `content/corrections/log.json` with
   `why` starting "Correction drill:". Stop the clock when the withdrawal is live on the site.
5. **Check offline**: open a saved copy of the guide and confirm the update route points to the withdrawn version.
6. **Restore** the step through a second PR with its own log entry, then record the drill below.

A missed 4-hour mark is a finding, not a failure to hide: record it and fix the slow step before the next drill.

## Drill record

| Date | Guide and step | Runner | Time to withdrawal | Offline check | Findings |
| --- | --- | --- | --- | --- | --- |
| Not yet run | | | | | |
