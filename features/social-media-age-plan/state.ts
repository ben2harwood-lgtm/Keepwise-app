import { list, nullable, oneOf, readRecord, uniqueTextList, validDay } from "../../contracts/primitives";
import { MAX_PEOPLE } from "../../lib/household/state";
import { AGES, STEP_IDS, type Age, type StepId } from "./plan";
import { APP_IDS, isExpected, type AppId } from "./rules";

/** As many children as the household map can hold, by number only. No names, birthdays or free text. */
export const MAX_CHILDREN = MAX_PEOPLE - 1;
export type Mark = { step: StepId; day: string };
export type Child = { age: Age | null; apps: AppId[]; done: Mark[]; /** Which child on the household map this came from: a tag, never a name. */ from?: string };
export type PlanState = { version: 1; children: Child[] };

export const emptyChild = (): Child => ({ age: null, apps: [], done: [] });
export const emptyPlan = (): PlanState => ({ version: 1, children: [emptyChild()] });

const readMark = (value: unknown) => readRecord<Mark>(value, { step: oneOf(STEP_IDS), day: validDay });
function readChild(value: unknown): Child | null {
  const child = readRecord<Child>(value, {
    age: nullable(oneOf(AGES)),
    apps: uniqueTextList(oneOf(APP_IDS), APP_IDS.length),
    done: list((entry) => readMark(entry) !== null, STEP_IDS.length),
    from: (tag: unknown) => typeof tag === "string" && /^(?:p[1-9]\d?@\d{4}-\d{2}-\d{2}|[a-z0-9]{8})$/.test(tag),
  }, ["from"]);
  return child && new Set(child.done.map(({ step }) => step)).size === child.done.length ? child : null;
}

export function readSlice(value: unknown): PlanState | null {
  return readRecord<PlanState>(value, {
    version: oneOf([1]),
    children: list((entry) => readChild(entry) !== null, MAX_CHILDREN, 1),
  });
}

function change(state: PlanState, index: number, edit: (child: Child) => Child): PlanState {
  return { ...state, children: state.children.map((child, i) => i === index ? edit(child) : child) };
}
export const setAge = (state: PlanState, index: number, age: Age) => change(state, index, (child) => ({ ...child, age }));
/** Steps worked through app by app. A mark made before an app was added doesn't cover that app. */
const PER_APP: readonly StepId[] = ["touch", "copies", "accounts"];
const mayBeCovered = (app: AppId) => isExpected(app) || app === "other" || app === "youtube-kids";
export const toggleApp = (state: PlanState, index: number, app: AppId) => change(state, index, (child) => child.apps.includes(app)
  ? { ...child, apps: child.apps.filter((id) => id !== app) }
  : {
      ...child,
      apps: APP_IDS.filter((id) => id === app || child.apps.includes(id)),
      done: mayBeCovered(app) ? child.done.filter(({ step }) => !PER_APP.includes(step)) : child.done,
    });
export const toggleStep = (state: PlanState, index: number, step: StepId, day: string) => change(state, index, (child) => ({
  ...child,
  done: child.done.some((mark) => mark.step === step) ? child.done.filter((mark) => mark.step !== step) : [...child.done, { step, day }],
}));
/** Mark one step for several children at once. */
export const markStep = (state: PlanState, indexes: readonly number[], step: StepId, day: string): PlanState =>
  indexes.reduce((next, i) => next.children[i].done.some((mark) => mark.step === step) ? next : toggleStep(next, i, step, day), state);
export const addChild = (state: PlanState): PlanState =>
  state.children.length < MAX_CHILDREN ? { ...state, children: [...state.children, emptyChild()] } : state;
export const removeChild = (state: PlanState, index: number): PlanState => {
  const children = state.children.filter((_, i) => i !== index);
  return { ...state, children: children.length ? children : [emptyChild()] };
};
