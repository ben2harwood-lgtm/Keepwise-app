import React from "react";
import { notFound } from "next/navigation";
import { getCapability } from "../../../../features/_shell";
import { screens } from "../../../../features/_shell/generated-screens";
import { LeaveNow } from "../../../../features/something-happened/ui/leave";
import { requireLibraryAccess } from "../../../../lib/guard";
import { tabTitle } from "../../../../lib/member/tab-titles";
import { MemberFrame } from "../../../../lib/member/ui";
import styles from "./capability.module.css";

type Props = { params: Promise<{ feature: string }> };

export async function generateMetadata({ params }: Props) {
  const { feature } = await params;
  const title = getCapability(feature, process.env.LAUNCH_ALL === "1")?.manifest.title;
  return title ? { title: tabTitle(feature, title) } : {};
}

export default async function CapabilityPage({ params }: Props) {
  await requireLibraryAccess();
  const { feature } = await params;
  const capability = getCapability(feature, process.env.LAUNCH_ALL === "1");
  if (!capability) notFound();

  const { manifest, hasScreen } = capability;
  // Only this page imports the screens (features/_shell/generate-index.mjs), and only after the capability check above.
  const Screen = hasScreen ? screens[feature] : undefined;
  return <MemberFrame title={manifest.title} first={feature === "something-happened" && <LeaveNow />}>
    {manifest.release === "dark" && !manifest.realInformation && <p>Preview · use fictional examples.</p>}
    <p>{manifest.jobToBeDone}</p>
    {Screen && <div className={`kw-glass ${styles.panel}`}><Screen /></div>}
    <section className={`kw-glass ${styles.limits}`} aria-labelledby="capability-limits">
      <h2 id="capability-limits">Limits</h2>
      <ul>{manifest.limitations.map((limit, index) => <li key={index}>{limit}</li>)}</ul>
    </section>
  </MemberFrame>;
}
