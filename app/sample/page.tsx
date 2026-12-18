import { searchMetadata } from "@/lib/search";
import React from "react";
import Link from "next/link";
import { SiteHeader } from "../../components/SiteHeader";
import { SiteFooter } from "../../components/SiteFooter";
import { WhatNext } from "../../components/free-tools/WhatNext";
import { pricingShown, servedPath } from "../../lib/release";
import { buildFirstPhonePlan } from "../../lib/first-phone/plan";
import { PrintButton } from "../checklist/PrintButton";
import { CHECK_ON_YOUR_PHONE, parentLine, parentLines } from "../../lib/first-phone/parent-lines";
export const metadata = { ...searchMetadata("/sample"), title: "Fictional First Phone sample plan" };
/** Fixed fictional choices; uses the same pairing-aware assembler as a household plan. No storage. */
export default function SamplePage() {
  const plan = buildFirstPhonePlan({ ageBand: "11-12", childPhone: "android", parentPhone: "iphone", apps: [] }, "2026-11-14");
  // The free set-up guides for the child's phone, and the iPhone one for a family whose child has an iPhone instead.
  const guides = [
    { href: servedPath("/guides/first-android"), label: "our guide to a first Android phone" },
    { href: servedPath("/guides/first-iphone"), label: "our first iPhone guide if your child has an iPhone" },
  ].filter((g): g is { href: string; label: string } => !!g.href);
  return <><SiteHeader /><main><section className="section"><div className="container narrow">
    <p className="eyebrow">Fictional example · no sign-in</p><h1 className="page-title">{plan.title}</h1>
    <p>This sample uses made-up household choices. It does not read or replace your saved answers.</p>
    <p>{plan.summary}</p><h2>{plan.pairing.title}</h2>
    {parentLines([...plan.pairing.where, ...plan.pairing.can, ...plan.pairing.cannot]).map(line => <p key={line}>{line}</p>)}
    {plan.pairing.stepsNote && <p>{plan.pairing.stepsNote}</p>}
    <p>{CHECK_ON_YOUR_PHONE}</p>
    {guides.length > 0 && <p>For the full set-up, read {guides.map(({ href, label }, i) => <React.Fragment key={href}>{i > 0 && " or "}<Link href={href}>{label}</Link></React.Fragment>)}.</p>}
    <p><a href={plan.pairing.source}>Maker’s instructions</a> · Last checked {plan.pairing.lastChecked}</p>
    {plan.steps.map((step, index) => <article className="card" key={step.id} style={{ marginBottom: 24 }}>
      <h2>{index + 1}. {step.title}</h2><p>{step.whatItIsFor}</p>
      {parentLines(step.how).map(line => <p key={line}>{line}</p>)}
      {parentLines(step.limit).map(line => <p key={line}>{line}</p>)}{parentLine(step.check) && <p>{parentLine(step.check)}</p>}
      <p><a href={step.source}>Maker’s instructions</a> · Last checked {step.lastChecked}</p>
    </article>)}
    {plan.laterStages.map(stage => <p key={stage.id}>{stage.title}{stage.date ? `: ${stage.date} (sample date)` : ""}</p>)}
    <p><PrintButton /></p>
    <WhatNext page="/sample">
      <p><Link href="/start">Make your own plan</Link>{pricingShown() && <span data-kw-buy=""> · <Link href="/pricing">See the household membership</Link></span>}</p>
    </WhatNext>
  </div></section></main><SiteFooter /></>;
}
