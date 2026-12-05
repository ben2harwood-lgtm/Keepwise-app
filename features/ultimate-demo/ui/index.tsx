import React from "react";
import { getCapabilities } from "../../_shell";
import { publicFacts } from "../../../lib/first-phone/plan";
import { isLaunchPath } from "../../../lib/launch";
import { getAvailability } from "../availability";
import Demo from "./demo";

export function Availability({ entries }: { entries: ReturnType<typeof getAvailability> }) {
  return <section aria-labelledby="what-works">
    <h2 id="what-works">What works today</h2>
    <p>These are this build’s route settings. Hosted availability, device tests and provider checks have separate evidence.</p>
    <h3>Existing routes in the launch configuration</h3>
    {entries.configured.length
      ? <ul>{entries.configured.map(({ title, href, access }) => <li key={href}><a href={href}>{title}</a> · {access}</li>)}</ul>
      : <p>No existing routes are listed here.</p>}
    <h3>New capabilities in this build</h3>
    {entries.capabilities.length
      ? <ul>{entries.capabilities.map(({ id, title, state, href }) => <li key={id}>{href ? <a href={href}>{title}</a> : title} · {state}</li>)}</ul>
      : <p>No new capabilities are listed here.</p>}
  </section>;
}

export default function UltimateDemoScreen() {
  const preview = process.env.LAUNCH_ALL === "1";
  const manifests = getCapabilities(preview);
  const home = "/library/x/household-home";
  return <>
    <Demo facts={publicFacts} />
    {(preview || isLaunchPath(home)) && manifests.some(({ id, slug }) => id === "KW001" && slug === "household-home") &&
      <p><a href={home}>Open the family plan</a></p>}
    <Availability entries={getAvailability(manifests, { preview })} />
  </>;
}
