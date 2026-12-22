/**
 * Changes to Ben's approved dashboard design (20 Dec 2026) that the flow review asked for. Each changes which panels
 * Today shows, so each stays off until Ben says yes; the before and after pictures are in
 * /mnt/project-files/dashboard/for-ben/. Switch one on here, never from the environment.
 *
 * - ageUpDueOnly: show a child's age-up card on Today only while their yearly age check is due (the flow review:
 *   "Shows nothing when nothing is due", and no feature gets its own panel on Today).
 * - phoneTimesNeedChildren: hide "Our phone times" in a home without children (the flow review: homes without
 *   children have no phone time to agree, so no school-night line beyond the picture).
 */
export const DESIGN_CHANGES = { ageUpDueOnly: false, phoneTimesNeedChildren: false } as const;
export type DesignChanges = { readonly [K in keyof typeof DESIGN_CHANGES]: boolean };
