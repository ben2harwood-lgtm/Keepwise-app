/**
 * Calls and voice notes: guided questions only. No audio is recorded, uploaded or analysed, and a familiar
 * voice is never treated as proof. Every route ends in the callback on a number you already have.
 */
export type Answer = "yes" | "no" | "unsure";

export const CALL_QUESTIONS = [
  { id: "ask", text: "Did they ask you to send or move money, share a code or give card or bank details?" },
  { id: "pressure", text: "Did they ask you to keep it secret, rush you or sound upset?" },
  { id: "control", text: "Did they ask you to stay on the line, install an app or share your screen?" },
  { id: "identity", text: "Is it someone you know, or someone saying they are, on a new number, a withheld number or only by voice note?" },
  { id: "authority", text: "Did they claim to be from a bank, the police, a delivery firm or another official body?" },
] as const;

export type CallQuestionId = (typeof CALL_QUESTIONS)[number]["id"];

export type CallVerdict = "check-first" | "second-look" | "nothing-matched" | "unanswered";

export function callVerdict(answers: Partial<Record<CallQuestionId, Answer>>): CallVerdict {
  const flagged = (id: CallQuestionId) => answers[id] === "yes" || answers[id] === "unsure";
  // Show callback advice immediately for risky requests or pressure, even mid-call.
  if (flagged("ask") || flagged("control")) return "check-first";
  if (flagged("pressure")) return "second-look";
  if (CALL_QUESTIONS.some(({ id }) => !answers[id])) return "unanswered";
  return CALL_QUESTIONS.some(({ id }) => answers[id] !== "no") ? "second-look" : "nothing-matched";
}
