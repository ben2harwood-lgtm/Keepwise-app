import type { CheckOutcome } from "../logic/check";

// The independent check shown even when the engine has no extra actions (M6).
export const MESSAGE_NEXT_STEP = "Contact the person or organisation using a number you already know, or their app or a website you type yourself.";
// Bank and landline lines: the approved 21 Dec 2026 wording from /first-hour, word for word (CLM-8309, CLM-8322).
export const CALL_NEXT_STEP = "Use a different phone if you can. Call your bank on the number on your card or statement, or dial 159 yourself. 159 will never call you. It connects you to participating UK banks only. If it doesn't work for your bank or from your phone network, use the number on your card or statement. For anyone else, call them back from a different phone if you can, on a number you already have, not one they gave you. If the landline they rang is your only phone, first ring someone whose voice you know to check the line is clear, or wait at least 10 to 15 minutes, because the line can stay connected to the scammer.";

/** The sextortion routes show for any picture threat the checker finds (the "image-threat" cue). */
export function showsSextortionRoutes(outcome: Pick<CheckOutcome, "signals">): boolean {
  return outcome.signals.some((signal) => signal.id === "image-threat");
}
