import React from "react";
import { getMemberSchema } from "../../../lib/member/content";
import DeviceHandover from "./studio";

export default function DeviceHandoverScreen() {
  return <DeviceHandover baseSchema={getMemberSchema()} />;
}
