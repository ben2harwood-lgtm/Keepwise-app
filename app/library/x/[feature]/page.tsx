import React from "react";
import { notFound } from "next/navigation";
import { getCapability } from "../../../../features/_shell";
import { requireLibraryAccess } from "../../../../lib/guard";
import { MemberFrame } from "../../../../lib/member/ui";
import styles from "./capability.module.css";

export const metadata = { title: "Household capability" };

export default async function CapabilityPage({ params }: { params: Promise<{ feature: string }> }) {
  await requireLibraryAccess();
  const { feature } = await params;
  const capability = getCapability(feature, process.env.LAUNCH_ALL === "1");
  if (!capability) notFound();

  const { manifest, Screen } = capability;
  return <MemberFrame title={manifest.title}>
    {manifest.release === "dark" && !manifest.realInformation && <p>Preview · use fictional examples.</p>}
    <p>{manifest.jobToBeDone}</p>
    {Screen && <div className={`kw-glass ${styles.panel}`}><Screen /></div>}
    <section className={`kw-glass ${styles.limits}`} aria-labelledby="capability-limits">
      <h2 id="capability-limits">Limits</h2>
      <ul>{manifest.limitations.map((limit, index) => <li key={index}>{limit}</li>)}</ul>
    </section>
  </MemberFrame>;
}
