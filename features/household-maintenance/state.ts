import { boolean, oneOf, readRecord, uniqueTextList } from "../../contracts/primitives";

export const GOALS = ["notifications", "permissions", "recheck"] as const;
export type Goal = (typeof GOALS)[number];
export type Preferences = { version: 1; goals: Goal[]; quiet: boolean };

export function emptyPreferences(): Preferences {
  return { version: 1, goals: [], quiet: true };
}

export function readSlice(value: unknown): Preferences | null {
  return readRecord<Preferences>(value, {
    version: oneOf([1]), goals: uniqueTextList(oneOf(GOALS), GOALS.length), quiet: boolean,
  });
}
