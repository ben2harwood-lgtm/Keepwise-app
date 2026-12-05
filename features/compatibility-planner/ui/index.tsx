import React from "react";
import { getMemberSchema } from "../../../lib/member/content";
import { CompatibilityPlanner } from "./planner";

export default function CompatibilityPlannerScreen() {
  return <CompatibilityPlanner baseSchema={getMemberSchema()} />;
}
