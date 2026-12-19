import React from "react";
import { requireLibraryAccess } from "../../../lib/guard";
import { shouldServe } from "../../../lib/launch";
import { getMemberSchema } from "../../../lib/member/content";
import { MemberFrame } from "../../../lib/member/ui";
import { ProgrammesApp } from "../../../components/programmes/ProgrammesApp";

export const metadata = { title: "Programmes" };

/** Household programmes (Team 11). Everything is worked out and kept in the browser; the server sends no household data. */
export default async function ProgrammesPage() {
  await requireLibraryAccess();
  return <MemberFrame title="Programmes">
    <ProgrammesApp baseSchema={getMemberSchema()} syncOn={shouldServe("/api/sync", process.env.LAUNCH_ALL)} />
  </MemberFrame>;
}
