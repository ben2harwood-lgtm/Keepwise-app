import React from "react";
import type { TrackId } from "../../lib/academy/tracks";
import { AdultHelp } from "./AdultHelp";
import { ChildHelp } from "./ChildHelp";

/** The help box for the age in the address. A page with no age is open to children too, so it gets the youngest words. */
export function HelpFirst({ track, script = true }: { track?: TrackId; script?: boolean }) {
  if (track === "adults") return <AdultHelp child={script ? "script" : "link"} />;
  if (track === "17-18") return <AdultHelp young child={script ? "script" : "link"} />;
  return <ChildHelp younger={!track || track === "8-10"} script={script} />;
}
