"use server";

import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { SESSION_COOKIE } from "../auth/policy";
import { getAdultSession } from "../auth/session";

/** No browser choices, email or account id cross this boundary. Never treat a failed check as sign-out. */
export async function browserSession() {
  if (!(await cookies()).has(SESSION_COOKIE)) return null;
  const session = await getAdultSession();
  if (session.status === "unavailable") throw new Error("Account check unavailable");
  if (session.status !== "authenticated") return null;
  const tag = (purpose: string) => createHash("sha256").update(`keepwise:${purpose}:v1:${session.user.id}`).digest("base64");
  return { owner: tag("browser"), backup: tag("household-download"), expires: session.expiresAt * 1000 };
}
