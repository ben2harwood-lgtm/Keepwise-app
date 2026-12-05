"use client";

import { useRef, useState } from "react";
import { accountRoutes, bankGuidance, deviceRoutes, emergencyHref, followUpRoutes, fraudRoutes, regions, type Region } from "../routes";
import { taskChoices, updateTask, type PracticeTasks, type TaskId } from "../tasks";

function Reference({ label, url, consulted }: (typeof followUpRoutes)[number]) {
  return <>
    <a href={url} rel="noreferrer" referrerPolicy="no-referrer">{label}</a>
    {" · Source checked "}<time dateTime={consulted}>{consulted}</time>
  </>;
}

function RouteList({ routes }: { routes: typeof followUpRoutes }) {
  return <ul>{routes.map((item) => <li key={item.url}><Reference {...item} /></li>)}</ul>;
}

function FraudChoices() {
  const [region, setRegion] = useState<Region | "">("");
  const [situation, setSituation] = useState<"message" | "money">("message");
  const routes = fraudRoutes(region, situation);
  const isUK = region === "england-wales-ni" || region === "scotland";
  return <>
    <label>Where is the fictional example based?{" "}
      <select value={region} style={{ display: "block", maxWidth: "100%" }} onChange={(event) => {
        setRegion(regions.find((item) => item === event.target.value) ?? "");
      }}>
        <option value="">Choose a region</option>
        <option value="england-wales-ni">England, Wales or Northern Ireland</option>
        <option value="scotland">Scotland</option>
        <option value="outside-uk">Outside the UK</option>
      </select>
    </label>
    <label>What happened in the example?{" "}
      <select value={situation} style={{ display: "block", maxWidth: "100%" }}
        onChange={(event) => setSituation(event.target.value === "money" ? "money" : "message")}>
        <option value="message">A suspicious message arrived</option>
        <option value="money">A payment or bank account is involved</option>
      </select>
    </label>
    <div aria-live="polite">
      {situation === "money" && isUK && <p><Reference {...bankGuidance} /></p>}
      {region === "outside-uk" && <p>This preview covers UK reporting. Reporting routes vary by country.</p>}
      {routes.length > 0 && <RouteList routes={routes} />}
    </div>
  </>;
}

function PracticeList() {
  const [tasks, setTasks] = useState<PracticeTasks>({});
  const [notice, setNotice] = useState("");
  const focusTask = useRef<TaskId | null>(null);
  const hasTasks = Object.keys(tasks).length > 0;

  function add(id: TaskId) {
    focusTask.current = id;
    setTasks((current) => current[id] ? current : { ...current, [id]: { complete: false, date: "" } });
    setNotice("");
  }

  return <section aria-labelledby="tasks-heading">
    <h2 id="tasks-heading">Private practice task list</h2>
    <p>Pick tasks and optional dates. This list and its dates stay in the open page. Clear it when you finish.</p>
    <ul>
      {taskChoices.map(([id, label]) => {
        const task = tasks[id];
        return <li key={id}>
          {task ? <>
            <label><input type="checkbox" checked={task.complete}
              ref={(input) => {
                if (input && focusTask.current === id) {
                  focusTask.current = null;
                  input.focus();
                }
              }}
              onChange={(event) => {
                const complete = event.target.checked;
                setTasks((current) => updateTask(current, id, { complete }));
              }} />
              {" "}{label}{task.complete && <small> · Marked complete by you</small>}
            </label>
            <label style={{ display: "block" }}>Date for “{label}”{" "}
              <input type="date" value={task.date} min="0100-01-01" max="9999-12-31"
                onChange={(event) => {
                  const date = event.target.value;
                  setTasks((current) => updateTask(current, id, { date }));
                }} />
            </label>
          </> : <button type="button" onClick={() => add(id)}>Add “{label}”</button>}
        </li>;
      })}
    </ul>
    <button type="button" aria-disabled={!hasTasks} onClick={() => {
      if (!hasTasks) return;
      setTasks({});
      setNotice("Practice list cleared.");
    }}>Clear practice tasks</button>
    <p role="status">{notice}</p>
  </section>;
}

export default function SituationHelpScreen() {
  return <div>
    <p><a href={emergencyHref}>Open the free emergency signpost</a></p>
    <p>Try a fictional situation. The links go to official providers and services.</p>
    <details>
      <summary>Someone may have accessed an account</summary>
      <RouteList routes={Object.values(accountRoutes)} />
    </details>
    <details>
      <summary>A phone or tablet is missing</summary>
      <RouteList routes={Object.values(deviceRoutes)} />
    </details>
    <details>
      <summary>A possible scam or fraud</summary>
      <FraudChoices />
    </details>
    <details>
      <summary>Bullying, harmful contact, relationship or child-safety concern</summary>
      <p><a href={emergencyHref}>Find official support and reporting routes</a></p>
    </details>
    <PracticeList />
    <section aria-labelledby="follow-up-heading">
      <h2 id="follow-up-heading">Follow-up</h2>
      <p>Use the list above to choose a practice recheck date.</p>
      <RouteList routes={followUpRoutes} />
    </section>
  </div>;
}
