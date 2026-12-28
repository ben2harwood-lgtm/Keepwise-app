import React from "react";
import { londonToday } from "../../_kit/checked";
import CleanUp from "./steps";

export default function CleanUpScreen() {
  return <CleanUp today={londonToday()} />;
}
