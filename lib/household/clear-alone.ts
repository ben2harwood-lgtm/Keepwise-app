/**
 * Clearing the household plan in a browser that doesn't share it. What the page showed is taken when the adult
 * confirms, before anything is awaited: while the sharing record is marked, another tab can save programme progress and
 * the page can show it, and a clear checked against that newer copy would delete progress the adult never saw
 * (Astra roll-100 Q03 J01-2). The save then refuses, as it does for any change made against an older copy.
 */
import type { MemberState } from "../member/state";
import { afterSave, type Saving } from "../member/saving";

export async function clearAlone({ snapshot, markClearedHere, currentAccount, save }: {
  snapshot: () => MemberState | null;
  markClearedHere: () => Promise<string>;
  currentAccount: () => unknown;
  save: (seen: MemberState | null) => Saving;
}): Promise<"unknown" | "other-account" | "saved" | "not-saved"> {
  const seen = snapshot();
  const adult = currentAccount();
  // Recorded in any old sharing record first (also with sharing switched off), so a refill is never merged later.
  if (await markClearedHere().catch(() => "unknown") === "unknown") return "unknown";
  // Another adult may have signed in while this waited. save() checks, once it is its turn, that the map is still this one
  // (Astra roll-44 Q06 J01-3).
  if (currentAccount() !== adult) return "other-account";
  return await afterSave(save(seen), (saved) => saved ? "saved" as const : "not-saved" as const);
}
