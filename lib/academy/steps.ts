/** Shared helpers for writing academy activities. Nothing here names a trick: many academy cases have none. */
import { hmm, ok, type Option, type Step } from "../../components/course/types";

export { hmm, ok };

/** A wrong turn. The feedback says what is hard about it and what to look at next. */
export const no = (label: string, feedback: string): Option => ({ label, outcome: "retry", feedback });

export const end = (mission: string, extra: string[] = []): Step => ({
  kind: "end", title: "What to do next",
  body: [...extra, `Your mission: ${mission} Find the steps under “Mission” on this page.`],
  links: [{ label: "See the mission", href: "#mission" }],
});

/** On paper the practice round comes last on the page, so a line that sends the reader "below" it would be wrong there. */
export const onPaper = (line: string) => line.replace(/ ?Your family action is below this practice round\.$/, "");
