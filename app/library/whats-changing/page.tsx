import React from "react";
import { requireLibraryAccess } from "../../../lib/guard";
import { getHouseholdConsultations } from "../../../lib/member/changes";
import { MemberFrame } from "../../../lib/member/ui";
import { MemberChanges } from "../../../components/MemberChanges";
export const metadata = { title: "What's changing" };
export default async function WhatsChangingPage() {
  await requireLibraryAccess();
  return <MemberFrame title="What's changing"><MemberChanges consultations={getHouseholdConsultations()} /></MemberFrame>;
}
