import React from "react";
import { getTools } from "../../../lib/member/content";
import { Trial } from "./trial";
import { activities } from "./trial-options";

export default function PracticeBeforeFreedom() {
  const field = getTools().find(({ id }) => id === "independence-review")
    ?.fields?.find(({ key }) => key === "responsibility");
  const choices = (field?.choices ?? []).flatMap(([id, label]) => {
    const activity = activities.find((entry) => entry.id === id);
    return activity ? [{ ...activity, label }] : [];
  });
  return <Trial activities={choices} />;
}
