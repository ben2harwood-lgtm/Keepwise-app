/**
 * The details version is tied to the wording every adult agrees to (Gemini P3, 22 Dec 2026): changing the list
 * line (CLM-7825), the prompt (CLM-7829) or the fields held back without a new DETAILS_VERSION fails here, so a
 * reworded list always asks every adult again.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { DETAILS_VERSION, NEW_CHILD_DETAILS } from "../../lib/sync/details";

const PINNED: Record<number, string> = {
  1: "504ac9925d49306c25fac895368e65cd6c50e4a5602d29455737ad2399b705e6",
};

it("pins each details version to its wording and fields", () => {
  const register = JSON.parse(readFileSync("content/claims/register.json", "utf8")) as { claims: { id: string; wording: string }[] };
  const wording = (id: string) => register.claims.find((row) => row.id === id)!.wording;
  const now = createHash("sha256").update([wording("CLM-7825"), wording("CLM-7829"), NEW_CHILD_DETAILS.join(",")].join("\n")).digest("hex");
  expect(now, "The details wording or list changed: raise DETAILS_VERSION in lib/sync/details.ts and pin the new hash here").toBe(PINNED[DETAILS_VERSION]);
});

it("shows the pinned list line on the sharing screen", () => {
  const register = JSON.parse(readFileSync("content/claims/register.json", "utf8")) as { claims: { id: string; wording: string }[] };
  const app = readFileSync("components/sync/SharingApp.tsx", "utf8");
  for (const id of ["CLM-7825", "CLM-7829"]) expect(app).toContain(register.claims.find((row) => row.id === id)!.wording);
});
