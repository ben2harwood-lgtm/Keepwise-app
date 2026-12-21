export const TELLS = [
  { name: "Trouble", note: "Someone says they're in trouble, or something bad will happen" },
  { name: "A deadline", note: "Quick, now, before it goes" },
  { name: "A secret", note: "Don't tell anyone, don't call" },
  { name: "An ask", note: "Money, a code, a password or a picture" },
] as const;

/**
 * Unaided recall first, reveal later (Astra advice review round 6, addendum 17). The prompt never names the four.
 * The reveal and an applied example sit in the step's example, shown on request and in the adult key.
 */
export const TELLS_CHECK = "Which warning signs can you remember? Point, say them or pass.";
export const TELLS_CLUE = "Need a clue? Think about what a message wants you to do, and how fast.";
export const TELLS_REVEAL = ["Trouble · a deadline · a secret · an ask.", "For example, “Send £5 before the bell” has an ask and a deadline. Who could you check with before doing anything?"];
