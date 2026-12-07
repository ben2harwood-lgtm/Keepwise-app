import { afterEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { eraseLapsedMembers, retentionCutoff } from "../lib/billing/retention";

const mocks = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../lib/db", () => ({ getDb: () => mocks.db }));
import { POST } from "../app/api/ops/retention/route";

const rowsOf = (n: number) => Array.from({ length: n }, (_, i) => ({ user_id: `u${i}`, auth_subject: `s${i}`, membership_ended: "2024-01-01T00:00:00Z" }));
const dbWith = (data: unknown, error: unknown = null) => {
  const rpc = vi.fn(async () => ({ data, error }));
  return { db: { rpc } as unknown as SupabaseClient, rpc };
};

describe("retention cutoff", () => {
  it("is the same moment 24 calendar months earlier, clamped to the month end", () => {
    expect(retentionCutoff(new Date("2029-03-15T10:20:30.000Z")).toISOString()).toBe("2027-03-15T10:20:30.000Z");
    expect(retentionCutoff(new Date("2030-02-28T00:00:00.000Z")).toISOString()).toBe("2028-02-28T00:00:00.000Z");
    expect(retentionCutoff(new Date("2030-03-31T00:00:00.000Z")).toISOString()).toBe("2028-03-31T00:00:00.000Z");
    expect(retentionCutoff(new Date("2029-02-28T12:00:00.000Z")).toISOString()).toBe("2027-02-28T12:00:00.000Z");
  });
});

describe("eraseLapsedMembers", () => {
  it("asks the database with the cutoff and a limit, and a dry run erases nothing", async () => {
    const { db, rpc } = dbWith(rowsOf(3)); const erase = vi.fn();
    const result = await eraseLapsedMembers(db, new Date("2029-03-15T00:00:00Z"), { dryRun: true, limit: 50, erase });
    expect(rpc).toHaveBeenCalledWith("kws_lapsed_members", { cutoff: "2027-03-15T00:00:00.000Z", max_rows: 50 });
    expect(result).toMatchObject({ found: 3, erased: 0, held: [], dryRun: true }); expect(erase).not.toHaveBeenCalled();
  });

  it("erases each listed account through the normal erasure path, and holds the ones that refuse", async () => {
    const { db } = dbWith(rowsOf(3));
    const erase = vi.fn(async (_db: SupabaseClient, user: string) => { if (user === "u1") throw new Error("payment_in_progress"); });
    const finish = vi.fn(async () => {});
    const result = await eraseLapsedMembers(db, new Date(), { dryRun: false, erase, finish, receipt: s => `r-${s}` });
    expect(erase).toHaveBeenCalledWith(db, "u0", "s0", "r-s0");
    expect(finish).toHaveBeenCalledWith(db, "r-s0"); expect(finish).toHaveBeenCalledWith(db, "r-s2");
    expect(finish).not.toHaveBeenCalledWith(db, "r-s1");
    expect(result).toMatchObject({ found: 3, erased: 2, held: [{ user: "u1", reason: "payment_in_progress" }] });
  });

  it("fails closed when the listing fails", async () => {
    const { db } = dbWith(null, { message: "boom" });
    await expect(eraseLapsedMembers(db, new Date(), { dryRun: true })).rejects.toThrow("retention_unavailable");
  });
});

describe("POST /api/ops/retention", () => {
  const SECRET = "x".repeat(40);
  const call = (auth: string | null, body: unknown = { mode: "dry-run" }) => POST(new Request("https://app.example/api/ops/retention", {
    method: "POST", headers: auth ? { authorization: auth } : {}, body: JSON.stringify(body) }));
  afterEach(() => { vi.unstubAllEnvs(); });

  it("is off without a long enough secret, and refuses a wrong one", async () => {
    mocks.db = dbWith(rowsOf(1)).db;
    vi.stubEnv("RETENTION_JOB_SECRET", "");
    expect((await call(`Bearer ${SECRET}`)).status).toBe(404);
    vi.stubEnv("RETENTION_JOB_SECRET", "short");
    expect((await call("Bearer short")).status).toBe(404);
    vi.stubEnv("RETENTION_JOB_SECRET", SECRET);
    expect((await call(null)).status).toBe(404);
    expect((await call(`Bearer ${SECRET}y`)).status).toBe(404);
    expect((await call(`Basic ${SECRET}`)).status).toBe(404);
  });

  it("needs an explicit mode, and a dry run reports counts without erasing", async () => {
    vi.stubEnv("RETENTION_JOB_SECRET", SECRET);
    const { db, rpc } = dbWith(rowsOf(2)); mocks.db = db;
    expect((await call(`Bearer ${SECRET}`, {})).status).toBe(400);
    const response = await call(`Bearer ${SECRET}`);
    expect(response.status).toBe(200); expect(response.headers.get("cache-control")).toContain("no-store");
    expect(await response.json()).toMatchObject({ found: 2, erased: 0, dryRun: true });
    expect(rpc).toHaveBeenCalledTimes(1);
  });
});
