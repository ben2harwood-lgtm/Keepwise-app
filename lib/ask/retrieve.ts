import type { AskPassage } from "./library";

/**
 * Local, deterministic lexical retrieval (BM25). No model, no network. The index is built from the library passages
 * once per process; the same passages and question always give the same ranking (ties break on passage order).
 */
const STOP = new Set(("a about after again all also am an and any are as at be because been before being but by can " +
  "could did do does doing don for from get got had has have having he her here hers him his how i if in into is it " +
  "its it's just let me might more most my no not now of off on once one only or other our out over own please " +
  "really same she should so some such than that the their them then there these they this those through to too " +
  "under until up us very was we were what when where which while who whom why will with would you your yours " +
  "im ive id dont doesnt cant wont isnt want need tell know thing things way ways much many someone something " +
  "anything keepwise guide guides kid kids child children son daughter teen teenager whats hows wheres whos " +
  "thats theres").split(" "));

/** A light, fixed stemmer: enough to match "settings" with "setting" and "scammed" with "scam". */
export function stem(word: string): string {
  if (word.length > 5 && word.endsWith("ies")) return word.slice(0, -3) + "y";
  if (word.length > 5 && word.endsWith("ing")) return word.slice(0, -3);
  if (word.length > 4 && word.endsWith("ed")) return word.slice(0, -2).replace(/(.)\1$/, "$1");
  if (word.length > 3 && word.endsWith("s") && !word.endsWith("ss") && !word.endsWith("us")) return word.slice(0, -1);
  return word;
}

/**
 * A few fixed word forms the stemmer cannot join, and search words for a page whose address and tab title are kept
 * neutral so they can't give away a watched child (/guides/ai-photo-apps, Astra roll-11 Q04 J01-1). This runs only
 * on the server, inside the Ask answer route: it is never sent to the browser or written into a page.
 */
const SAME: Record<string, string> = {
  paid: "pay", scammer: "scam", scammers: "scam", texted: "text", bought: "buy",
  undress: "nudify", undressing: "nudify", nudifier: "nudify",
};

export function terms(text: string): string[] {
  return text.toLowerCase().normalize("NFKC").replace(/[’']/g, "").replace(/[^a-z0-9]+/g, " ").split(" ")
    .filter(w => w.length > 1 && !STOP.has(w)).map(w => SAME[w] ?? stem(w)).filter(w => !STOP.has(w));
}

/** `quotable`: a question word is in the passage's own text, so an answer can quote a sentence from it. */
export interface Hit { passage: AskPassage; score: number; matched: string[]; quotable: boolean }
export interface Index { search(question: string, limit?: number): Hit[] }

export function buildIndex(passages: readonly AskPassage[]): Index {
  const docs = passages.map(p => {
    // Title and heading count once alongside the body, so a question naming the app or device finds its page.
    // So do a page's extra search terms (lib/ask/library.ts ASK_SEARCH_TERMS). None of these can be quoted.
    const body = new Set(terms(p.text));
    const tokens = [...terms(p.title), ...terms(p.heading), ...terms((p.searchTerms ?? []).join(" ")), ...terms(p.text)];
    const tf = new Map<string, number>();
    for (const t of tokens) tf.set(t, (tf.get(t) ?? 0) + 1);
    return { passage: p, tf, length: tokens.length, body };
  });
  const df = new Map<string, number>();
  for (const d of docs) for (const t of d.tf.keys()) df.set(t, (df.get(t) ?? 0) + 1);
  const avg = docs.reduce((sum, d) => sum + d.length, 0) / Math.max(1, docs.length);
  const n = docs.length;
  const k1 = 1.2, b = 0.75;

  return {
    search(question, limit = 5) {
      const q = [...new Set(terms(question))];
      const hits: Hit[] = [];
      docs.forEach(d => {
        let score = 0;
        const matched: string[] = [];
        for (const t of q) {
          const f = d.tf.get(t);
          if (!f) continue;
          matched.push(t);
          const idf = Math.log(1 + (n - df.get(t)! + 0.5) / (df.get(t)! + 0.5));
          score += idf * (f * (k1 + 1)) / (f + k1 * (1 - b + b * d.length / avg));
        }
        if (score > 0) hits.push({ passage: d.passage, score, matched, quotable: matched.some(t => d.body.has(t)) });
      });
      // Stable: equal scores keep library order.
      return hits.map((h, i) => ({ h, i })).sort((x, y) => y.h.score - x.h.score || x.i - y.i).slice(0, limit).map(x => x.h);
    },
  };
}
