import React from "react";
import { londonToday } from "../../_kit/checked";
import MonitoringApps from "./guide";

export default function MonitoringAppsScreen() {
  return <MonitoringApps today={londonToday()} />;
}
