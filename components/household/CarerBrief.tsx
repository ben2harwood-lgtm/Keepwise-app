"use client";
/**
 * The carer brief and the shared rules for both homes (wave 3, w3-homes): one-page views made from the household map,
 * on screen or printed on their own. Fixed choices only: no names, numbers, addresses or the code word itself.
 * Adults write names and numbers on the printout by hand. Printing sends nothing to anyone.
 */
import NextLink from "next/link";
import React, { useEffect, useRef } from "react";
import { approved } from "../../lib/household/copy";
import { NIGHT_WORDS, carerBrief, sharedRules } from "../../lib/household/carer";
import { NIGHTS } from "../../lib/household/routine";
import type { HouseholdMap } from "../../lib/household/state";
import { servedPath } from "../../lib/release";
import { spokenTime } from "./HouseholdGlance";
import { useViewer } from "./viewer";
import { printPage } from "../../lib/files/output";
import styles from "./household.module.css";
import { PrintLabel } from "@/components/files/PrintLabel";

const SHEET_HREF = "/library/tools/caregiver-sheet";

function Controls({ onClose, print }: { onClose: () => void; print: string }) {
  return <div className={`${styles.row} ${styles.noPrint}`}>
    <button type="button" className={`button button-secondary ${styles.button}`} onClick={onClose}>Back to the map</button>
    <button type="button" className={`button button-primary ${styles.button}`} data-kw-print onClick={() => void printPage()}><PrintLabel>{print}</PrintLabel></button>
  </div>;
}

function useFocus() {
  const top = useRef<HTMLHeadingElement>(null);
  useEffect(() => { top.current?.focus(); }, []);
  return top;
}

/** A one-page brief for a babysitter, grandparent or carer, for tonight. */
export function CarerBrief({ map, today, onClose }: { map: HouseholdMap; today: string; onClose: () => void }) {
  const { viewer } = useViewer(map);
  const top = useFocus();
  if (!approved("w3-homes")) return null;
  const brief = carerBrief(map, today, viewer);
  const times = approved("times");
  return <section className={styles.brief} data-carer-brief aria-labelledby="carer-title">
    <Controls onClose={onClose} print="Print the brief" />
    <p className={`${styles.muted} ${styles.noPrint}`}>The brief uses only the choices on your map, so it has no names, phone numbers or code word on it. Add names and numbers by hand once it’s printed.</p>
    <p className={styles.briefKicker}>Carer brief · {NIGHT_WORDS[brief.night]}</p>
    <h2 id="carer-title" ref={top} tabIndex={-1} className={styles.briefTitle}>{brief.children.length > 1
      ? "While you’re looking after the children" : "While you’re looking after our child"}</h2>
    <p className={styles.briefLine}>These are the phone times and places we agreed as a family. You don’t need to look through anyone’s phone or messages.</p>

    <div className={styles.briefPart}>
      <h3 className={styles.h3}>Tonight</h3>
      {times && brief.tonight
        ? <p className={styles.briefBig}>Phones away by {spokenTime(brief.tonight)}.</p>
        : <p className={styles.briefLine}>No phone time is set on our map for tonight. Ask us, or write it here:<span className={styles.briefWrite} aria-hidden="true" /></p>}
      {times && brief.morning && <p className={styles.briefLine}>Phones not before {spokenTime(brief.morning)} tomorrow morning.</p>}
    </div>

    {brief.free.length > 0 && <div className={styles.briefPart}>
      <h3 className={styles.h3}>Phone-free places</h3>
      <ul className={styles.briefList}>{brief.free.map((place) => <li key={place}>{place}</li>)}</ul>
    </div>}

    {brief.children.length > 0 && <div className={styles.briefPart}>
      <h3 className={styles.h3}>{brief.children.length > 1 ? "The children" : "Our child"}</h3>
      <ul className={styles.briefList}>{brief.children.map((child) => <li key={child.id}>
        <strong>{child.label}</strong> · Age {child.age}
        <br />{child.devices.length ? <>Devices: {child.devices.join(", ")}</> : "No devices on our map."}
        {child.charge && <><br />Phone charges overnight in {child.charge}.</>}
      </li>)}</ul>
    </div>}

    <div className={styles.briefPart}>
      <h3 className={styles.h3}>Family code word</h3>
      <p className={styles.briefLine}>{brief.codeWord
        ? "We have a family code word. If a call or message says it’s from us and asks for something unusual, don’t act on it. Stop and call us back on a number written on this sheet."
        : "We haven’t agreed a family code word yet. If a call or message says it’s from us and asks for something unusual, call us back first."}</p>
    </div>

    <div className={styles.briefPart}>
      <h3 className={styles.h3}>Who to ask</h3>
      <dl className={styles.relativeNumbers}>
        {brief.ask.map((label, i) => <div key={i}><dt>{label}</dt><dd><span className="visually-hidden">Write their name and number here</span></dd></div>)}
      </dl>
    </div>

    <p className={styles.briefBig}>If anyone is in immediate danger or badly hurt, call 999 first. If something else feels wrong, stop and call the parent on a number written on this sheet.</p>
    <p className={styles.briefLine}>Call 999 if a child is in immediate danger. Otherwise, if you can’t reach the parent and you’re worried about a child’s safety, or if you suspect abuse, call the police on 101 or contact local children’s social services (in Northern Ireland, the Gateway team at the local Health and Social Care Trust).</p>
    <p className={styles.briefLine}>Don’t open, save, screenshot, copy or forward a nude or sexual image of anyone under 18, even to show us.</p>
    <p className={`${styles.briefLine} ${styles.muted}`}>We’d always rather you called.</p>
  </section>;
}

