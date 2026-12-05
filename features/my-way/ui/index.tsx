import React from "react";
import { getMemberSchema } from "../../../lib/member/content";
import { MyWayTask } from "./task";

export default function MyWay() {
  return <MyWayTask schema={getMemberSchema()} />;
}
