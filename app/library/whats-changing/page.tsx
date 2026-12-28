import React from "react";
import { requireLibraryAccess } from "../../../lib/guard";
import { getHouseholdConsultations } from "../../../lib/member/changes";
import { MemberFrame } from "../../../lib/member/ui";
import { MemberChanges } from "../../../components/MemberChanges";
import { MemberGuideChanges } from "../../../components/guides/MemberGuideChanges";
import { FamilyChanges } from "../../../components/changes/FamilyChanges";
import { familyChanges } from "../../../lib/changes/published";
import { getCorrections } from "../../../lib/trust/corrections";
import { getMemberSchema } from "../../../lib/member/content";
export const metadata = { title: "What's changed" };
export default async function WhatsChangingPage() {
  await requireLibraryAccess();
  const changes = familyChanges();
  const guides = (
    <MemberChanges consultations={getHouseholdConsultations()}>
      <MemberGuideChanges route="/library/whats-changing" />
    </MemberChanges>
  );
  return (
    <MemberFrame title={metadata.title}>
      {/* A correction or withdrawal is never folded away. */}
      {changes ? <FamilyChanges changes={changes} baseSchema={getMemberSchema()} sharingEnabled guidesOpen={getCorrections().length > 0}>{guides}</FamilyChanges> : guides}
    </MemberFrame>
  );
}
