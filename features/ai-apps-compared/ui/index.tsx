import React from "react";
import { getMemberSchema } from "../../../lib/member/content";
import { londonToday } from "../../_kit/checked";
import AiAppsForFamily from "./compare";

export default function AiAppsComparedScreen() {
  return <AiAppsForFamily today={londonToday()} baseSchema={getMemberSchema()} />;
}
