import React from "react";
import { unstable_noStore as noStore } from "next/cache";
import { openCatalogue } from "../../../content/_schema/read-catalogue";
import { requireLibraryAccess } from "../../../lib/guard";
import { getHouseholdConsultations } from "../../../lib/member/changes";
import { actionCoverage, currentNotices } from "../changes";
import { notices, providerEvidence } from "../editorial";
import { providerHealth } from "../review";
import { ChangePanel } from "./panel";

export default async function HouseholdChanges() {
  noStore();
  await requireLibraryAccess();
  const day = new Date().toISOString().slice(0, 10);
  const catalogue = await openCatalogue();
  const projections = currentNotices(catalogue, notices, day).map((notice) => {
    const coverage = actionCoverage(catalogue, notice.affected, notice.context, day, notices);
    const replacementVersion = "replacement" in coverage ? coverage.replacement?.content.version : undefined;
    return { ...notice, replacementVersion };
  });
  return <ChangePanel consultations={getHouseholdConsultations()} notices={projections} health={providerHealth(providerEvidence, day)} />;
}
