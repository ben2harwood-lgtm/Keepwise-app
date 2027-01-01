import React from "react";
import { getMemberSchema } from "../../../lib/member/content";
import SocialMediaAgePlan from "./planner";

export default function SocialMediaAgePlanScreen() {
  return <SocialMediaAgePlan baseSchema={getMemberSchema()} />;
}
