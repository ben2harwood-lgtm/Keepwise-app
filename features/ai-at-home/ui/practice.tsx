"use client";

import React, { useState } from "react";
import { claimChecks, claims, projects } from "../exercises";
import { Source } from "./choices";

import styles from "./layout.module.css";


export function CreativeProjects() {
  const [selected, setSelected] = useState<keyof typeof projects>("story");
  const project = projects[selected];
  return <section aria-labelledby="ai-creative-project">
    <h2 id="ai-creative-project">Try a fictional project together</h2>
    <p>Read the example aloud with an adult and make your own version on paper. Everything you need is here.</p>
    <label>Pick a project
      <select className={styles.field} value={selected} onChange={(event) => setSelected(event.target.value as typeof selected)}>
        {Object.entries(projects).map(([key, { title }]) => <option key={key} value={key}>{title}</option>)}
      </select>
    </label>
    <div className="card" aria-live="polite">
      <h3>Fictional prompt</h3>
      <p>{project.prompt}</p>
      <h3>Sample reply</h3>
      <p>{project.reply}</p>
      <h3>Make it yours</h3>
      <p>{project.discuss}</p>
    </div>
  </section>;
}

type Check = keyof typeof claimChecks;

export function DiscussionKit() {
  const [selected, setSelected] = useState<keyof typeof claims>("library");
  const [checks, setChecks] = useState<Check[]>([]);
  const [next, setNext] = useState("");
  const story = claims[selected];
  return <section aria-labelledby="ai-discussion">
    <h2 id="ai-discussion">Discuss a claim together</h2>
    <p>Take turns choosing what to check. Ask what would change your mind and what you still need to know.</p>
    <label>Fictional claim
      <select className={styles.field} value={selected} onChange={(event) => {
        setSelected(event.target.value as typeof selected);
        setChecks([]);
        setNext("");
      }}>
        {Object.entries(claims).map(([key, { title }]) => <option key={key} value={key}>{title}</option>)}
      </select>
    </label>
    <blockquote className="card">{story.message}</blockquote>
    <fieldset className={styles.fieldset}>
      <legend className="font-semibold">Choose a source check</legend>
      {(Object.keys(claimChecks) as Check[]).map((key) => <label className={styles.check} key={key}>
        <input type="checkbox" checked={checks.includes(key)} onChange={(event) =>
          setChecks(event.target.checked ? [...checks, key] : checks.filter((item) => item !== key))} />
        {claimChecks[key]}
      </label>)}
    </fieldset>
    <div aria-live="polite">
      <ul className={styles.list}>
        {checks.map((key) => <li key={key}>{story.checks[key]}</li>)}
      </ul>
      {checks.length === Object.keys(claimChecks).length && <p>{story.supported}</p>}
    </div>
    <label>What would you say before forwarding?
      <select className={styles.field} value={next} onChange={(event) => setNext(event.target.value)}>
        <option value="">Choose a response</option>
        <option value="pause">Let’s pause and check</option>
        <option value="context">Here is what we found and what is still uncertain</option>
        <option value="forward">I’d forward it as written</option>
      </select>
    </label>
    <p role="status">{next === "pause" && "Try one more independent check. You can leave the claim open."}
      {next === "context" && "Point to the original evidence and explain exactly which part it supports."}
      {next === "forward" && "A message can spread before its claim is clear. Look for the original source and a date before deciding."}</p>
    <p><Source id="ofcom-source-checking" /></p>
  </section>;
}
