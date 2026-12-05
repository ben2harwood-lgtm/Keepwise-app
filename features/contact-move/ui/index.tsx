import React from "react";
import { getMemberSchema } from "../../../lib/member/content";
import { ContactMove } from "./planner";

export default function ContactMoveScreen() {
  return <ContactMove baseSchema={getMemberSchema()} />;
}
