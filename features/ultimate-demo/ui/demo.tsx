"use client";

import React, { useState } from "react";
import type { FactSet, PublicStep } from "../../../lib/first-phone/assemble";
import { memberButton, memberInput } from "../../../lib/member/ui";
import { DEMO_EVENTS, demoProgramme, markDemoAction, startDemo, type DemoEvent } from "../sample";

export default function Demo({ facts }: { facts: FactSet<PublicStep> }) {
  const [demo, setDemo] = useState(startDemo);
  const programme = demoProgramme(demo, facts);
  const event = demo.home.event as DemoEvent;
  return <section aria-labelledby="sample-household">
    <h2 id="sample-household">Fictional household demo</h2>
    <p>Choose a situation and mark example actions complete. Use Reset to discard your choices.</p>
    <p>
      <label htmlFor="demo-event">Example situation</label><br />
      <select id="demo-event" value={event} style={memberInput}
        onChange={(input) => setDemo(startDemo(input.target.value as DemoEvent))}>
        {Object.entries(DEMO_EVENTS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
    </p>
    <div aria-live="polite">
      <h3>Example next action</h3>
      {programme.next ? <p><strong>{programme.next.title}</strong><br />{programme.next.why}</p>
        : <p>You have marked all the actions in this example.</p>}
      {programme.records.length > 0 && <p>Example actions marked complete · {programme.records.length}</p>}
    </div>
    <p style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
      <button type="button" className="button button-primary" style={memberButton} disabled={!programme.next}
        onClick={() => setDemo((current) => markDemoAction(current, facts))}>Mark example action complete</button>
      <button type="button" className="button button-secondary" style={memberButton}
        onClick={() => setDemo(startDemo(event))}>Reset this example</button>
    </p>
  </section>;
}