/** The agreed times and rules that travel with a child who also spends time in another home. */
export function SharedRules({ map, onClose, sheet }: { map: HouseholdMap; onClose: () => void; sheet: [string, string][] }) {
  const { label } = useViewer(map);
  const top = useFocus();
  if (!approved("w3-homes")) return null;
  const rules = sharedRules(map);
  const times = approved("times");
  const sheetHref = servedPath(SHEET_HREF);
  return <section className={styles.brief} data-shared-rules aria-labelledby="homes-title">
    <Controls onClose={onClose} print="Print the list" />
    <p className={styles.briefKicker}>Shared rules for both homes</p>
    <h2 id="homes-title" ref={top} tabIndex={-1} className={styles.briefTitle}>What stays the same in both homes</h2>
    <p className={styles.briefLine}>These are the times and rules on your map. {rules.coParent
      ? "Go through them with the co-parent at handover, so both homes say the same thing."
      : "Go through them with the adult in the other home at handover, so both homes say the same thing."}</p>
    <p className={`${styles.briefLine} ${styles.muted}`}>They are agreements between adults, not a way to check up on a child.</p>

    <div className={styles.briefPart}>
      <h3 className={styles.h3}>Living in both homes</h3>
      <ul className={styles.briefList}>{rules.children.map(({ person, age, charge }) => <li key={person.id}>
        <strong>{label(person)}</strong> · Age {age}
        {charge && <><br />Phone charges overnight in {charge}.</>}
      </li>)}</ul>
    </div>

    {times && <div className={styles.briefPart}>
      <h3 className={styles.h3}>Phone times</h3>
      {rules.times.length || rules.morning ? <ul className={styles.briefList}>
        {rules.times.map(({ night, time }) => <li key={night}>{NIGHTS[night]}: phones away by {spokenTime(time)}</li>)}
        {rules.morning && <li>School mornings: phones not before {spokenTime(rules.morning)}</li>}
      </ul> : <p className={styles.briefLine}>No phone times are agreed on your map yet.</p>}
    </div>}

    <div className={styles.briefPart}>
      <h3 className={styles.h3}>Phone-free places</h3>
      {rules.free.length ? <ul className={styles.briefList}>{rules.free.map((place) => <li key={place}>{place}</li>)}</ul>
        : <p className={styles.briefLine}>No phone-free places are chosen on your map yet.</p>}
    </div>

    <div className={styles.briefPart}>
      <h3 className={styles.h3}>How the adults hand over</h3>
      {sheet.length ? <dl className={styles.briefSheet}>
        {sheet.map(([question, answer]) => <div key={question}><dt>{question}</dt><dd>{answer}</dd></div>)}
      </dl> : <p className={styles.briefLine}>Choose how the adults hand over, handle requests and settle differences on the caregiver sheet.</p>}
      {sheetHref && <p className={`${styles.briefLine} ${styles.noPrint}`}><NextLink href={sheetHref}>{sheet.length
        ? "Change the caregiver and two-home sheet" : "Fill in the caregiver and two-home sheet"}</NextLink></p>}
    </div>

    <p className={`${styles.briefLine} ${styles.muted}`}>Printing this sends nothing to anyone.</p>
  </section>;
}
