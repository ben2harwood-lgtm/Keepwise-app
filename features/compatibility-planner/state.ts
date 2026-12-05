import { integer, list, nullable, oneOf, readRecord, validDay } from "../../contracts/primitives";
import { chromeVersions, goals, models, networks, profiles, routerChoices, subscriptions } from "./models";

const keys = <T extends string>(record: Record<T, string>) => Object.keys(record) as T[];
const modelIds = Object.keys(models) as (keyof typeof models)[];
export const slots = ["first", "second", "third"] as const;
export type Slot = (typeof slots)[number];

export type Device = {
  slot: Slot;
  model: keyof typeof models;
  version: keyof typeof chromeVersions;
  profile: keyof typeof profiles;
  network: keyof typeof networks;
  router: keyof typeof routerChoices;
};

export type Costs = {
  day: string;
  subscriptionMonthly: number | null;
  routerUpfront: number | null;
  limitAnnual: number | null;
};

export type Planner = {
  version: 1;
  devices: Device[];
  goal: keyof typeof goals;
  subscription: keyof typeof subscriptions;
  costs: Costs | null;
};

export const emptyPlanner: Planner = {
  version: 1, devices: [], goal: "both", subscription: "none", costs: null,
};
export const newDevice = (slot: Slot): Device => ({
  slot, model: "other", version: "unknown", profile: "unknown", network: "unknown", router: "unknown",
});
export const maxPence = 9_999_999;

const pence = nullable(integer(0, maxPence));
const readCosts = (value: unknown) => readRecord<Costs>(value, {
  day: validDay, subscriptionMonthly: pence, routerUpfront: pence, limitAnnual: pence,
});

const readDevice = (value: unknown) => readRecord<Device>(value, {
  slot: oneOf(slots),
  model: oneOf(modelIds),
  version: oneOf(keys(chromeVersions)),
  profile: oneOf(keys(profiles)),
  network: oneOf(keys(networks)),
  router: oneOf(keys(routerChoices)),
});

export function readSlice(value: unknown): Planner | null {
  const planner = readRecord<Planner>(value, {
    version: oneOf([1]),
    devices: list((entry) => readDevice(entry) !== null, slots.length),
    goal: oneOf(keys(goals)),
    subscription: oneOf(keys(subscriptions)),
    costs: nullable((entry) => readCosts(entry) !== null),
  });
  return planner && new Set(planner.devices.map(({ slot }) => slot)).size === planner.devices.length ? planner : null;
}
