import React from "react";
import { requireLibraryAccess } from "../../../lib/guard";
import { getHouseholdConsultations } from "../../../lib/member/changes";
import { MemberFrame } from "../../../lib/member/ui";
import { MemberChanges } from "../../../components/MemberChanges";
import { MemberGuideChanges } from "../../../components/guides/MemberGuideChanges";
export const metadata = { title: "What's changed" };
export default async function WhatsChangingPage() {
  await requireLibraryAccess();
  return (
    <MemberFrame title={metadata.title}>
      <MemberChanges consultations={getHouseholdConsultations()}>
        <MemberGuideChanges route="/library/whats-changing" />
      </MemberChanges>
    </MemberFrame>
  );
}
