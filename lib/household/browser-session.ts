"use server";

import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { SESSION_COOKIE } from "../auth/policy";
import { RENEW_COOKIE, signedOutSince } from "../auth/renewal";
import { getAdultSession } from "../auth/session";
import { hasLibraryAccess } from "../access";
import { OFFLINE_WINDOW_MS } from "./offline-window";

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
  const ends = session.user.accessEndsAt ? Date.parse(session.user.accessEndsAt) : Infinity;
  const left = Math.min(expires, Number.isNaN(ends) ? 0 : ends) - Date.now();
  const offline = member ? Math.max(0, Math.min(left, OFFLINE_WINDOW_MS)) : 0;
  return { owner: tag("browser"), backup: tag("household-download"), expires, member, offline };
}
