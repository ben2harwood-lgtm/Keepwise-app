import { forget, fromBase64, importHouseholdKey, makeHouseholdKey, openRecord, sealRecord, toBase64, type Sealed } from "../sync/crypto";

export const guestActions = {
  callback: "Practise calling back on a number you already know.",
  contacts: "Save the number you’ll use to call back.",
  phrase: "Agree a family code word together.",
};
export type Choice = keyof typeof guestActions;
export type CircleState =
  | { status: "none" | "denied" | "unavailable" }
  | { status: "pending"; id: string; token?: string }
  | { status: "owner"; id: string }
  | { status: "guest"; id: string; sealed: Sealed };

function choices(value: unknown): Choice[] {
  if (!Array.isArray(value) || !value.length || new Set(value).size !== value.length ||
      !value.every(k => typeof k === "string" && Object.prototype.hasOwnProperty.call(guestActions, k))) throw Error("invalid_plan");
  return value;
}

// A fresh key for exactly one immutable assignment. Never import the shared household map or its marks.
const context = { household: "circle-guest-v1", epoch: 1, version: 1 };
export async function preparePlan(actions: Choice[]) {
  const raw = makeHouseholdKey();
  try {
    const sealed = await sealRecord(await importHouseholdKey(raw), choices(actions), context);
    return { sealed, key: toBase64(raw) };
  } finally { forget(raw); }
}

export async function readPlan(sealed: Sealed, key: string) {
  const raw = fromBase64(key, 32);
  if (!raw) throw Error("invalid_key");
  try {
    return choices(await openRecord(await importHouseholdKey(raw), sealed, context));
  } finally { forget(raw); }
}
