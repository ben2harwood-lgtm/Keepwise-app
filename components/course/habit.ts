import type { Step } from "./types";

/** Teach-back: the learner explains it to someone, without notes. The example is revealed only after they speak. */
export const teachBack = (title: string, prompt: string, example: string[]): Step => ({ kind: "say", title, prompt, example });

/** An "If ..., then I ..." plan, said aloud. */
export const ifThen = (prompt: string, example: string): Step => ({ kind: "say", title: "Your if-then plan", prompt, example: [example] });
