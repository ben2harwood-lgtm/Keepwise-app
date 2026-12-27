import React from "react";

/** The first line in the player's start panel. Copied exactly from the course (Disclosure.tsx in PR 349, 1517dbfd). */
const START_LINE = "If anyone is in immediate danger or someone is threatening violence, call 999 now. If something real comes up, stop the practice. Children and young people under 19 can call Childline free, any time, on 0800 1111. If you can’t tell the adult with you, tell another one, like a teacher.";

export function StartLine() {
  return <p><strong>{START_LINE}</strong> <a href="/emergency">See what to do next</a>.</p>;
}
