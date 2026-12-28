/**
 * Plan reminders: the adult's own choice to turn them on, the kw_plan_kept cookie, the plan-here marker, the backup
 * date, and the notes built on them (lib/household/storage-keep.ts, components/household/PlanReminders.tsx and
 * StorageNotice.tsx). This is their one switch: lib/household/reminders-open.ts reads it, and nothing else does.
 * OFF until Astra has passed the full version (A08 J06-4 to J06-13) and Ben has signed its lines (group
 * "plan-reminders"). Even when on, nothing is stored until the adult turns reminders on (J06-4), and the privacy
 * notice must first describe the cookie and the records (J06-10; tests/household/plan-reminders.test.tsx checks it).
 * While this is false nothing is set, read for a note, or shown, and leftovers are removed.
 */
export const PLAN_REMINDERS = false as boolean;
