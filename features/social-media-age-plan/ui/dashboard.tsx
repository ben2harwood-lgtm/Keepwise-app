import React from "react";
import { getMemberSchema } from "../../../lib/member/content";
import PlanNextLine from "./next-line";

export default function SocialMediaAgePlanDashboard() {
  return <PlanNextLine baseSchema={getMemberSchema()} />;
}
