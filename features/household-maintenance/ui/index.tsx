import React from "react";
import { openCatalogue } from "../../../content/_schema/read-catalogue";
import { getHouseholdConsultations } from "../../../lib/member/changes";
import { currentNotices } from "../../household-changes/changes";
import { notices } from "../../household-changes/editorial";
import { getMemberSchema } from "../../../lib/member/content";
import { Maintenance } from "./maintenance";

export default async function HouseholdMaintenanceScreen() {
  const day = new Date().toISOString().slice(0, 10);
  const current = notices.length ? currentNotices(await openCatalogue(), notices, day) : [];
  return <Maintenance baseSchema={getMemberSchema()} notices={current}
    consultations={current.length ? getHouseholdConsultations() : []} />;
}
