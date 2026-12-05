"use client";

import React, { useState } from "react";
import type { ToolField } from "../../../lib/member/types";
import {
  checkedOn, contextChecks, familyChoices, permissionChecks, permissionOutcome, schoolInstructions, schoolRule,
  schoolSupports, schoolTasks, serviceFields, services, sources,
  type Permission, type PermissionChoices, type PermissionState, type SchoolInstruction, type SchoolSupport, type SchoolTask,
  type SourceId,
} from "../guidance";

import styles from "./layout.module.css";

type FamilyField = keyof typeof familyChoices;

export function Source({ id }: { id: SourceId }) {
  const [title, url] = sources[id];
  return <>Source checked <time dateTime={checkedOn}>{checkedOn}</time>
    {" · "}<a className="underline" href={url} rel="noreferrer">{title}</a></>;
}

export function Agreement({ homeworkFields }: { homeworkFields: readonly ToolField[] }) {
  const [task, setTask] = useState<SchoolTask>("homework");
  const [instruction, setInstruction] = useState<SchoolInstruction>("missing");
  const [support, setSupport] = useState<SchoolSupport>("unspecified");
  const [family, setFamily] = useState<Partial<Record<FamilyField, string>>>({});
  const [study, setStudy] = useState<Partial<Record<string, string>>>({});
  const selectedFamily = (Object.keys(familyChoices) as FamilyField[]).flatMap((key) => {
    const option = Object.entries(familyChoices[key].options).find(([id]) => id === family[key]);
    return option ? [option[1]] : [];
  });
  const selectedStudy = homeworkFields.flatMap(({ key, choices }) => {
    const option = choices?.find(([id]) => id === study[key]);
    return option ? [option[1]] : [];
  });

  return <section aria-labelledby="ai-agreement">
    <h2 id="ai-agreement">Family rules and school instructions</h2>
    <fieldset className={styles.fieldset}>
      <legend className="font-semibold">School instruction card</legend>
      <p>Use an instruction from the teacher or official school channels that applies to the particular task. Choose an example here.</p>
      <label className={styles.label}>School task
        <select className={styles.field} value={task} onChange={(event) => {
          setTask(event.target.value as SchoolTask);
          setInstruction("missing");
          setSupport("unspecified");
        }}>
          {Object.entries(schoolTasks).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      <label className={styles.label}>What has the school explicitly said for this task?
        <select className={styles.field} value={instruction} onChange={(event) => {
          setInstruction(event.target.value as SchoolInstruction);
          setSupport("unspecified");
        }}>
          {Object.entries(schoolInstructions).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      {instruction === "bounded" && <label className={styles.label}>What specific help did the teacher allow?
        <select className={styles.field} value={support} onChange={(event) => setSupport(event.target.value as SchoolSupport)}>
          {Object.entries(schoolSupports).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>}
      <p className="card" role="status">{schoolRule(task, instruction, support)}</p>
      <p><Source id="dfe-ai-education" />{task === "coursework" && <> · <Source id="ofqual-assessments" /></>}</p>
    </fieldset>
    <fieldset className={styles.fieldset}>
      <legend className="font-semibold">Choose the rest of your family agreement</legend>
      {(Object.keys(familyChoices) as FamilyField[]).map((key) => <label className={styles.label} key={key}>
        {familyChoices[key].label}
        <select className={styles.field} value={family[key] ?? ""} onChange={(event) => setFamily({ ...family, [key]: event.target.value })}>
          <option value="">Choose a rule</option>
          {Object.entries(familyChoices[key].options).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>)}
      {homeworkFields.map(({ key, label, choices }) => <label className={styles.label} key={key}>{label}
        <select className={styles.field} value={study[key] ?? ""} onChange={(event) => setStudy({ ...study, [key]: event.target.value })}>
          <option value="">Choose a study habit</option>
          {choices?.map(([id, text]) => <option key={id} value={id}>{text}</option>)}
        </select>
      </label>)}
    </fieldset>
    <section className="card" aria-labelledby="ai-agreement-preview">
      <h3 id="ai-agreement-preview">Agreement preview</h3>
      <ul className={styles.list} aria-live="polite">
        <li>Keep names, school records, images and other people’s work out of prompts.</li>
        <li>{schoolRule(task, instruction, support)}</li>
        {[...selectedFamily, ...selectedStudy].map((rule) => <li key={rule}>{rule}</li>)}
      </ul>
    </section>
  </section>;
}

export function ServiceChooser() {
  const [context, setContext] = useState<keyof typeof contextChecks>("home");
  const [format, setFormat] = useState("all");
  const visible = services.filter((service) => format === "all" || service.format === format);
  const fields = Object.keys(serviceFields) as (keyof typeof serviceFields)[];
  return <section aria-labelledby="ai-service-choice">
    <h2 id="ai-service-choice">Compare AI services</h2>
    <label className={styles.label}>Where would you use it?
      <select className={styles.field} value={context} onChange={(event) => setContext(event.target.value as typeof context)}>
        <option value="home">Family project</option>
        <option value="school">School task</option>
        <option value="chat">Inside a social app</option>
      </select>
    </label>
    <p role="status">{contextChecks[context]}</p>
    <label className={styles.label}>Type of service to show
      <select className={styles.field} value={format} onChange={(event) => setFormat(event.target.value)}>
        <option value="all">All three services</option>
        <option value="assistant">General assistants</option>
        <option value="in-app">AI within an app</option>
      </select>
    </label>
    <p role="status">{visible.length} services shown. Check the current terms for your exact account and region.</p>
    <div className={styles.grid}>
      {visible.map(({ id, name, facts, guide }) => <article key={id} className={`card ${styles.card}`}>
        <h3>{name}</h3>
        <dl className={styles.details}>
          {fields.map((key) => <div key={key}>
            <dt className="font-semibold">{serviceFields[key]}</dt>
            <dd>{facts[key].text} <Source id={facts[key].source} /></dd>
          </div>)}
        </dl>
        <p><a href={guide}>Read the app guide</a></p>
      </article>)}
    </div>
  </section>;
}

export function Permissions() {
  const [choices, setChoices] = useState<PermissionChoices>({});
  return <section aria-labelledby="ai-permissions">
    <h2 id="ai-permissions">Check an assistant’s permissions</h2>
    <p>Imagine a recipe assistant asking to connect to another app. Compare what it asks for with the job it needs to do.</p>
    <fieldset className={styles.fieldset}>
      <legend className="font-semibold">Permissions shown in the example</legend>
      {(Object.keys(permissionChecks) as Permission[]).map((key) => <div key={key}>
        <label className={styles.label}>{permissionChecks[key][0]}
          <select className={styles.field} aria-describedby={`ai-scope-${key}`} value={choices[key] ?? "unknown"}
            onChange={(event) => setChoices({ ...choices, [key]: event.target.value as PermissionState })}>
            <option value="unknown">Unclear</option>
            <option value="requested">Requested</option>
            <option value="not-shown">Not shown</option>
          </select>
        </label>
        <p id={`ai-scope-${key}`}>{permissionChecks[key][1]}</p>
      </div>)}
    </fieldset>
    <p className="card" role="status">{permissionOutcome(choices)}</p>
    <p><Source id="ico-data-minimisation" /></p>
  </section>;
}
