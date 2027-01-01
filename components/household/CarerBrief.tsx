"use client";
/**
 * The carer brief (wave 3, w3-carer) and the shared rules for both homes (w3-two-homes): one-page views made from the household map,
 * on screen or printed on their own. Fixed choices only: no names, numbers, addresses or the code word itself.
 * Adults write names and numbers on the printout by hand. The print itself goes wherever the adult's printer sends it.
 */
import NextLink from "next/link";
import React, { useEffect, useRef, useState } from "react";
import { approved } from "../../lib/household/copy";
import { urgentLine } from "../../lib/safety/line-fixes";
import { NIGHT_WORDS, carerBrief, defaultPicks, sharedRules } from "../../lib/household/carer";
import { NIGHTS } from "../../lib/household/routine";
import type { HouseholdMap, PersonId } from "../../lib/household/state";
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

/**
 * The brief's safety lines (Astra B04, 26 Dec; group carer-safety, which w3-carer needs). 999 comes first, before any
 * routine; the 101, children's services and picture lines are the shared words (emergency-pages chosen words, 26 Dec).
 */
/**
 * Where the phone stays overnight: London Fire Brigade advises against charging overnight, so the sheet never says the
 * phone charges there (Astra J02-41, R39 J01-3, R40 J01-10). Both sheets show only once carer-safety is open, and its
 * CLM-422-320 holds these words ("Phone stays overnight in"), so there is no closed fallback to the charging words.
 */
export function overnightLine(place: string): string {
  return `Phone stays overnight in ${place}.`;
}

/** The Northern Ireland number in CARER_SAFETY.night: the only link in that line (shared words, item 4). */
export const NI_101 = "028 9065 0222";

export const CARER_SAFETY = {
  /**
   * One 999 line, first on the sheet (Astra B46, B47): Astra B04 J04's words (CLM-422-311). Unlike Ben's signed
   * CLM-421-001 it covers a babysitter's most common case, someone seriously hurt or ill, and says to give the address.
   */
  /** Ben's signed 999 line (CLM-421-001) leads, as the shared words say; Astra's line follows "as well" (review, 27 Dec). */
  signed: urgentLine(),
  first: "Call 999 now if anyone is in immediate danger, a crime is happening now, or someone is seriously hurt or dangerously ill. Tell them where you are. Follow their instructions.",
  emergency: "Emergency",
  childline: "If you’re under 19, you can call Childline free, any time, on 0800 1111, or chat at childline.org.uk.",
  picksHeading: "Who goes on the sheet",
  picks: "Tick only the adults the carer can contact tonight, and the children they’re looking after. Your ticks aren’t saved.",
  blankRows: ["Call first", "Backup adult, if available"],
  callsHeading: "Unexpected calls and messages",
  calls: "If someone may be in immediate danger, call 999 yourself. For any other unusual request, hang up or stop replying. Don’t send money or give out details. If the suspicious caller rang your landline, use a different phone line. If you can't, wait at least 15 minutes, then ring someone else whose voice you know, not the person the caller said they were, to check the line is clear. Never wait to call 999. Check with an adult you trust using a number you already know is theirs.",
  tells: "If a child tells you something worrying, listen. Say ‘You did the right thing telling me. It isn’t your fault. I need to tell someone who can help.’ Don’t promise to keep it secret. Don’t contact anyone who may be involved. Get help straight away, even if you can reach a parent.",
  /**
   * Astra roll-14 Q07 J01-1: shared item 0, after the medical 999 line. Astra R40 J01-9: the 999 line here matches the sheet's first line, so a crime happening now is never sent to 101. Then
   * the paper form of the shared Northern Ireland 101 line, word for word (shared-words.md item 4; R39 J01-2, W3.13).
   */
  night: "If someone is seriously hurt or dangerously ill, call 999 now. Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now, or a serious crime is about to happen or has just happened. If it isn't an emergency, call the police on 101 now. Don’t wait for a helpline to open. You can also contact children’s social services where the child lives. In Northern Ireland, that’s the Gateway team in office hours, and the Regional Emergency Social Work Service on 0800 197 9995 at other times. In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 wherever this sheet says 101.",
  /** The heading when no child is ticked for tonight (Astra R40 J01-15). */
  noChildTitle: "Tonight’s carer brief",
  picture: "Don’t open, save, screenshot, copy, download or forward a nude or sexual image or video of an under-18, and don’t ask a child to show or resend it.",
  already: "If you already have it, in a message or on your device, ask the police straight away what to do with it, and don’t keep it longer than they tell you to.",
  privacy: "The brief leaves out personal names, personal phone numbers and the code word. Check what it shows before printing. Keep it private and collect it afterwards.",
  contacts: "Before you leave, agree who the carer can contact and how. Check they know where they are in case they need 999.",
  noDevices: "No devices listed for this child.",
  printer: "Choose a printer you trust. Check who can see the printout or any saved copy.",
  intro: "These are the phone rules shown on our map.",
  noTime: "Tonight’s phone time isn’t shown here. Check it with the adult before they leave.",
  morning: "If tomorrow is a school day, phones stay away until",
} as const;

