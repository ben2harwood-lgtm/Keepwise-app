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
 * - holidayStartsFromTerm: on switching to Holidays with no holiday time stored, store the school-night time as the
 *   holiday time (the family can change it), so Today shows a time straight away instead of "Agree tonight's phone
 *   time" to a family that has already agreed one. Off: the holiday time stays unset until the family chooses it.
 * - checkedDevicesOnly: Your household's "N to check" counts only devices a plan step checks, and the person tiles list
 *   devices no step covers (an adult's phone, a computer) by name alone, without "No check recorded", together. Off: an adult's phone
 *   counts as one to check for ever, as approved (the launch review: "1 to check" after every step is done).
 * - answeredCounts: a map question answered (who someone checks with, their main account, how they get back in) counts
 *   as done in This week's "X of Y things done", so answering moves the count from 0 of 8 to 1 of 8. Off: as approved,
 *   the question leaves the plan once answered, so the count goes from 0 of 8 to 0 of 7.
 * - addChildAiTools: the add-a-child form asks for AI tools too, with the editor's own AI tools control. Off: AI tools
 *   are set under Edit once the child is added, as approved.
 */
/**
 * eveningBesideTimes drops Today's foot list of nine links, saying the menu holds them. Four of the nine have no place in
 * the menu yet (lib/member/menu.ts): your plan, set-up steps, your printable pack and browse household tools. Give each a
 * place in the menu before this switch opens. tests/household/evening-foot-links.test.ts fails if the switch is on while
 * any of them is missing from the menu.
 */
export const EVENING_FOOT_LINKS_NOT_IN_MENU = ["/plan", "/library/first-phone", "/library/first-phone/pack", "/library/tools"] as const;

export const DESIGN_CHANGES = { ageUpDueOnly: false, phoneTimesNeedChildren: false, timesStepCounts: false, eveningBesideTimes: false, holidayStartsFromTerm: false,
  checkedDevicesOnly: false, answeredCounts: false, addChildAiTools: false } as const;
export type DesignChanges = { readonly [K in keyof typeof DESIGN_CHANGES]: boolean };
