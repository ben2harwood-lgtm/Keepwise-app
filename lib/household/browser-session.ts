"use server";

import { cookies } from "next/headers";
import { keepSecondsLeft, keptSignIn, signInHere } from "../auth/renewal";
import { getAdultSession } from "../auth/session";
import { hasLibraryAccess } from "../access";
import { claimSignedOff } from "../trust/claims";
import { appOfflineEnabled } from "../pwa/app-offline";
import { OFFLINE_KEPT_WINDOW_MS, OFFLINE_WINDOW_MS } from "./offline-window";
import { adultTag } from "./adult-tag";
import { PLAN_KEPT_COOKIE, planKeptFor } from "./plan-kept-cookie";
import { remindersAvailable } from "./reminders-open";
import { cookieOptions } from "../auth/policy";

/** No browser choices, email or account id cross this boundary. Never treat a failed check as sign-out. */
export async function browserSession() {
  const jar = await cookies();
  // middleware.ts renews before this runs. A renewal cookie with no working session means the provider was down.
  const here = signInHere(jar);
  if (!here) return null;
  const waiting = !!here.renew;
  const session = await getAdultSession();
  if (session.status === "unavailable" || (waiting && ["absent", "expired"].includes(session.status))) throw new Error("Account check unavailable");
  if (session.status !== "authenticated") return null;
  const expires = session.expiresAt * 1000;
  // A4: whether the library is open to this adult, and how long the app may reopen the plan offline, measured on
  // the server's clock so a phone clock set back before this check can't stretch it.
  // Never past the end of library access the server knows of (accessEndsAt), and none at all without access.
  const member = hasLibraryAccess(session.user);
  const accessEnds = session.user.accessEndsAt ? Date.parse(session.user.accessEndsAt) : Infinity;
  const now = Date.now();
  // Only a sign-in with the "Keep me signed in" tick, still inside its 30 days, gets the longer window. getAdultSession
  // has just verified this token.
  const keep = keptSignIn(here) ? keepSecondsLeft(here.session ?? "", now) * 1000 : 0;
  const longest = keep > 0 ? Math.min(keep, OFFLINE_KEPT_WINDOW_MS) : Math.min(expires - now, OFFLINE_WINDOW_MS);
  // Nothing is kept for offline opening while its switch is off, or before Ben has approved what adults are told.
  const offline = member && appOfflineEnabled() ? Math.max(0, Math.min(longest, (Number.isNaN(accessEnds) ? 0 : accessEnds) - now)) : 0;
  // Whether this browser held saved choices for this adult (lib/household/plan-kept-cookie.ts). Only a yes or no leaves.
  const plan = jar.get(PLAN_KEPT_COOKIE)?.value;
  const kept = remindersAvailable() && planKeptFor(plan, session.user.id);
  // Another adult's, an older digest, a damaged one, or any while reminders can't be offered: removed, so nothing
  // account-linked stays behind (Astra A08 J06-8). Only where this answer can carry a cookie.
  if (plan !== undefined && !kept) {
    try { jar.set(PLAN_KEPT_COOKIE, "", cookieOptions(0)); } catch { /* A page render: the next check removes it. */ }
  }
  // This sign-in stops at "expires": there is no "Keep me signed in" to renew it, or its 30 days are over by then.
  // The page may only say so once the words are approved (components/household/BrowserBoundary.tsx, SessionEnding).
  // Whole seconds on both sides, so a sign-in stopping at its 30 days is never a fraction short of saying so.
  const keepUntil = keep > 0 ? Math.floor(now / 1000) + keep / 1000 : 0;
  const ends = claimSignedOff("CLM-400-053") && keepUntil <= session.expiresAt;
  return { owner: adultTag(session.user.id), backup: adultTag(session.user.id, "household-download"), expires, member, offline, kept, ends, now };
}
