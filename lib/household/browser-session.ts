"use server";

import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { SESSION_COOKIE } from "../auth/policy";
import { keepSecondsLeft, keptSignIn, RENEW_COOKIE, signedOutSince } from "../auth/renewal";
import { getAdultSession } from "../auth/session";
import { hasLibraryAccess } from "../access";
import { claimSignedOff } from "../trust/claims";
import { appOfflineEnabled } from "../pwa/app-offline";
import { OFFLINE_KEPT_WINDOW_MS, OFFLINE_WINDOW_MS } from "./offline-window";
import { PLAN_KEPT_COOKIE, planKeptTag } from "./plan-kept-cookie";

/** No browser choices, email or account id cross this boundary. Never treat a failed check as sign-out. */
export async function browserSession() {
  const jar = await cookies();
  // middleware.ts renews before this runs. A renewal cookie with no working session means the provider was down.
  if (signedOutSince(jar)) return null;
  const waiting = jar.has(RENEW_COOKIE);
  if (!jar.has(SESSION_COOKIE) && !waiting) return null;
  const session = await getAdultSession();
  if (session.status === "unavailable" || (waiting && ["absent", "expired"].includes(session.status))) throw new Error("Account check unavailable");
  if (session.status !== "authenticated") return null;
  const tag = (purpose: string) => createHash("sha256").update(`keepwise:${purpose}:v1:${session.user.id}`).digest("base64");
  const expires = session.expiresAt * 1000;
  // A4: whether the library is open to this adult, and how long the app may reopen the plan offline, measured on
  // the server's clock so a phone clock set back before this check can't stretch it.
  // Never past the end of library access the server knows of (accessEndsAt), and none at all without access.
  const member = hasLibraryAccess(session.user);
  const accessEnds = session.user.accessEndsAt ? Date.parse(session.user.accessEndsAt) : Infinity;
  const now = Date.now();
  // Only a sign-in with the "Keep me signed in" tick, still inside its 30 days, gets the longer window. getAdultSession
  // has just verified this token.
  const keep = keptSignIn(jar) ? keepSecondsLeft(jar.get(SESSION_COOKIE)?.value ?? "", now) * 1000 : 0;
  const longest = keep > 0 ? Math.min(keep, OFFLINE_KEPT_WINDOW_MS) : Math.min(expires - now, OFFLINE_WINDOW_MS);
  // Nothing is kept for offline opening while its switch is off, or before Ben has approved what adults are told.
  const offline = member && appOfflineEnabled() ? Math.max(0, Math.min(longest, (Number.isNaN(accessEnds) ? 0 : accessEnds) - now)) : 0;
  // Whether this browser held a saved plan for this adult (lib/household/plan-kept-cookie.ts). Only a yes or no leaves.
  const kept = jar.get(PLAN_KEPT_COOKIE)?.value === planKeptTag(session.user.id);
  // This sign-in stops at "expires": there is no "Keep me signed in" to renew it, or its 30 days are over by then.
  // The page may only say so once the words are approved (components/household/BrowserBoundary.tsx, SessionEnding).
  // Whole seconds on both sides, so a sign-in stopping at its 30 days is never a fraction short of saying so.
  const keepUntil = keep > 0 ? Math.floor(now / 1000) + keep / 1000 : 0;
  const ends = claimSignedOff("CLM-400-053") && keepUntil <= session.expiresAt;
  return { owner: tag("browser"), backup: tag("household-download"), expires, member, offline, kept, ends };
}
