/**
 * G3-SYNC server side (docs/sync/G3-SYNC-DESIGN.md §8). Server only.
 *
 * Validates the request shape, then calls one kwsync_* database function with the signed-in adult's
 * users.id. It never parses, logs or keeps the record: ciphertext in, ciphertext out.
 */
import { createHash, randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isPublicKey, isSealed, readKeyLink, readRecoveryWrap, readWrapped } from "./crypto";

export const MAX_SYNC_BODY_CHARS = 40_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const TOKEN = /^[A-Za-z0-9_-]{43}$/;

const isUuid = (value: unknown): value is string => typeof value === "string" && UUID.test(value);
const isCount = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 1;
/** Epochs are Postgres integers. */
const isEpoch = (value: unknown): value is number => isCount(value) && value <= 2_147_483_647;
const CHECK = /^[a-f0-9]{64}$/;
const PROOF = /^[A-Za-z0-9+/]{43}=$/;
const exactKeys = (value: Record<string, unknown>, keys: string[]) => Object.keys(value).sort().join() === [...keys].sort().join();

export type SyncRequest =
  | { action: "create"; household: string; device: string; publicKey: string; wrapped: unknown; iv: string; ct: string; recovery: unknown; recoveryCheck: string | null }
  | { action: "state" | "cancel-invites"; device: string }
  | { action: "invite"; device: string; tokenHash: string }
  | { action: "recovery" }
  | { action: "recover"; household: string; device: string; publicKey: string; epoch: number; wrapped: unknown; base: number; iv: string; ct: string; proof: string }
  | { action: "put"; device: string; epoch: number; base: number; iv: string; ct: string }
  | { action: "join"; token: string; publicKey: string }
  | { action: "approve"; device: string; target: string; epoch: number; wrapped: unknown; base: number; iv: string; ct: string }
  | { action: "decline"; device: string; target: string }
  | { action: "rotate"; device: string; remove: string[]; epoch: number; base: number; iv: string; ct: string; wraps: Record<string, unknown>; recovery: unknown; link: unknown; removeAdults: string[] }
  | { action: "leave"; device: string; everywhere: boolean }
  | { action: "set-recovery"; device: string; epoch: number; recoveryRev: number; recovery: unknown; recoveryCheck: string };

