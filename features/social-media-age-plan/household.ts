/** What the family dashboard shows about this plan: one step in This week, and a link on each child's card. */
import type { HouseholdFitter } from "../../contracts/household-fit";
import { addDays } from "../../lib/household/state";
import { MAP_APPS, PLAN_SLICE, childrenOnMap } from "./from-map";
import type { StepId } from "./plan";
import { nextForFamily } from "./progress";
import { isExpected, rules as currentRules, type Rules } from "./rules";
import { readSlice } from "./state";

const HREF = `/library/x/${PLAN_SLICE}`;
/** Days after the household map was made. Families whose child already uses these apps hear sooner. */
const OFFER_AFTER = { usesThem: 14, notYet: 56 };
/** A dated job shows from two weeks before its day, and stops asking four weeks after it. */
const SHOW = { before: 14, after: 28 };
/** Our own estimates, for the "About 10 min" line. */
const MINUTES: Record<StepId, number> = { talk: 10, touch: 15, copies: 20, checks: 10, list: 5, accounts: 10, start: 5, review: 10 };

export function fitFor(slices: Parameters<HouseholdFitter>[0], today: string, rules: Rules): ReturnType<HouseholdFitter> {
  if (rules.stage === "stopped") return { week: null, cards: [] };
  const { madeOn, children } = childrenOnMap(slices);
  const plan = slices[PLAN_SLICE] === undefined ? null : readSlice(slices[PLAN_SLICE]);
  const usesThem = (apps: (typeof children)[number]["person"]["apps"]) => apps.some((app) => { const id = MAP_APPS[app]; return id !== null && isExpected(id); });
  const under16 = children.filter(({ person }) => person.ageBand !== "17-18" && (person.ageBand !== "5-10" || usesThem(person.apps)));

  const cards = children.flatMap(({ person, ref }, onMap) => {
    const inPlan = plan ? plan.children.findIndex(({ from }) => from === ref) : onMap;
    if (inPlan < 0 ? true : !plan && !under16.some((child) => child.ref === ref)) return [];
    return [{ person: person.id, label: "Under-16 social media plan", href: `${HREF}#child-${inPlan + 1}` }];
  });

  if (!plan) {
    // Once the start day has gone by, "start the plan" is the wrong thing to offer.
    if (!madeOn || !under16.length || today >= rules.starts || slices[PLAN_SLICE] !== undefined) return { week: null, cards };
    const wait = under16.some(({ person }) => usesThem(person.apps)) ? OFFER_AFTER.usesThem : OFFER_AFTER.notYet;
    return { cards, week: {
      key: `${PLAN_SLICE}:begin`, kind: "offer", from: addDays(madeOn, wait), minutes: 15, href: HREF,
      title: "Start the 26 May plan with your child",
    } };
  }
  const next = nextForFamily(plan, today, rules, (step) => today <= addDays(step.day, SHOW.after));
  return { cards, week: next && today >= addDays(next.step.day, -SHOW.before) ? {
    key: `${PLAN_SLICE}:${next.step.id}`, kind: "due", from: addDays(next.step.day, -SHOW.before), minutes: MINUTES[next.step.id],
    // Away from the plan's own notice, a draft start date has to say it isn't certain.
    title: next.step.id === "start" ? next.step.calendarTitle ?? next.step.title : next.step.title,
    href: `${HREF}#child-${next.index + 1}`,
  } : null };
}

export const householdFit: HouseholdFitter = (slices, today) => fitFor(slices, today, currentRules);
