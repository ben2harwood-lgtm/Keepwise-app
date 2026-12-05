import React from "react";
import { getMemberSchema } from "../../../lib/member/content";
import { PortablePackView } from "./pack-view";

export default function PortableHouseholdPack() {
  return <PortablePackView baseSchema={getMemberSchema()} />;
}
