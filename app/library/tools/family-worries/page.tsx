import { Numbers } from "../../../../components/safety/Dial";
import React from "react";
import { accountRoutes, deviceRoutes, bankGuidance, fraudRoutes } from "../../../../features/situation-help/routes";
import { shouldServe } from "../../../../lib/launch";
import { requireLibraryAccess } from "../../../../lib/guard";
import { getCapability } from "../../../../features/_shell";
import { MemberFrame } from "../../../../lib/member/ui";
import { journeys, choiceDestination, agreementRoute, CLOSED_CAPABILITIES } from "./journeys";
import { approved } from "../../../../lib/household/copy";
import { WORDS } from "./words";
import styles from "../../activities.module.css";

export const metadata = { title: "What is worrying your family?" };

export default async function FamilyWorriesPage() {
  await requireLibraryAccess();
  const preview = process.env.LAUNCH_ALL === "1";
  return <MemberFrame title="What is worrying your family?">
    <p>Prepared 3 December 2026. Existing source references retain their own dates; settings and service availability can change.</p>
    <p id="top">Choose a worry, then one next step. Use fictional examples. Do not enter incident details, account details, payment data or anything about a child.</p>
    <p><a href="/emergency">Something has happened? Free official help, without an account</a></p>
    <p>This page has no input boxes. Your browser may retain history; leaving a page does not erase device traces.</p>
    <nav aria-label="Choose a family worry" className={`no-print kw-glass ${styles.worries}`}>
      <ul>{journeys.map((journey) => <li key={journey.id}>
        <a href={`#worry-${journey.id}`}>{journey.title}</a>
      </li>)}</ul>
    </nav>
    {journeys.map((journey) => {
      const registered = journey.capability && !CLOSED_CAPABILITIES.includes(journey.capability.slug) ? getCapability(journey.capability.slug, preview) : undefined;
      const capability = journey.capability && shouldServe(`/library/x/${journey.capability.slug}`, process.env.LAUNCH_ALL) ? registered : undefined;
      return <section key={journey.id} id={`worry-${journey.id}`} aria-labelledby={`title-${journey.id}`} className={`card ${styles.journey}`}>
        <h2 id={`title-${journey.id}`}>{journey.title}</h2>
        {journey.task && <p>{journey.task}</p>}
        {journey.choices.map((choice) => {
          const destination = choice.practice && capability?.hasScreen && journey.capability
            ? { href: `/library/x/${journey.capability.slug}`, next: journey.capability.label }
            : choiceDestination(choice, preview);
          return <details key={choice.label}>
          <summary>{choice.practice && capability?.hasScreen ? "Adult fictional companion practice" : choice.label}</summary>
          {choice.routeGroup && approved("worries-help") && <p>{WORDS.practising}</p>}
          {(capability?.hasScreen && choice.withTool || choice.action || "").split("\n").filter(Boolean).map((line) => <p key={line}><Numbers>{line}</Numbers></p>)}
          <p><a href={destination.href} rel={destination.href.startsWith("https:") ? "noreferrer" : undefined} referrerPolicy="no-referrer">{destination.next}</a></p>
          {journey.id >= 18 && <p><a href="/emergency">All official-help routes and eligibility context</a></p>}
          {(choice.routeGroup === "device" || choice.routeGroup === "account") && <ul>{Object.values(choice.routeGroup === "device" ? deviceRoutes : accountRoutes).map((route) =>
            <li key={route.url}><a href={route.url} rel="noreferrer" referrerPolicy="no-referrer">{route.label}</a> · Reference dated {route.consulted}</li>)}</ul>}
          {choice.routeGroup === "money" && <>
            <p><a href={bankGuidance.url} rel="noreferrer" referrerPolicy="no-referrer">{bankGuidance.label}</a> · Reference dated {bankGuidance.consulted}</p>
            <details><summary>England, Wales or Northern Ireland</summary><ul>{fraudRoutes("england-wales-ni", "money").map((route) => <li key={route.url}><a href={route.url} rel="noreferrer" referrerPolicy="no-referrer">{route.label}</a></li>)}</ul></details>
            <details><summary>Scotland</summary><ul>{fraudRoutes("scotland", "money").map((route) => <li key={route.url}><a href={route.url} rel="noreferrer" referrerPolicy="no-referrer">{route.label}</a></li>)}</ul></details>
            <p>Outside the UK, use your payment provider and local official reporting guidance. No region is assumed here.</p>
          </>}
          {journey.id <= 2 && <p><a href={agreementRoute(journey.id)}>Print the plan and agree when to review it</a></p>}
        </details>;
        })}
        {capability?.hasScreen && journey.capability && <p><a href={`/library/x/${journey.capability.slug}`}>{journey.capability.label}</a></p>}
        {journey.review.split("\n").filter(Boolean).map((line) => <p key={line}><Numbers>{line}</Numbers></p>)}
        <p className="no-print"><a href="#top">Choose another worry</a></p>
      </section>;
    })}
  </MemberFrame>;
}
