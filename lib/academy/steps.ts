/** Shared helpers for writing academy activities. Nothing here names a trick: many academy cases have none. */
import { hmm, ok, type Option, type Step } from "../../components/course/types";

export { hmm, ok };

/** A wrong turn. The feedback says what is hard about it and what to look at next. */
export const no = (label: string, feedback: string): Option => ({ label, outcome: "retry", feedback });

export const end = (mission: string, extra: string[] = []): Step => ({
  kind: "end", title: "Now do it for real",
  body: [...extra, `Your mission: ${mission} The steps are below this practice round.`],
  links: [{ label: "See the mission", href: "#mission" }],
});

/** On paper the practice round comes last on the page, so a line that sends the reader "below" it would be wrong there. */
export const onPaper = (line: string) => line.replace(/ ?(The steps are|Your family action is) below this practice round\.$/, "");
