import React from "react";
import { londonToday } from "../../_kit/checked";
import AiAppsCompared from "./compare";

export default function AiAppsComparedScreen() {
  return <AiAppsCompared today={londonToday()} />;
}
