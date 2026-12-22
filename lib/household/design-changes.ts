/**
 * Changes to Ben's approved dashboard design (20 Dec 2026) that the flow review asked for. Each changes which panels
 * Today shows, so each stays off until Ben says yes; the before and after pictures are in
 * /mnt/project-files/dashboard/for-ben/. Switch one on here, never from the environment.
 *
 * - ageUpDueOnly: show a child's age-up card on Today only while their yearly age check is due (the flow review:
 *   "Shows nothing when nothing is due", and no feature gets its own panel on Today).
 * - phoneTimesNeedChildren: hide "Our phone times" in a home without children (the flow review: homes without
 *   children have no phone time to agree, so no school-night line beyond the picture).
 * - timesStepCounts: count "Agree tonight's phone time" (group times-step) in This week's "X of Y things done", so
 *   agreeing it moves the count (the launch review: the step goes but the count stays at 0). The approved count is the
 *   plan's own steps; the phone-time step is not one of them, so this changes the approved panel and waits for Ben.
 */
export const DESIGN_CHANGES = { ageUpDueOnly: false, phoneTimesNeedChildren: false, timesStepCounts: false } as const;
export type DesignChanges = { readonly [K in keyof typeof DESIGN_CHANGES]: boolean };
