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

The four usual steps, then: look over the whole plan; check each child's phone again (only with a child's phone on the
map); talk about the family agreement again (only with a child). Links show only for pages this release serves. A child's change of
age group or a new phone needs nothing here: step 1 already asks, and the plan follows the map.

## Finishing, and age groups on their own

"We've done our check-in" always finishes it, answered or not, and takes the adult to the top of the card, where it says so.
A child's age group that still needs an answer is then a question on the closed card, on Today and, when nothing else is left, under This week. It no longer opens the
whole check-in. When a check-in is due, the dashboard card says so instead of showing a past date.

## Ticks

Every check-in then has a tick on each step, so a parent can open a link and come back. Kept in this browser only
(`lib/household/check-in-ticks.ts`, key `member:check-in:v1`): which steps are ticked, whether the steps are open, the day of
the check-in was started and the day of the check-in before. Removed when the check-in is finished or the adult signs out, and
once there is no map in this browser. Ticks more than 30 days old are ignored. They are not part of the shared plan.

## Email

There is no yearly email. A server can't know the household's date, so it would have to count from another day, which would
give the family two dates. The quarterly check-in email, if an adult asked for it, already leads to the same place.

The older yearly email (`lib/recheck/**`, `kwn_yearly_recheck.sql`) is still in the code, dark: it needs
`KEEPWISE_YEARLY_RECHECK=1` in a development process, has no screen to turn it on, and its database file isn't in the hosted
install list. Its link points at the old card, so change that before using it. Its card was removed on 22 December 2026.
