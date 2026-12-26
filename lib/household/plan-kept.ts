"use server";

import { cookies } from "next/headers";
import { cookieOptions } from "../auth/policy";
import { getAdultSession } from "../auth/session";
import { approved } from "./copy";
import { PLAN_REMINDERS } from "./reminders-switch";
import { PLAN_KEPT_COOKIE, PLAN_KEPT_SECONDS, planKeptTag } from "./plan-kept-cookie";

/**
 * Remember that this browser now holds a saved plan for the signed-in adult. Only once the privacy notice describes
 * the cookie (approval group "storage"): before that, nothing is set. Never throws: a missed mark only means no
 * restore prompt later.
 */
export async function markPlanKept(): Promise<boolean> {
  // Off for the opening whatever the wording state (lib/household/reminders-switch.ts).
  if (!PLAN_REMINDERS || !approved("storage")) return false;
  try {
    const session = await getAdultSession();
    if (session.status !== "authenticated") return false;
    (await cookies()).set(PLAN_KEPT_COOKIE, planKeptTag(session.user.id), cookieOptions(PLAN_KEPT_SECONDS));
    return true;
  } catch {
    return false;
  }
}

/** The adult cleared their saved choices on purpose: no prompt to restore them. Works whatever the approval state. */
export async function forgetPlanKept(): Promise<void> {
  try {
    const jar = await cookies();
    if (jar.has(PLAN_KEPT_COOKIE)) jar.set(PLAN_KEPT_COOKIE, "", cookieOptions(0));
  } catch { /* Nothing to forget, or no response to set it on. */ }
}
