/**
 * Features for the Check anything scoring model: what the rules and the structured reader found (as named
 * features, so each weight can be read and explained), plus hashed words and word pairs for everything else.
 * Runs in the browser; nothing is stored or sent.
 */
import type { CheckOutcome } from "../logic/check";

export const HASH_BITS = 12;
const BUCKETS = 1 << HASH_BITS;

function hash(token: string): number {
  // FNV-1a, 32-bit.
  let h = 0x811c9dc5;
  for (let i = 0; i < token.length; i++) {
    h ^= token.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0) % BUCKETS;
}

/** Sparse features: name -> value. Named cue features start with "cue:", hashed text with "h:". */
export function featuresFor(text: string, outcome: Pick<CheckOutcome, "signals" | "links" | "requests">): Map<string, number> {
  const f = new Map<string, number>();
  const add = (name: string, value = 1) => f.set(name, (f.get(name) ?? 0) + value);
  for (const s of outcome.signals) add(`cue:${s.id}:${s.level}`);
  for (const l of outcome.links) add(`link:${l.level}`);
  if (outcome.requests.length) add("cue:request-engine", Math.min(outcome.requests.length, 3));
  const words = text.toLowerCase().replace(/[‘’ʼ]/g, "'").replace(/https?:\/\/\S+|www\.\S+/g, " URL ")
    .replace(/[£$€]\s?\d[\d,.]*/g, " MONEY ").replace(/\d+/g, " NUM ").match(/[a-z']+|URL|MONEY|NUM/g) ?? [];
  const seen = new Set<string>();
  for (let i = 0; i < words.length; i++) {
    for (const token of [words[i], i + 1 < words.length ? `${words[i]} ${words[i + 1]}` : ""]) {
      if (!token || seen.has(token)) continue;
      seen.add(token);
      add(`h:${hash(token)}`);
    }
  }
  add("bias");
  return f;
}
