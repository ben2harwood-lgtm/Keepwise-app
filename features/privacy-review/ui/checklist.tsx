"use client";

import React, { useId, useMemo, useState } from "react";
import { sliceReaders } from "../../_shell/generated-state";
import { SLICE, readHouseholdMap, type StoredMap } from "../../../lib/household/state";
import { useMember } from "../../../lib/member/browser";
import type { MemberSchema } from "../../../lib/member/types";
import { memberButton } from "../../../lib/member/ui";
import { ResultCard } from "../../_kit/result";
import {
  checklistFromChoices, checklistFromMap, commonChoices, markStep, nextStep, stepMarks, toggleChoice,
  type ChecklistSection, type Marks,
} from "../plan";
import styles from "./privacy.module.css";
import { printPage } from "../../../lib/files/output";
import { PLAN_SAFETY } from "../../../lib/household/plan-safety-copy";
import SharingPractice from "./sharing-practice";

/** Reads the saved household map, if any. Never writes it. */
export function readMapFrom(state: ReturnType<typeof useMember>["state"]): StoredMap | null {
  if (state.version !== 2 || state.slices[SLICE] === undefined) return null;
  return readHouseholdMap(state.slices[SLICE]);
}

const external = (href: string) => href.startsWith("https://");
/**
 * Scrolls to a step and puts the focus on it without changing the address, so no person, app or step is left in the
 * history or a copied link (Astra roll-96 Q07 J01-9).
 */
function goTo(target: string) {
  const step = document.getElementById(target);
  if (!step) return;
  if (!step.hasAttribute("tabindex")) step.setAttribute("tabindex", "-1");
  step.scrollIntoView({ block: "start" });
  step.focus({ preventScroll: true });
}
const anchor = (base: string, key: string) => `${base}-${key.replace(/[^a-z0-9-]/gi, "-")}`;

export function PrivacyChecklist({ baseSchema }: { baseSchema: MemberSchema }) {
  const schema = useMemo(() => ({ ...baseSchema, sliceReaders }), [baseSchema]);
  const { state, ready, readError } = useMember(schema);
  const map = ready ? readMapFrom(state) : null;
  const unreadable = readError || (state.version === 2 && state.slices[SLICE] !== undefined && !map);
  return <ChecklistView ready={ready} map={map} unreadable={ready && unreadable} />;
}

