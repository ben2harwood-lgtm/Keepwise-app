import React from "react";
import { getMemberSchema } from "../../../lib/member/content";
import { londonToday } from "../../_kit/checked";
import MonitoringForFamily from "./guide";

export default function MonitoringAppsScreen() {
  return <MonitoringForFamily today={londonToday()} baseSchema={getMemberSchema()} />;
}
