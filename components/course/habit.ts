import type { Step } from "./types";

/** Teach-back: the learner explains it to someone, without notes. The example is revealed on request and does not prove an attempt. */
export const teachBack = (title: string, prompt: string, example: string[]): Step => ({ kind: "say", title, prompt, example });

/** An "If ..., then I ..." plan, said aloud. */
export const ifThen = (prompt: string, example: string): Step => ({ kind: "say", title: "Your if-then plan", prompt, example: [example] });
