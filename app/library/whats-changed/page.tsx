import React from "react";
import { MemberGuideChanges } from "../../../components/guides/MemberGuideChanges";
import { requireLibraryAccess } from "../../../lib/guard";
import { MemberFrame } from "../../../lib/member/ui";

export const metadata = {
  title: "What's changed",
  description: "Recent corrections to our advice and the guides we’ve checked most recently.",
};

export default async function WhatsChangedPage() {
  await requireLibraryAccess();
  return <MemberFrame title={metadata.title}><MemberGuideChanges route="/library/whats-changed" showRecent /></MemberFrame>;
}