/** Strict reader: exact keys, exact shapes. Anything else is refused before the database is touched. */
export function readSyncRequest(value: unknown): SyncRequest | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const body = value as Record<string, unknown>;
  const sealed = () => isSealed({ iv: body.iv, ct: body.ct });
  switch (body.action) {
    case "create":
      return exactKeys(body, ["action", "household", "device", "publicKey", "wrapped", "iv", "ct", "recovery", "recoveryCheck"])
        && isUuid(body.household) && isUuid(body.device) && isPublicKey(body.publicKey) && readWrapped(body.wrapped) && sealed()
        && (body.recovery === null ? body.recoveryCheck === null
          : !!readRecoveryWrap(body.recovery) && typeof body.recoveryCheck === "string" && CHECK.test(body.recoveryCheck)) ? body as SyncRequest : null;
    case "recovery":
      return exactKeys(body, ["action"]) ? body as SyncRequest : null;
    case "recover":
      return exactKeys(body, ["action", "household", "device", "publicKey", "epoch", "wrapped", "base", "iv", "ct", "proof"]) && isUuid(body.household)
        && typeof body.proof === "string" && PROOF.test(body.proof)
        && isUuid(body.device) && isPublicKey(body.publicKey) && isEpoch(body.epoch) && readWrapped(body.wrapped) && isCount(body.base) && sealed()
        ? body as SyncRequest : null;
    case "invite":
      // The browser makes the invite code and sends only its SHA-256: the code itself reaches us only when it is used.
      return exactKeys(body, ["action", "device", "tokenHash"]) && isUuid(body.device) && typeof body.tokenHash === "string"
        && CHECK.test(body.tokenHash) ? body as SyncRequest : null;
    case "state": case "cancel-invites":
      return exactKeys(body, ["action", "device"]) && isUuid(body.device) ? body as SyncRequest : null;
    case "put":
      return exactKeys(body, ["action", "device", "epoch", "base", "iv", "ct"]) && isUuid(body.device) && isEpoch(body.epoch)
        && isCount(body.base) && sealed() ? body as SyncRequest : null;
    case "join":
      return exactKeys(body, ["action", "token", "publicKey"]) && typeof body.token === "string" && TOKEN.test(body.token)
        && isPublicKey(body.publicKey) ? body as SyncRequest : null;
    case "approve":
      return exactKeys(body, ["action", "device", "target", "epoch", "wrapped", "base", "iv", "ct"]) && isUuid(body.device) && isUuid(body.target)
        && isEpoch(body.epoch) && readWrapped(body.wrapped) && isCount(body.base) && sealed() ? body as SyncRequest : null;
    case "decline":
      return exactKeys(body, ["action", "device", "target"]) && isUuid(body.device) && isUuid(body.target) ? body as SyncRequest : null;
    case "rotate": {
      if (!exactKeys(body, ["action", "device", "remove", "removeAdults", "epoch", "base", "iv", "ct", "wraps", "recovery", "link"])) return null;
      const adults = body.removeAdults;
      if (!Array.isArray(adults) || adults.length > 6 || !adults.every((a) => typeof a === "string" && /^[0-9a-f]{32}$/.test(a))) return null;
      if (!readKeyLink(body.link)) return null;
      const { remove, wraps } = body;
      if (!isUuid(body.device) || !isEpoch(body.epoch) || !isCount(body.base) || !sealed()) return null;
      if (!Array.isArray(remove) || remove.length > 12 || !remove.every(isUuid) || new Set(remove).size !== remove.length) return null;
      if (typeof wraps !== "object" || wraps === null || Array.isArray(wraps)) return null;
      const entries = Object.entries(wraps);
      if (!entries.length || entries.length > 12 || !entries.every(([id, wrap]) => isUuid(id) && readWrapped(wrap))) return null;
      // A printed recovery code opens one key only, so a key change ends it.
      return body.recovery === null ? body as SyncRequest : null;
    }
    case "set-recovery":
      // recoveryRev: the recovery code's revision this browser last read, so a code is never replaced unseen (Astra roll-93 Q01 J01-2).
      return exactKeys(body, ["action", "device", "epoch", "recoveryRev", "recovery", "recoveryCheck"]) && isUuid(body.device) && isEpoch(body.epoch)
        && Number.isSafeInteger(body.recoveryRev) && (body.recoveryRev as number) >= 0 && (body.recoveryRev as number) <= 2_147_483_647
        && !!readRecoveryWrap(body.recovery) && typeof body.recoveryCheck === "string" && CHECK.test(body.recoveryCheck) ? body as SyncRequest : null;
    case "leave":
      return exactKeys(body, ["action", "device", "everywhere"]) && isUuid(body.device) && typeof body.everywhere === "boolean" ? body as SyncRequest : null;
    default:
      return null;
  }
}

export const tokenHash = (token: string) => createHash("sha256").update(token).digest("hex");
export const newInviteToken = () => randomBytes(32).toString("base64url");

/** Database errors the browser may see, mapped to a status. Everything else is a plain 503. */
const KNOWN: Record<string, number> = {
  sync_not_member: 403, sync_already_member: 409, sync_invite_invalid: 410, sync_household_full: 409,
  sync_too_many_invites: 429, sync_stale_epoch: 409, sync_no_request: 404, sync_no_recovery: 404, sync_invalid: 400, sync_no_user: 403,
  sync_wrong_code: 403, sync_slow_down: 429,
};
export class SyncError extends Error {
  constructor(readonly code: string, readonly status: number) { super(code); }
}

export interface SyncResult { status: number; body: Record<string, unknown> }

