/**
 * Emergency and safeguarding lines for the member tools (full launch, tools group 3: ai-companion-boundaries,
 * offline-household-pack, recovery-map). Every line is copied word for word from the emergency thread's
 * astra-batches/rolling/shared-words.md (28 December 2026), or imported from where it is already kept. Don't retype them
 * anywhere else, and don't change one here without changing shared-words.md first.
 *
 * The tools that show them stay draft and dark (features/_shell/catalogue.ts) until Astra is clean and Ben has signed
 * each line. tests/ult/tools-g3/g3-tools.test.tsx checks them against the shared wording.
 */
import { EMERGENCY_LINES, FIRST_HOUR_LINES } from "./help-page-lines";

export const TOOL_SAFETY_LINES = {
  /** Item 0, with "the suspect is still at the scene" (changed 28 December, 11:40), for any line written from now on. */
  POLICE: "Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now, the suspect is still at the scene, or a serious crime is about to happen or has just happened. If it isn't an emergency, call the police on 101 now.",
  /** Item 4, beside the first 101 on a page. */
  NI_101: EMERGENCY_LINES.NI_101,
  /** Item 4, on paper. */
  NI_101_PAPER: "In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 wherever this sheet says 101.",
  /** Item 1, before anything that changes a device or an account. */
  WATCHED: FIRST_HOUR_LINES.WATCHED,
  /** Item 1's helplines, ending with Childline for anyone under 19. */
  ABUSE_LINES: FIRST_HOUR_LINES.ABUSE_LINES,
  /** Item 13, grooming's first line. */
  GROOMING_NOW: EMERGENCY_LINES.GROOMING_NOW,
  /** Item 11, a sexual image of anyone who may have been under 18. */
  IMAGE_WARNING: FIRST_HOUR_LINES.IMAGE_WARNING,
  /** Item 20, self-harm or suicide, for a page that isn't the emergency page. New: Astra, then Ben. */
  SELF_HARM: "Call 999 now for a serious injury or possible overdose, even if the person seems well. Call 999 if you can't keep yourself or someone else safe. For urgent mental health help in England, Scotland or Wales, call 111 and choose the mental health option. In Northern Ireland, call Lifeline on 0808 808 8000. To talk to someone, any time: call Samaritans on 116 123, or text SHOUT to 85258. Under 19? Call Childline free on 0800 1111.",
} as const;

/**
 * KeepWise's own lead before item 13 wherever the grooming line isn't under a grooming heading, so "the abuse" and "them"
 * refer to something (fresh reader of 5b8ceb7ef). Registered as CLM-422-722.
 */
export const GROOMING_LEAD = "Worried that someone is grooming a child through an app or a chat?";

/** Item 1's Childline sentence on its own, for a list that already names the adult helplines. */
export const CHILDLINE_UNDER_19 = "If you're under 19: Childline, 0800 1111.";
