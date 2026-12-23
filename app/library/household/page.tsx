import React from "react";
import { requireLibraryAccess } from "../../../lib/guard";
import { apps, pairings, steps } from "../../../lib/first-phone/facts";
import { getCourses, getTools, getMemberSchema } from "../../../lib/member/content";
import { MemberFrame } from "../../../lib/member/ui";
import { HouseholdPageBody } from "../../../components/household/HouseholdPageBody";
import { HouseholdSync } from "../../../components/sync/HouseholdSync";
import { syncLive, syncPaused } from "../../../lib/sync/switch";
import { shouldServe } from "../../../lib/launch";
import { childCardShown } from "../../../lib/household/kids";
import { yearlyRecheckData } from "../../../lib/recheck/load";
import { SavedOnPhone } from "../../../components/household/SavedOnPhone";
import { offlinePlanCopy } from "../../../lib/household/offline-copy";
export const metadata = { title: "Your household" };
export default async function HouseholdPage() {
  await requireLibraryAccess();
  const schema = getMemberSchema();
  const courses = getCourses().map(({ id, title, lessons }) => ({ id, title, lessons: lessons.map(({ title }) => ({ title })) }));
  const syncOn = syncLive();
  const tools = getTools().map(({ id, title }) => ({ id, title }));
  const recheck = await yearlyRecheckData();
  return <MemberFrame title="Your household">
    <SavedOnPhone copy={offlinePlanCopy()} syncOn={syncOn} />
    <HouseholdSync baseSchema={schema} enabled={syncOn} />
    <HouseholdPageBody app={{ baseSchema: schema, syncOn, syncPaused: syncPaused(), corrections: shouldServe("/trust/corrections", process.env.LAUNCH_ALL),
      childCard: childCardShown() }} recheck={recheck} facts={{ apps, pairings, steps }} courses={courses} tools={tools} />
  </MemberFrame>;
}
