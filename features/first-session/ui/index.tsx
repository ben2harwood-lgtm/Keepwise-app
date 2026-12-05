import React from "react";
import { getMemberSchema } from "../../../lib/member/content";
import { FirstSession } from "./session";

export default function FirstSessionScreen() {
  return <FirstSession baseSchema={getMemberSchema()} />;
}