/** The brief's heading for the number of children ticked for tonight. */
export function briefTitle(children: number): string {
  if (children === 0) return CARER_SAFETY.noChildTitle;
  return children > 1 ? "While you’re looking after the children" : "While you’re looking after our child";
}

/** The child-safety line, with only the Northern Ireland number as a link (shared words, item 4). */
function NightLine() {
  const [before, after] = CARER_SAFETY.night.split(NI_101);
  return <p className={styles.briefLine} data-carer-night>{before}<a href="tel:+442890650222">{NI_101}</a>{after}</p>;
}

const briefDay = (day: string) => new Date(day + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/** A brief for a babysitter, grandparent or carer, for tonight. */
export function CarerBrief({ map, today, onClose }: { map: HouseholdMap; today: string; onClose: () => void }) {
  const { viewer } = useViewer(map);
  const top = useFocus();
  const brief = carerBrief(map, today, viewer);
  // Who goes on tonight's sheet: on screen only, never saved or printed (Astra B46 J13-B4/B5, B47 J14-B6).
  const [picked, setPicked] = useState<PersonId[]>(() => defaultPicks(brief));
  if (!approved("w3-carer") || !approved("carer-safety")) return null;
  const toggle = (id: PersonId) => setPicked((now) => now.includes(id) ? now.filter((p) => p !== id) : [...now, id]);
  const adults = brief.adults.filter((a) => picked.includes(a.id));
  const children = brief.children.filter((c) => picked.includes(c.id));
  const pick = ({ id, label }: { id: PersonId; label: string }) => <label key={id} className={styles.briefPick}>
    <input type="checkbox" checked={picked.includes(id)} onChange={() => toggle(id)} /> {label}
  </label>;
  // A saved time shows only with its wording (group times); otherwise the brief says it isn't shown, never "not set".
  const times = approved("times");
  return <section className={styles.brief} data-carer-brief aria-labelledby="carer-title">
    <Controls onClose={onClose} print="Print the brief" />
    <p className={`${styles.muted} ${styles.noPrint}`}>{CARER_SAFETY.privacy} Add names and numbers by hand once it’s printed.</p>
    <p className={`${styles.muted} ${styles.noPrint}`}>{CARER_SAFETY.contacts}</p>
    <p className={`${styles.muted} ${styles.noPrint}`}>{CARER_SAFETY.printer}</p>
    <fieldset className={`${styles.briefPicks} ${styles.noPrint}`} data-carer-picks>
      <legend className={styles.h3}>{CARER_SAFETY.picksHeading}</legend>
      <p className={styles.briefLine}>{CARER_SAFETY.picks}</p>
      {brief.adults.map(pick)}
      {brief.children.map(pick)}
    </fieldset>
    <p className={styles.briefKicker}>Carer brief · {NIGHT_WORDS[brief.night]} · {briefDay(today)}</p>
    {/* From the children ticked for tonight, not every child on the map (Astra R40 J01-15). */}
    <h2 id="carer-title" ref={top} tabIndex={-1} className={styles.briefTitle}>{briefTitle(children.length)}</h2>
    <div className={styles.briefPart} data-carer-emergency>
      <h3 className={styles.h3}>{CARER_SAFETY.emergency}</h3>
      <p className={styles.briefBig} data-carer-signed>{CARER_SAFETY.signed}</p>
      <p className={styles.briefBig} data-carer-first>{CARER_SAFETY.first}</p>
    </div>
    <p className={styles.briefLine}>{CARER_SAFETY.intro} You don’t need to look through anyone’s phone or messages.</p>

    <div className={styles.briefPart}>
      <h3 className={styles.h3}>Tonight</h3>
      {times && brief.tonight
        ? <p className={styles.briefBig}>Phones away by {spokenTime(brief.tonight)}.</p>
        : <p className={styles.briefLine}>{CARER_SAFETY.noTime}</p>}
      {times && brief.morning && <p className={styles.briefLine}>{CARER_SAFETY.morning} {spokenTime(brief.morning)}.</p>}
    </div>

    {brief.free.length > 0 && <div className={styles.briefPart}>
      <h3 className={styles.h3}>Phone-free places</h3>
      <ul className={styles.briefList}>{brief.free.map((place) => <li key={place}>{place}</li>)}</ul>
    </div>}

    {children.length > 0 && <div className={styles.briefPart}>
      <h3 className={styles.h3}>{children.length > 1 ? "The children" : "Our child"}</h3>
      <ul className={styles.briefList}>{children.map((child) => <li key={child.id}>
        <strong>{child.label}</strong> · Age {child.age}
        <br />{child.devices.length ? <>Devices: {child.devices.join(", ")}</> : CARER_SAFETY.noDevices}
        {child.charge && <><br />{overnightLine(child.charge)}</>}
      </li>)}</ul>
    </div>}

    <div className={styles.briefPart}>
      <h3 className={styles.h3}>{CARER_SAFETY.callsHeading}</h3>
      <p className={styles.briefLine}>{CARER_SAFETY.calls}</p>
    </div>

    <div className={styles.briefPart}>
      <h3 className={styles.h3}>Who to ask</h3>
      <dl className={styles.relativeNumbers}>
        {(adults.length ? adults.map((a) => a.label) : CARER_SAFETY.blankRows).map((label, i) => <div key={i}><dt>{label}</dt><dd><span className="visually-hidden">Write their name and number here</span></dd></div>)}
      </dl>
    </div>

    <p className={styles.briefLine}>{CARER_SAFETY.tells}</p>
    <NightLine />
    <p className={styles.briefLine}>{CARER_SAFETY.picture} {CARER_SAFETY.already}</p>
    <p className={styles.briefLine}>{CARER_SAFETY.childline}</p>
  </section>;
}

/**
 * The shared rules for both homes as rules to discuss (Astra B04 J04-9, group two-homes-safety): one adult's map is not
 * an agreement between homes, and a handover may not be a time to talk.
 */
export const TWO_HOMES_SAFETY = {
  heading: "What we could agree across both homes",
  kicker: "Rules to discuss",
  share: "These are the choices on this map. Share them only if you can do that without risk. Follow any arrangements already in place for contact and handovers.",
} as const;

/** The agreed times and rules that travel with a child who also spends time in another home. */
export function SharedRules({ map, onClose, sheet }: { map: HouseholdMap; onClose: () => void; sheet: [string, string][] }) {
  const { label } = useViewer(map);
  const top = useFocus();
  if (!approved("w3-two-homes") || !approved("two-homes-safety") || !approved("carer-safety")) return null;
  const rules = sharedRules(map);
  const times = approved("times");
  const sheetHref = servedPath(SHEET_HREF);
  return <section className={styles.brief} data-shared-rules aria-labelledby="homes-title">
    <Controls onClose={onClose} print="Print the list" />
    <p className={styles.briefKicker}>{TWO_HOMES_SAFETY.kicker}</p>
    <h2 id="homes-title" ref={top} tabIndex={-1} className={styles.briefTitle}>{TWO_HOMES_SAFETY.heading}</h2>
    <p className={styles.briefLine}>{TWO_HOMES_SAFETY.share}</p>
    <p className={`${styles.briefLine} ${styles.muted}`}>These are rules for adults to discuss, not a way to check up on a child.</p>

    <div className={styles.briefPart}>
      <h3 className={styles.h3}>Living in both homes</h3>
      <ul className={styles.briefList}>{rules.children.map(({ person, age, charge }) => <li key={person.id}>
        <strong>{label(person)}</strong> · Age {age}
        {charge && <><br />{overnightLine(charge)}</>}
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

    <p className={`${styles.briefLine} ${styles.muted} ${styles.noPrint}`}>{CARER_SAFETY.printer}</p>
  </section>;
}
