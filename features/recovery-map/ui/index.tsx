import React from "react";
import { steps } from "../../../lib/first-phone/facts";
import { getMemberSchema } from "../../../lib/member/content";
import { RecoveryMapScreen } from "./screen";

export default function RecoveryMapPreview() {
  const locationSources = ([
    [steps.iphone, "iphone-location", "Apple location sharing help"],
    [steps.android, "android-location", "Google Family Link location help"],
  ] as const).flatMap(([list, id, label]) => {
    const step = list.find((entry) => entry.id === id);
    return step ? [{ label, url: step.source, checked: step.lastChecked }] : [];
  });
  return <RecoveryMapScreen schema={getMemberSchema()} locationSources={locationSources} />;
}
