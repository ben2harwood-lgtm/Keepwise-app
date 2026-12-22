import React from "react";
import { getMemberSchema } from "../../../lib/member/content";
import { ExitChecklist } from "./exit-checklist";
import { PretendShop } from "./pretend-shop";

export default function RealCostLabScreen() {
  return <>
    <p><strong>An adult runs this with a young person.</strong> Use made-up amounts and dates.</p>
    <PretendShop />
    <ExitChecklist schema={getMemberSchema()} />
    <h2>Plan the conversation</h2>
    <ul>
      <li><a href="/library/tools/gaming-spending">Gaming Spending Planner</a></li>
      <li><a href="/library/playbooks/dark-patterns">Guide to pressure selling and dark patterns</a></li>
    </ul>
  </>;
}
