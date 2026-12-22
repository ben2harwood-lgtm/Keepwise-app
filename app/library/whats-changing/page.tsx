import React from "react";
import { requireLibraryAccess } from "../../../lib/guard";
import { getHouseholdConsultations } from "../../../lib/member/changes";
import { MemberFrame } from "../../../lib/member/ui";
import { MemberChanges } from "../../../components/MemberChanges";
import { MemberGuideChanges } from "../../../components/guides/MemberGuideChanges";
import { FamilyChanges } from "../../../components/changes/FamilyChanges";
import { familyChanges } from "../../../lib/changes/published";
import { getMemberSchema } from "../../../lib/member/content";
import { syncDisclosed } from "../../../lib/sync/switch";
export const metadata = { title: "What's changed" };
export default async function WhatsChangingPage() {
  await requireLibraryAccess();
  const changes = familyChanges();
  return (
    <MemberFrame title={metadata.title}>
      {changes && <FamilyChanges changes={changes} baseSchema={getMemberSchema()} sharingEnabled={syncDisclosed()} />}
      <MemberChanges consultations={getHouseholdConsultations()}>
        <MemberGuideChanges />
      </MemberChanges>
    </MemberFrame>
  );
}
