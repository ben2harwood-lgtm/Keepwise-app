import React from "react";
import { publicFacts } from "../../../lib/first-phone/plan";
import { getHouseholdConsultations } from "../../../lib/member/changes";
import { getMemberSchema } from "../../../lib/member/content";
import { HouseholdHome } from "./home";

export default function HouseholdHomeScreen() {
  return <HouseholdHome
    baseSchema={getMemberSchema()} facts={publicFacts} consultations={getHouseholdConsultations()}
  />;
}
