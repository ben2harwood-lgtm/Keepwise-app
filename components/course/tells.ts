export const TELLS = [
  { name: "Trouble", note: "Someone says they're in trouble, or something bad will happen" },
  { name: "A deadline", note: "Quick, now, before it goes" },
  { name: "A secret", note: "Don't tell anyone, don't call" },
  { name: "An ask", note: "Money, a code, a password or a picture" },
] as const;

/** Spaced practice with a new case (Astra round 2, item 21). */
export const TELLS_CHECK = "Without looking, name what to look out for. Then check: trouble, a deadline, a secret, an ask. Try a new made-up message. Which, if any, do you see?";
