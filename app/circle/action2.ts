"use server";

import { headers } from "next/headers";
import { getAdultSession } from "../../lib/auth/session";
import { appOrigin } from "../../lib/auth/policy";
import { circle2Enabled, circlePayer, circleTester } from "../../lib/circle/entitlement";
import { readCircle2Request, type Circle2State } from "../../lib/circle/phase2";
import { getDb } from "../../lib/db";
import { newInviteToken, tokenHash } from "../../lib/sync/server";

const closed = { status: "unavailable" } as const;
const notEligible = { status: "denied", reason: "not-eligible" } as const;

// KW-CIRCLE2. Same gates as phase 1: flag, same-origin request, signed-in named tester. Only a token's
// digest reaches the database; the token itself goes back once, to the payer who made it.
export async function circle2Action(input: unknown): Promise<Circle2State> {
  if (!circle2Enabled()) return closed;
  const request = readCircle2Request(input);
  if (!request) return closed;
  const origin = appOrigin();
  if (!origin || (await headers()).get("origin") !== origin) return closed;
  const session = await getAdultSession();
  if (session.status !== "authenticated" || !circleTester(session.user.email)) return closed;
  const user = session.user;
  // Starting a Circle needs the adult's own current paid membership, never one shared or a gift alone (an adult who also
  // pays keeps it while their own paid window is open). The database then
  // requires an open subscription window (kw_circle2_can_start), refusing a one-off purchase with the same reason.
  if (request.action === "create" && !circlePayer(user)) return notEligible;

  let token: string | undefined;
  let args: Record<string, unknown> = request.args;
  if ("mint" in request) {
    token = newInviteToken();
    args = { ...request.args, hash: tokenHash(token) };
  } else if (request.action === "accept") {
    args = { hash: tokenHash(request.args.token) };
  }
  const db = getDb();
  if (!db) return closed;
  const { data, error } = await db.rpc("kw_circle2", { p_actor: user.id, p_action: request.action, p_args: args });
  if (error || !data || typeof data !== "object") return closed;
  return token && data.status === "member" && typeof data.invited === "number" ? { ...data, token } : data;
}
