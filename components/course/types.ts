/** Step data shared by every course session (Team 8). Every case is fictional. */

/** "fine": a cautious choice that also completes the step (Astra round 2, item 12). It is never the model answer. */
export type Outcome = "next" | "retry" | "stay" | "fine";
export const CONSEQUENCE_HEADING = "What happens next in this story?";
/** Labels the real-life steps after a risky choice, so they read as separate from the practice (Astra round 2, G002). */
export const REAL_HEADING = "If this happened for real";

export interface Option {
  label: string;
  /** When the button names an action, keep the paper label and use this for both the button and Read aloud. */
  playerLabel?: string;
  outcome: Outcome;
  feedback: string;
  consequence?: [string, string] | [string, string, string];
  /** The urgent repair if this has already happened. Shown and read first, in core and full, on screen and paper (Astra round 7, finding 4). */
  repair?: string;
}

export interface Message {
  from: string;
  text: string;
}

interface StepHelp {
  hints?: string[];
  answerReason?: string;
}

// Paper labels every sender as made up, unless the label already says what it is,
// for example a real organisation's facts given in summary.
export const madeUpLabel = (from: string) => (/\((?:made up|real\b)[^)]*\)/.test(from) ? from : `${from} (made up)`);

export const SORT_ACTIONS = ["Go ahead", "Check first", "Don’t reply. Get help."] as const;
export type SortMessage = { text: string; action: typeof SORT_ACTIONS[number]; why: string;
 };

export type Step =
  | { kind: "phrase"; title: string; /** The whole made-up message, shown before its parts. */ whole: string; lead: string; options: Option[] }
  | { kind: "order"; title: string; lead: string; items: string[]; answer: string[]; hint: string; feedback: string }
  | { kind: "sort"; title: string; lead: string; messages: SortMessage[] }
  | { kind: "read"; title: string; /** Shown instead of the title on paper. */ paperTitle?: string; body: string[]; tells?: boolean; cards?: Message[] }
  | (StepHelp & { kind: "choice"; followUp?: string; title: string; lead?: string; message?: Message; cards?: Message[]; options: Option[] })
  | (StepHelp & { kind: "contacts"; followUp?: string; title: string; lead: string; contacts: Option[]; after?: string[]; standalone?: boolean;
    /** Scene card: which contact the family had before today. The labels stay neutral so they never give the answer. */
    known?: string })
  /** Say it out loud first, then reveal an example: the reveal never does the check for them. */
  | { kind: "say"; title: string; prompt: string; /** Offered on its own before any example (Astra round 7, finding 14). */ clue?: string; example: string[] }
  /** The family plan: each "If ..., then I ..." is said aloud first. The printed sheet has blank spaces only. */
  | { kind: "plan"; title: string; prompt: string; routines: { when: string; example: string }[] }
  | { kind: "end"; title: string; body: string[]; links?: { label: string; href: string }[] };

export interface Route {
  id: "together" | "alongside" | "hard-cases";
  name: string;
  ages: string;
  how: string;
  recapIndex?: number;
  decisionCue?: string;
  separateKey?: boolean;
  steps: Step[];
}

/** Shorthands for writing session data: the right move, a rewind, and "think again". */
export const RETRY = "Let’s try that choice again.";
export const ok = (label: string, feedback: string, consequence?: Option["consequence"]): Option =>
  ({ label, outcome: "next", feedback, consequence });
export const no = (label: string, feedback: string, consequence?: Option["consequence"], repair?: string): Option =>
  ({ label, outcome: "retry", feedback: `${RETRY} ${feedback}`, consequence, ...(repair ? { repair } : {}) });
export const hmm = (label: string, feedback: string, consequence?: Option["consequence"], repair?: string): Option =>
  ({ label, outcome: "stay", feedback, consequence, ...(repair ? { repair } : {}) });
/** A careful choice that also works: Continue is offered, but it is not the model answer. */
export const fine = (label: string, feedback: string, consequence?: Option["consequence"]): Option =>
  ({ label, outcome: "fine", feedback, consequence });

export const TOGETHER = { id: "together", name: "Together", ages: "Ages 8 to 11" } as const;
export const ALONGSIDE = { id: "alongside", name: "Alongside", ages: "Ages 12 to 14" } as const;
export const HARD_CASES = { id: "hard-cases", name: "Hard cases", ages: "Ages 15 to 18" } as const;
