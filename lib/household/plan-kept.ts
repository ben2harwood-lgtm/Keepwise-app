"use server";

import { cookies } from "next/headers";
import { cookieOptions } from "../auth/policy";
import { getAdultSession } from "../auth/session";
import { remindersAvailable } from "./reminders-open";
import { PLAN_KEPT_COOKIE, PLAN_KEPT_SECONDS, newPlanKeptValue } from "./plan-kept-cookie";

/**
 * Remember that this browser now holds saved choices for the signed-in adult. Called only by plan reminders after the
 * adult turned them on (lib/household/storage-keep.ts setCookie), with the seconds left of the year they agreed to.
 * Nothing is set while reminders can't be offered, without the server key, or for nobody. Never throws.
 */
export async function markPlanKept(seconds?: number): Promise<boolean> {
  // The one switch, and Ben's yes to the words (lib/household/reminders-open.ts).
  if (!remindersAvailable()) return false;
  const life = Math.floor(Math.min(PLAN_KEPT_SECONDS, typeof seconds === "number" && Number.isFinite(seconds) ? seconds : PLAN_KEPT_SECONDS));
  if (life <= 0) return false;
  try {
    const session = await getAdultSession();
    if (session.status !== "authenticated") return false;
    const value = newPlanKeptValue(session.user.id);
    if (!value) return false;
    (await cookies()).set(PLAN_KEPT_COOKIE, value, cookieOptions(life));
    return true;
  } catch {
    return false;
  }
}

/**
 * Remove the cookie: reminders turned off, choices cleared on purpose, or nothing left for it to say. Works whatever
 * the switch or approval state. False when it couldn't be removed, so the page can say so (Astra A08 J06-7).
 */
export async function forgetPlanKept(): Promise<boolean> {
  try {
    const jar = await cookies();
    if (jar.has(PLAN_KEPT_COOKIE)) jar.set(PLAN_KEPT_COOKIE, "", cookieOptions(0));
    return true;
  } catch {
    return false;
  }
}