async function rpc(db: SupabaseClient, fn: string, args: Record<string, unknown>): Promise<unknown> {
  const { data, error } = await db.rpc(fn, args);
  if (error) {
    const code = Object.keys(KNOWN).find((known) => error.message?.includes(known));
    throw code ? new SyncError(code, KNOWN[code]) : new SyncError("sync_unavailable", 503);
  }
  return data;
}

/** One request for one signed-in adult. `canStart` is true when they may start a household (a current membership). */
export async function handleSync(db: SupabaseClient, user: string, request: SyncRequest, canStart: boolean): Promise<SyncResult> {
  const ok = (body: unknown): SyncResult => ({ status: 200, body: (body ?? {}) as Record<string, unknown> });
  switch (request.action) {
    case "create":
      if (!canStart) return { status: 402, body: { error: "membership_required" } };
      return ok(await rpc(db, "kwsync_create", { p_user: user, p_household: request.household, p_device: request.device, p_public_key: request.publicKey, p_wrapped: request.wrapped,
        p_iv: request.iv, p_ciphertext: request.ct, p_recovery: request.recovery, p_recovery_check: request.recoveryCheck }));
    case "state":
      return ok(await rpc(db, "kwsync_state", { p_user: user, p_device: request.device }));
    case "recovery":
      return ok(await rpc(db, "kwsync_recovery", { p_user: user }));
    case "recover":
      return ok(await rpc(db, "kwsync_recover", { p_user: user, p_household: request.household, p_device: request.device,
        p_public_key: request.publicKey, p_epoch: request.epoch, p_wrapped: request.wrapped,
        p_base_version: request.base, p_iv: request.iv, p_ciphertext: request.ct, p_proof: request.proof }));
    case "put":
      return ok(await rpc(db, "kwsync_put", { p_user: user, p_device: request.device, p_epoch: request.epoch,
        p_base_version: request.base, p_iv: request.iv, p_ciphertext: request.ct }));
    case "invite":
      return ok(await rpc(db, "kwsync_invite", { p_user: user, p_device: request.device, p_token_hash: request.tokenHash }));
    case "cancel-invites":
      await rpc(db, "kwsync_cancel_invites", { p_user: user, p_device: request.device });
      return ok({});
    case "join":
      return ok(await rpc(db, "kwsync_join", { p_user: user, p_token_hash: tokenHash(request.token), p_public_key: request.publicKey }));
    case "approve":
      return ok(await rpc(db, "kwsync_approve", { p_user: user, p_device: request.device, p_target: request.target, p_epoch: request.epoch,
        p_wrapped: request.wrapped, p_base_version: request.base, p_iv: request.iv, p_ciphertext: request.ct }));
    case "decline":
      await rpc(db, "kwsync_decline", { p_user: user, p_device: request.device, p_target: request.target });
      return ok({});
    case "rotate":
      return ok(await rpc(db, "kwsync_rotate", { p_user: user, p_device: request.device, p_remove: request.remove, p_epoch: request.epoch,
        p_base_version: request.base, p_iv: request.iv, p_ciphertext: request.ct, p_wraps: request.wraps, p_recovery: request.recovery, p_link: request.link, p_remove_adults: request.removeAdults }));
    case "set-recovery":
      return ok(await rpc(db, "kwsync_set_recovery", { p_user: user, p_device: request.device, p_epoch: request.epoch,
        p_recovery_rev: request.recoveryRev, p_recovery: request.recovery, p_recovery_check: request.recoveryCheck }));
    case "leave":
      // Everywhere: the account-wide leave (kws_household_leave.sql), which never depends on this browser's id still
      // being listed and raises unless none of this adult's browsers remain, so success is never claimed early.
      if (request.everywhere) await rpc(db, "kws_leave_households", { adult: user });
      else await rpc(db, "kwsync_leave", { p_user: user, p_device: request.device, p_everywhere: false });
      return ok({});
  }
}

