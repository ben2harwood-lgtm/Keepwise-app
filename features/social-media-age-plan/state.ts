import { list, nullable, oneOf, readRecord, uniqueTextList, validDay } from "../../contracts/primitives";
import { AGES, STEP_IDS, type Age, type StepId } from "./plan";
import { APP_IDS, type AppId } from "./rules";

/** Up to four children, by number only. No names, birthdays or free text. */
export const MAX_CHILDREN = 4;
export type Mark = { step: StepId; day: string };
export type Child = { age: Age | null; apps: AppId[]; done: Mark[] };
export type PlanState = { version: 1; children: Child[] };

export const emptyChild = (): Child => ({ age: null, apps: [], done: [] });
export const emptyPlan = (): PlanState => ({ version: 1, children: [emptyChild()] });

const readMark = (value: unknown) => readRecord<Mark>(value, { step: oneOf(STEP_IDS), day: validDay });
function readChild(value: unknown): Child | null {
  const child = readRecord<Child>(value, {
    age: nullable(oneOf(AGES)),
    apps: uniqueTextList(oneOf(APP_IDS), APP_IDS.length),
    done: list((entry) => readMark(entry) !== null, STEP_IDS.length),
  });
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
export const toggleApp = (state: PlanState, index: number, app: AppId) => change(state, index, (child) => ({
  ...child,
  apps: child.apps.includes(app) ? child.apps.filter((id) => id !== app) : APP_IDS.filter((id) => id === app || child.apps.includes(id)),
}));
export const toggleStep = (state: PlanState, index: number, step: StepId, day: string) => change(state, index, (child) => ({
  ...child,
  done: child.done.some((mark) => mark.step === step) ? child.done.filter((mark) => mark.step !== step) : [...child.done, { step, day }],
}));
export const addChild = (state: PlanState): PlanState =>
  state.children.length < MAX_CHILDREN ? { ...state, children: [...state.children, emptyChild()] } : state;
export const removeChild = (state: PlanState, index: number): PlanState => {
  const children = state.children.filter((_, i) => i !== index);
  return { ...state, children: children.length ? children : [emptyChild()] };
};