/** The checklist itself, separate from storage so it can be rendered with or without a map in tests. */
export function ChecklistView({ ready, map, unreadable = false }: { ready: boolean; map: StoredMap | null; unreadable?: boolean }) {
  const id = useId();
  const [chosen, setChosen] = useState<string[]>([]);
  const [marks, setMarks] = useState<Marks>({});
  const sections: ChecklistSection[] = useMemo(() => map ? checklistFromMap(map) : checklistFromChoices(chosen), [map, chosen]);
  const progress = nextStep(marks, sections);

  return <>
    <p><strong>Your family’s privacy checklist.</strong> Work through it on your family’s own accounts and devices, starting with each child’s apps.</p>
    <p>A mark records your choice only: it changes no setting, and removal may not happen.</p>
    {/* Shared abuse question, word for word (shared-words.md item 1): these steps change contact and location
        settings, which someone controlling the household could notice. CLM-422-506. */}
    <p>{PLAN_SAFETY.watched}</p>
    <p>Your marks stay on this page only. KeepWise doesn’t save or send your marks. Your browser may keep a record of pages you visit. To keep them, print or save as PDF. Anyone who can use the printer, the file or shared storage may see the copy.</p>

    {!ready && <p aria-busy="true">Checking this browser for your household map…</p>}
    {ready && map && <p className="no-print">From your household map: each child first, then the adults, then connected devices. <a href="/library/household">Change who is on the map</a></p>}
    {ready && !map && <div className={styles.selection + " no-print"}>
      {unreadable
        ? <p>Your household map could not be read here, so this checklist starts without it. <a href="/library/household">Open your household map</a></p>
        : <p>No household map is saved in this browser. <a href="/library/household">Make a household map</a> for a checklist for each person.</p>}
      <fieldset className={styles.choices}>
        <legend>Which apps and devices does your family use?</legend>
        <div className={styles.grid}>
          {commonChoices.map((choice, index) => <label key={choice.id} className={styles.option}>
            <input type="checkbox" id={index === 0 ? `${id}-first-choice` : undefined} checked={chosen.includes(choice.id)} onChange={() => setChosen((current) => toggleChoice(current, choice.id))} /> {choice.label}
          </label>)}
        </div>
      </fieldset>
    </div>}

    {sections.map((section) => <section key={section.id} className={styles.person} aria-labelledby={`${id}-${section.id}`}>
      <h2 id={`${id}-${section.id}`} tabIndex={-1}>{section.heading}</h2>
      {section.items.length === 0 && <p>There are no checklist steps here for this person’s recorded apps or devices yet. <a href="/library/household">Add their apps and devices on the household map</a></p>}
      {section.items.map((entry) => <article key={entry.key} className={styles.guide} aria-labelledby={anchor(id, entry.key)}>
        <h3 id={anchor(id, entry.key)}>{entry.check.title}</h3>
        <ol className={styles.steps}>
          {entry.steps.map((step) => {
            const key = `${entry.key}/${step.id}`;
            return <li key={key} className={styles.task} id={anchor(id, key)}>
              <fieldset className={styles.step}>
                <legend>{step.title}</legend>
                <p>{step.instruction}</p>
                <div className={styles.marks}>
                  {stepMarks.map((mark) => <label key={mark.id} className={styles.option}>
                    <input type="radio" name={anchor(id, key)} checked={marks[key] === mark.id}
                      onChange={() => setMarks((current) => markStep(current, sections, key, mark.id))} /> {mark.label}
                  </label>)}
                </div>
              </fieldset>
            </li>;
          })}
        </ol>
        <p className="no-print">{external(entry.check.guide)
          ? <a href={entry.check.guide} target="_blank" rel="noreferrer" aria-describedby={anchor(id, entry.key)}>The maker’s help page (opens a new tab)</a>
          : <a href={entry.check.guide} aria-describedby={anchor(id, entry.key)}>Full guide</a>}</p>
      </article>)}
    </section>)}

    {sections.length > 0 && <p>Settings and menus move. If your screen differs, follow the full guide or the app’s own help.</p>}

    {sections.length > 0 && <ResultCard
      title="Your review plan"
      examined="The checklist choices made on this page."
      observations={progress.done.map((entry) => ({ id: entry.key, mode: "self-reported", text: `${entry.step.title} · ${entry.check.title} · ${entry.section.heading}` }))}
      unknown="The underlying settings, provider access and outcomes are unknown to this tool. Removal may not happen. For removal requests, check the original page and the search result separately."
      next={<>
        <p>{progress.done.length} of {progress.total} steps marked done.</p>
        {progress.next
          ? <p><strong>Next step:</strong> {progress.next.step.title} · {progress.next.check.title} · {progress.next.section.heading}. <button type="button" className={`no-print ${styles.goTo}`} onClick={() => goTo(anchor(id, progress.next!.key))}>Go to this step</button></p>
          : progress.later.length ? <p>Every step is marked. Come back to the steps you marked Not now.</p>
          : <p>Keep your review plan if you want a reminder.</p>}
        {progress.later.length > 0 && <>
          <p>Marked Not now:</p>
          <ul className={styles.remaining}>
            {progress.later.map((entry) => <li key={entry.key}>{entry.step.title} · {entry.check.title} · {entry.section.heading}</li>)}
          </ul>
        </>}
      </>}
      repeat="Review again after changing a device, account or app version."
      actions={<div className={styles.actions + " no-print"}>
        <button type="button" className="button button-primary" style={memberButton} data-kw-print onClick={() => void printPage()}>
          Print or save as PDF
        </button>
        <button type="button" className="button button-secondary" style={memberButton} onClick={() => {
          setMarks({});
          setChosen([]);
          document.getElementById(map ? `${id}-${sections[0]?.id}` : `${id}-first-choice`)?.focus();
        }}>
          Clear this review
        </button>
      </div>}
    />}
    <SharingPractice />
  </>;
}
