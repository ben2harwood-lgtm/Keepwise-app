"use server";

import { headers } from "next/headers";
import { getAdultSession } from "../../lib/auth/session";
import { appOrigin } from "../../lib/auth/policy";
import { circleEnabled, circlePayer, circleTester } from "../../lib/circle/entitlement";
import type { CircleState } from "../../lib/circle/plan";
import { getDb } from "../../lib/db";
import { isSealed } from "../../lib/sync/crypto";
import { newInviteToken, tokenHash } from "../../lib/sync/server";

const closed = { status: "unavailable" } as const;
const fields = (value: object) => Object.keys(value).sort().join(",");

export async function circleAction(input: unknown): Promise<CircleState> {
  if (!circleEnabled() || !input || typeof input !== "object" || Array.isArray(input)) return closed;
  const origin = appOrigin();
  if (!origin || (await headers()).get("origin") !== origin) return closed;
  const session = await getAdultSession();
  if (session.status !== "authenticated" || !circleTester(session.user.email)) return closed;
  const user = session.user;
  const { action, consent, sealed, token, id } = input as Record<string, unknown>;
  const args: Record<string, unknown> = { p_actor: user.id, p_action: action };
  let invitation: string | undefined;
  switch (action) {
    case "state":
      if (fields(input) !== "action") return closed;
      break;
    case "invite":
      if (!circlePayer(user) ||
          fields(input) !== "action,consent,sealed" || consent !== true || !isSealed(sealed) ||
          fields(sealed) !== "ct,iv") return closed;
      invitation = newInviteToken();
      args.p_hash = tokenHash(invitation);
      args.p_sealed = sealed;
      break;
    case "accept":
      if (fields(input) !== "action,consent,token" || consent !== true ||
          typeof token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(token)) return closed;
      args.p_hash = tokenHash(token);
      break;
    case "remove":
      if (fields(input) !== "action,id" || typeof id !== "string" ||
          !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id)) return closed;
      args.p_id = id;
      break;
    default: return closed;
  }
  const db = getDb();
  if (!db) return closed;
  const { data, error } = await db.rpc("kw_circle", args);
  if (error || !data) return closed;
  return invitation && data.status === "pending" ? { ...data, token: invitation } : data;
}
