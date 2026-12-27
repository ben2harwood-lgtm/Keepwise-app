import React from "react";
import { DISCLOSURE_FIRST, DISCLOSURE_SAY, DISCLOSURE_STEPS } from "./help";

/**
 * The one disclosure script for every course surface (player, paper, first session, session pages). 999 comes first.
 * Shared word for word with the academy and the emergency pages: the master copy is
 * /mnt/project-files/course/drafts/disclosure-script-2026-12-27.md (project files). Change all three together.
 */
export { DISCLOSURE_SAY };

/** The line that opens the player's and the paper's start panel, before anything else. */
export const START_LINE = "If anyone is in immediate danger or someone is threatening violence, call 999 now. If something real comes up, stop the practice. Children and young people under 19 can call Childline free, any time, on 0800 1111. If you can’t tell the adult with you, tell another one, like a teacher.";

export function StartLine() {
  return <p><strong>{START_LINE}</strong> <a href="/emergency">See what to do next</a>.</p>;
}

export function Disclosure({ numberClass }: { numberClass?: string }) {
  void numberClass;
  return (
    <div>
      <p><strong>If a child tells you something worrying</strong></p>
      {DISCLOSURE_FIRST.map(line => <p key={line}>{line}</p>)}
      <p>Stop the activity and say: &ldquo;{DISCLOSURE_SAY}&rdquo;</p>
      {DISCLOSURE_STEPS.map(line => <p key={line}>{line}</p>)}
      <p><a href="/emergency">See what to do next</a>.</p>
    </div>
  );
}
