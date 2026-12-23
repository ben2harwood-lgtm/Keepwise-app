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
 * - eveningBesideTimes: with the menu group open, move the two calmer-evening links into "Our phone times" (dropping
 *   the "Make room for a calmer evening" panel and its sentence) and drop the list of links at the foot of Today, which
 *   the menu holds (the menu review). Off: opening the menu leaves both panels exactly as approved on 20 December.
 */
/**
 * eveningBesideTimes drops Today's foot list of nine links, saying the menu holds them. Four of the nine have no place in
 * the menu yet (lib/member/menu.ts): your plan, set-up steps, your printable pack and browse household tools. Give each a
 * place in the menu before this switch opens. tests/household/evening-foot-links.test.ts fails if the switch is on while
 * any of them is missing from the menu.
 */
export const EVENING_FOOT_LINKS_NOT_IN_MENU = ["/plan", "/library/first-phone", "/library/first-phone/pack", "/library/tools"] as const;

export const DESIGN_CHANGES = { ageUpDueOnly: false, phoneTimesNeedChildren: false, timesStepCounts: false, eveningBesideTimes: false } as const;
export type DesignChanges = { readonly [K in keyof typeof DESIGN_CHANGES]: boolean };
