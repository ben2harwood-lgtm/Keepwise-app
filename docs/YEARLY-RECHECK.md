# The yearly check-in

Once a year the family check-in is a fuller one. It takes the place of that quarter's check-in: one date, one place, no
second card. It opens when Ben has approved every line in `lib/household/yearly-copy.ts` (group `yearly-check-in` in
`lib/household/approval.mjs`). Until then the check-in works exactly as before.

## Which check-in is the yearly one

`yearlyCheckIn` in `lib/household/plan.ts`: the first check-in from 45 days before each anniversary of the plan. Check-ins
come every 91 days, so four of them end a day short of a year; the 45 days make that one count. It is worked out from two
dates the plan already keeps (`madeOn` and `checkIns`), so every adult who shares the plan sees the same thing and nothing
new is stored about the household. A missed year gives one fuller check-in, not several.

## What it adds

The card has its own words once the group opens, for the usual check-in too: 999 and what to do if someone tells you something
worrying come before the steps, nobody has to show messages, and the calendar line says who may see the entry. A guide the
correction log has withdrawn is never linked. The four usual steps, then: look over the whole plan; check each child's phone again (only with a child's phone on the
map); talk about the family agreement again (only with a child). Links show only for pages this release serves. A child's change of
age group or a new phone needs nothing here: step 1 already asks, and the plan follows the map.

## Finishing, and age groups on their own

"Finish check-in" asks first when a step isn't ticked. Then it finishes, age groups answered or not, and takes the adult to the top of the card, where it says so.
A child's age group that still needs an answer is then a question on the closed card, on Today and, when nothing else is left, under This week. It no longer opens the
whole check-in. When a check-in is due, the dashboard card says so instead of showing a past date.

The date it leads to is read from the plan, so a change in another tab is never shown out of date.

An edit on the household page replaces the whole map. `save` in `components/household/HouseholdApp.tsx` therefore refuses one
made from an older copy (`stillStored` in `lib/household/store.ts`), shows the latest plan and saves nothing. This covers every
edit there, and works whether or not the group is open.

## Ticks

Every check-in then has a tick on each step, so a parent can open a link and come back. Kept in this browser only
(`lib/household/check-in-ticks.ts`, key `member:check-in:v1`): which steps are ticked, whether the steps are open, the day of the
first tick, which check-in they belong to, and which children (by plan number or random tag) the phone step covered. They are not
part of the shared plan.

What's stored is the only copy: the page never holds a tick to save later.

- **Which check-in.** The plan's own random tag (the `k` of the adult who made it, given in `startMap`), and the day of the check-in before,
  or the day the plan was made and that there was none. Finishing always changes this, and so does making another plan, so old ticks
  are refused even if the browser wouldn't delete them. Plans made before 28 December 2026 have no tag: they work without one, and keep their ticks when sharing gives them one, apart from the phone step, which is asked again. A second
  check-in can't be opened or finished on the day of the last.
- **30 days** from the first tick. After that they're ignored, and deleted the next time the household page opens, as damaged and
  finished ones are. If a delete fails, for any reason, the page says so and offers to try again. So does the Sharing page when
  "Stop sharing" was asked to remove the plan too.
- **Dated ahead.** Ticks first made later than the device's day aren't shown, changed or deleted by the page, because one of the dates is wrong. The
  card says so and offers no ticks until they agree. The adult can still use "Clear my ticks", finish the check-in or sign out.
- **Every write has a new random code** (`rev`), so a delete tried again never takes a later record that says the same.
- **A tick the browser won't save** isn't kept. The box goes back to what's stored, with a warning beside it, and the adult ticks it again.
- **Several windows.** Saves and deletes take turns (Web Locks) and start from what's stored at that moment. A window showing an
  older check-in saves nothing and says so. "Clear my ticks" deletes only the record on screen when it was pressed, so newer ticks stay.
- **No Web Locks** (Safari before 15.4): the steps have no ticks and nothing is stored, because windows couldn't take turns.
- **Other children.** If the children with phones change, the phone step is asked again. A tick for the children before is never saved.
- They go when the adult signs out, and once there is no map in this browser.

"Finish check-in" refuses, and changes nothing, when the last check-in is dated later than the device's day.

## Email

There is no yearly email. A server can't know the household's date, so it would have to count from another day, which would
give the family two dates. The quarterly check-in email, if an adult asked for it, already leads to the same place.

The older yearly email (`lib/recheck/**`, `kwn_yearly_recheck.sql`) is still in the code, dark: it needs
`KEEPWISE_YEARLY_RECHECK=1` in a development process, has no screen to turn it on, and its database file isn't in the hosted
install list. Its link points at the old card, so change that before using it. Its card was removed on 22 December 2026.
