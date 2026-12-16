import React from "react";
import Link from "next/link";
import { SiteHeader } from "../../components/SiteHeader";
import { SiteFooter } from "../../components/SiteFooter";
import { WhatNext } from "../../components/free-tools/WhatNext";
import { salesShown } from "../../lib/release";
import { PrintButton } from "./PrintButton";
export const metadata = { title: "Free First Phone checklist" };
const sections = [
  { title: "Before the phone arrives", items: [
    "Write down the job the phone needs to do in its first week. Start with the people your child needs to reach.",
    "Find out which phone the child will use and which phone the adult will manage it from. Use the maker’s instructions for that pairing.",
    "Decide who handles the account, app requests and purchases. Choose how a request will be discussed before anyone pays.",
  ] },
  { title: "Before handing it over", items: [
    "Set up the account and the first apps together. Agree who can contact it and what gets shared.",
    "Practise one ordinary trip or contact. Ask what the child will do if plans change or they need help.",
    "Agree where the phone charges and how to stop at bedtime. Make the agreement something adults can follow too.",
  ] },
  { title: "After a few days", items: [
    "Ask what has felt useful and what has got in the way. Change one thing you can both explain.",
    "Pick a date to try the setup steps again. Keep the printed checklist somewhere you can find it.",
  ] },
];
export default function ChecklistPage() {
  return <><SiteHeader /><main><section className="section"><div className="container narrow">
    <p className="eyebrow">Free to use · no sign-in</p><h1 className="page-title">First Phone checklist</h1>
    <p>If the phone arrives next week, pick one thing you can do now.</p>
    {sections.map(section => <section key={section.title}><h2>{section.title}</h2><ol>{section.items.map(item => <li key={item}>{item}</li>)}</ol></section>)}
    <p><PrintButton /></p>
    <WhatNext page="/checklist">
      <p><Link href="/sample">Try a fictional sample plan</Link> or <Link href="/start">make your own plan</Link>.</p>
      {salesShown() && <p data-kw-buy=""><Link href="/pricing">See the household membership</Link></p>}
    </WhatNext>
  </div></section></main><SiteFooter /></>;
}
