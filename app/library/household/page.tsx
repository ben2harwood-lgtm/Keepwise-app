import React from "react";
import { requireLibraryAccess } from "../../../lib/guard";
import { apps, pairings, steps } from "../../../lib/first-phone/facts";
import { getCourses, getTools, getMemberSchema } from "../../../lib/member/content";
import { MemberFrame } from "../../../lib/member/ui";
import { HouseholdApp } from "../../../components/household/HouseholdApp";
import { HouseholdSync } from "../../../components/sync/HouseholdSync";
import { syncLive, syncPaused } from "../../../lib/sync/switch";
import { shouldServe } from "../../../lib/launch";
import { childCardShown } from "../../../lib/household/kids";
import { HouseholdWithSlices } from "../../../features/household-data/ui/household-with-slices";
import { YearlyRecheckCard } from "../../../components/recheck/YearlyRecheckCard";
import { yearlyRecheckData } from "../../../lib/recheck/load";
import { SavedOnPhone } from "../../../components/household/SavedOnPhone";
import { StorageNotice } from "../../../components/household/StorageNotice";
import { markPlanKept, forgetPlanKept } from "../../../lib/household/plan-kept";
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
    <StorageNotice baseSchema={schema} markKept={markPlanKept} restoreHref="#keep-a-copy" />
    <HouseholdSync baseSchema={schema} enabled={syncOn} />
    <HouseholdApp baseSchema={schema} syncOn={syncOn} syncPaused={syncPaused()} corrections={shouldServe("/trust/corrections", process.env.LAUNCH_ALL)}
      childCard={childCardShown()} />
    {recheck && <YearlyRecheckCard baseSchema={schema} changed={recheck.changed} email={recheck.email} />}
    <h2 style={{ marginTop: "var(--kw-space-8)" }}>Everything else saved in this browser</h2>
    <HouseholdWithSlices schema={schema} facts={{ apps, pairings, steps }} courses={courses} tools={tools} forgetKept={forgetPlanKept} />
  </MemberFrame>;
}
