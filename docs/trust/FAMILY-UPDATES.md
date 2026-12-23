# Family updates: from a checked change to a notice

Members see a dated notice when a law, app or device changes in a way that affects someone on their household map.
It shows on `/library/whats-changing`. The family dashboard names the newest one that matches and isn't answered,
except on the day the household is set up. The dashboard may leave that line out for something more urgent, such as an
open problem. Nothing is marked as answered until the parent presses Done or Not for us.

## Who sees it, and what stays private

- Every signed-in member is sent the same list. `lib/changes/match.ts` picks out theirs in the browser, from the
  household map already saved there. No request says who matched, and the links don't prefetch, because that would.
- Changes that don't match are still listed underneath, so a half-finished map never hides one.
- "Done" and "Not for us" keep the notice's id in the browser (the `family-updates` slice). It isn't shared or sent.

## Adding one

1. The source watcher raises a recheck, or someone spots a change. Read the official page.
2. Run `node scripts/changes/notices.mjs --draft URL` for a starting entry and add it to `content/changes/log.json`.
   - `state` is `planned` (not in force), `announced` (the company says so, reach unconfirmed) or `changed`.
   - `affects`: `who` (`children` or `anyone`), and optionally `ages` and `uses`. Both must fit when both are given.
   - `reviewBy` is at most 45 days after the oldest source check for a planned change, and 90 for the rest.
   - `link` goes where the parent can do what `todo` says: a KeepWise page that covers it, or one of the entry's own
     sources until a page does.
   - Say what the page says. If it doesn't mention the UK, say that. Don't promise a setting keeps a child from harm.
3. A second reader who didn't write it opens every source, then puts their name in `reviewedBy`.
4. Register the words: one claim, owner `KW-CHANGES/<id>`, `wording` is the title and `lines` are `changeLines(entry)`.
   `tests/changes` fails until they match word for word.
5. Ben approves it. Set the claim to approved with the date, then run `node scripts/approved-wording.mjs <claim id>` and
   commit both files.

It then shows on the next deploy. If a word, its date, who it is shown to or a source changes later,
it closes until he approves it again. Updating only `checkedOn` and `reviewBy` keeps it open.

## Held entries

An entry with `hold` never shows, even when its wording is approved and the other notices are open. CHG-001 (the under-16
rules) is held by launch rule 4 and FIN-C19. Approving its wording doesn't lift that: Ben has to lift the rule itself.
Then take `hold` out, and update the test that names CHG-001.

## First release

A version from before this one can't read saved data once someone has answered a notice: their household shows as
unreadable until the site moves forward again. So never roll a public site back past the first version that has it.
If this is in the first version the public ever sees, the screens' claim (`KW-CHANGES/screen`) can be approved in time
for it. If the public already has an earlier version, release this with that claim pending and approve it in the next one.

## Keeping it right

- `node scripts/changes/notices.mjs` lists what is live, waiting, due a check or hidden. Run it with the weekly source check.
- After `reviewBy` a notice hides itself. Check the sources, update `checkedOn` and `reviewBy`, and it comes back.
- If a source has an open recheck, the notice leaves the dashboard and the page says we're looking at it again.
- That only happens once the watcher's results are merged, and some official sites refuse the watcher. The report names
  the pages it hasn't read. Check those by hand, because "no open recheck" says nothing about them.
- To take one down, set `withdrawnOn`. If it was wrong, also add an entry to the [correction log](CORRECTIONS.md).

## Not built yet

Members see updates when they open KeepWise. An email or phone alert would need its own opt-in, and could only say
that there is something new, because the server doesn't know which families match.
