/** What the family dashboard shows about this plan: one step in This week, and a link on each child's card. */
import type { HouseholdFitter } from "../../contracts/household-fit";
import { addDays } from "../../lib/household/state";
import { MAP_APPS, PLAN_SLICE, childrenOnMap, newOnMap } from "./from-map";
import type { PlanStep, StepId } from "./plan";
import { openSteps } from "./progress";
import { isExpected, rules as currentRules, type Rules } from "./rules";
import { readSlice, type PlanState } from "./state";

const HREF = `/library/x/${PLAN_SLICE}`;
/** Days after the household map was made. Families whose child already uses these apps hear sooner. */
const OFFER_AFTER = { usesThem: 14, notYet: 56 };
/** From twelve weeks before the start, early in March 2027, nobody waits longer than a week after making their map. */
const LATE = { daysLeft: 84, wait: 7 };
/** A dated job shows from two weeks before its day, and stops asking four weeks after it. */
const SHOW = { before: 14, after: 28 };
/** Our own estimates, for the "About 10 min" line. */
const MINUTES: Record<StepId, number> = { talk: 10, touch: 15, copies: 20, checks: 10, list: 5, accounts: 10, start: 5, review: 10 };

/** A child's place in the plan moves when another is removed, so keys use their tag where there is one. */
const who = ({ children }: PlanState, index: number) => children[index].from ?? `child-${index + 1}`;

export function fitFor(slices: Parameters<HouseholdFitter>[0], today: string, rules: Rules): ReturnType<HouseholdFitter> {
  if (rules.stage === "stopped") return { week: null, cards: [] };
  const { madeOn, children } = childrenOnMap(slices);
  const plan = slices[PLAN_SLICE] === undefined ? null : readSlice(slices[PLAN_SLICE]);
  const usesThem = (apps: (typeof children)[number]["person"]["apps"]) => apps.some((app) => { const id = MAP_APPS[app]; return id !== null && isExpected(id); });
  const under16 = children.filter(({ person }) => person.ageBand !== "17-18" && (person.ageBand !== "5-10" || usesThem(person.apps)));

  const cards = children.flatMap(({ person, ref }, onMap) => {
    const inPlan = plan ? plan.children.findIndex(({ from }) => from === ref) : onMap;
    if (inPlan < 0 || !plan && !under16.some((child) => child.ref === ref)) return [];
    return [{ person: person.id, label: "Under-16 social media plan", href: `${HREF}#child-${inPlan + 1}` }];
  });

  if (!plan) {
    // Once the start day has gone by, "start the plan" is the wrong thing to offer.
    if (!madeOn || !under16.length || today >= rules.starts || slices[PLAN_SLICE] !== undefined) return { week: null, cards };
    const wait = under16.some(({ person }) => usesThem(person.apps)) ? OFFER_AFTER.usesThem : OFFER_AFTER.notYet;
    const late = [addDays(madeOn, LATE.wait), addDays(rules.starts, -LATE.daysLeft)].sort()[1];
    return { cards, week: {
      key: `${PLAN_SLICE}:begin`, kind: "offer", from: [addDays(madeOn, wait), late].sort()[0], minutes: 15, href: HREF,
      title: "Plan ahead for the under-16 social media rules",
    } };
  }
  // Copies are worth asking for right up to the start, and matter more than any other job that has slipped.
  const lastDay = ({ id, day }: PlanStep) => id === "copies" && rules.starts > day ? rules.starts : addDays(day, SHOW.after);
  const due = openSteps(plan, today, rules).filter(({ step }) => today >= addDays(step.day, -SHOW.before) && today <= lastDay(step));
  const next = due.find(({ step }) => step.id === "copies") ?? due[0];
  if (!next && today < rules.starts) {
    // Every step can be marked before a child gets another app, so the plan has to ask to be opened again.
    const { apps, children: added } = newOnMap(plan, slices, today);
    // As with the first offer, a young child who uses none of these apps isn't a reason to ask.
    const news = { apps, children: added.filter(({ child }) => under16.some(({ ref }) => ref === child.from)) };
    if (news.apps.length + news.children.length) return { cards, week: {
      // Named for what's new, so answering or skipping one doesn't silence the next.
      key: `${PLAN_SLICE}:new:${[...news.apps.map(({ index, apps }) => `${who(plan, index)}-${apps.join("-")}`), ...news.children.map(({ child }) => child.from)].join(":")}`,
      kind: "due", from: today, minutes: 5, href: HREF, title: "Check what’s new for your under-16 social media plan",
    } };
  }
  return { cards, week: next ? {
    key: `${PLAN_SLICE}:${next.step.id}:${who(plan, next.index)}`, kind: "due", from: addDays(next.step.day, -SHOW.before), minutes: MINUTES[next.step.id],
    // Away from the plan's own notice, a draft start date has to say it isn't certain.
    title: next.step.id === "start" ? next.step.calendarTitle ?? next.step.title : next.step.title,
    href: `${HREF}#child-${next.index + 1}`,
  } : null };
}

export const householdFit: HouseholdFitter = (slices, today) => fitFor(slices, today, currentRules);
