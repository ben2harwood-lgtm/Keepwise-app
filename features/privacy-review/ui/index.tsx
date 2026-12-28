import React from "react";
import { getMemberSchema } from "../../../lib/member/content";
import { PrivacyChecklist } from "./checklist";

export default function PrivacyReviewScreen() {
  return <PrivacyChecklist baseSchema={getMemberSchema()} />;
}
