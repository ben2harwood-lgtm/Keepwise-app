/**
 * Calls and voice notes: guided questions only. No audio is recorded, uploaded or analysed, and a familiar
 * voice is never treated as proof. Every route ends in the callback on a number you already have.
 */
export type Answer = "yes" | "no" | "unsure";

export const CALL_QUESTIONS = [
  { id: "ask", text: "Are they asking for money, a code, card or bank details, or for you to move money?" },
  { id: "identity", text: "Is it someone you know, or someone saying they are, on a new number, a withheld number or only by voice note?" },
  { id: "authority", text: "Do they say they're from your bank, the police, a delivery firm or another official body?" },
  { id: "pressure", text: "Are they rushing you, upset, or asking you to keep it quiet?" },
  { id: "control", text: "Have they asked you to stay on the line, install an app or share your screen?" },
] as const;

export type CallQuestionId = (typeof CALL_QUESTIONS)[number]["id"];

export type CallVerdict = "check-first" | "second-look" | "nothing-matched" | "unanswered";

export function callVerdict(answers: Partial<Record<CallQuestionId, Answer>>): CallVerdict {
  const given = CALL_QUESTIONS.filter(({ id }) => answers[id]);
  if (given.length === 0) return "unanswered";
  const yes = (id: CallQuestionId) => answers[id] === "yes";
  // An ask for money or codes, or a request to take control, is enough on its own. "Not sure" counts as yes there.
  if (yes("ask") || answers.ask === "unsure" || yes("control") || answers.control === "unsure") return "check-first";
  if (given.length < CALL_QUESTIONS.length) return "unanswered";
  return CALL_QUESTIONS.some(({ id }) => answers[id] !== "no") ? "second-look" : "nothing-matched";
}
