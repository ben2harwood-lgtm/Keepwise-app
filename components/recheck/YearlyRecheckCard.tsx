"use client";
/**
 * KW-RECHECK: the yearly re-check card on the household page (dark, lib/recheck/flag.ts). Worked out in this browser
 * from the household map; the only thing it can send is the adult's own email choice, when they press Save or Stop.
 */
import React, { useEffect, useMemo, useState, useTransition } from "react";
import { sliceReaders } from "../../features/_shell/generated-state";
import { todayLocal } from "../../lib/first-phone/progress";
import { useMember } from "../../lib/member/browser";
import type { MemberSchema } from "../../lib/member/types";
import { MARKS_SLICE, SLICE, joinHousehold, readHouseholdMap, readHouseholdMarks, type HouseholdMap } from "../../lib/household/state";
import { setRecheckEmail, type RecheckEmailResult } from "../../lib/recheck/actions";
import { loadRecheck, RECHECK_KEY, saveRecheck } from "../../lib/recheck/browser";
import { buildBundle, type ChangedPage } from "../../lib/recheck/bundle";
import { RECHECK_COPY as C } from "../../lib/recheck/copy";
import { finishRecheck, recheckState, setStopped, type RecheckRecord } from "../../lib/recheck/schedule";
import { formatDay } from "../household/parts";
import { Fold } from "../household/Fold";
import styles from "./recheck.module.css";
import type { RecheckEmail } from "../../lib/recheck/load";
import { DUE_NOW } from "../../lib/household/fold-words";


export function YearlyRecheckCard({ baseSchema, changed, email, folded = false }: { baseSchema: MemberSchema; changed: ChangedPage[]; email: RecheckEmail | null;
  /** On the household page the re-check is its own closed section (22 Dec). */
  folded?: boolean }) {
  const schema = useMemo(() => ({ ...baseSchema, sliceReaders }), [baseSchema]);
  const { state, ready } = useMember(schema);
  const [record, setRecord] = useState<RecheckRecord | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [note, setNote] = useState("");
  const [emailOn, setEmailOn] = useState(email?.on ?? false);
  const [emailNote, setEmailNote] = useState("");
  const [pending, start] = useTransition();
  useEffect(() => {
    function onStorage(event: StorageEvent) {
      if (event.key !== RECHECK_KEY && event.key !== null) return;
      setRecord(loadRecheck());
      setNote("");
    }
    window.addEventListener("storage", onStorage);
    setRecord(loadRecheck());
    setLoaded(true);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const slices = state.version === 2 ? state.slices : {};
  const stored = slices[SLICE] === undefined ? null : readHouseholdMap(slices[SLICE]);
  const map = stored && joinHousehold(stored, slices[MARKS_SLICE] === undefined ? null : readHouseholdMarks(slices[MARKS_SLICE]));
  // The household was cleared from this browser: the re-check record goes with it.
  useEffect(() => { if (ready && loaded && !map && record) { saveRecheck(null); setRecord(null); } }, [ready, loaded, map, record]);
  if (!ready || !loaded || !map) return null;

  const today = todayLocal();
  function keep(next: RecheckRecord, done: string) {
    if (saveRecheck(next)) { setRecord(next); setNote(done); } else setNote("This browser couldn’t save that. Nothing was changed.");
  }
  function saveEmail(on: boolean) {
    start(async () => {
      let result: RecheckEmailResult = "held";
      try { result = await setRecheckEmail(on); } catch { result = "held"; }
      if (result !== "held") setEmailOn(result === "on");
      setEmailNote(result === "held" ? "We couldn’t save that just now. Nothing has changed." : "Saved.");
    });
  }
  return <RecheckView folded={folded} map={map} record={record} today={today} changed={changed} email={email} emailOn={emailOn} pending={pending}
    note={note} emailNote={emailNote} actions={{
      // Another tab may have written the record before its storage event reaches us.
      done: () => {
        const latest = loadRecheck();
        if (!recheckState(map, latest, today).due) {
          setRecord(latest);
          setNote("");
          return;
        }
        keep(finishRecheck(map, latest, today), "Marked done by you.");
      },
      stop: () => { keep(setStopped(loadRecheck(), true), ""); saveEmail(false); },
      resume: () => keep(setStopped(loadRecheck(), false), ""),
      toggleEmail: setEmailOn,
      saveEmail: () => saveEmail(emailOn),
    }} />;
}

export interface RecheckViewProps {
  map: HouseholdMap; record: RecheckRecord | null; today: string; changed: readonly ChangedPage[];
  email: RecheckEmail | null; emailOn: boolean; pending: boolean; note: string; emailNote: string;
  actions: { done: () => void; stop: () => void; resume: () => void; toggleEmail: (on: boolean) => void; saveEmail: () => void };
  folded?: boolean;
}

// Browser walk (18 Dec): the site-wide form rules (brand.css) make every label small uppercase and every input full width,
// which turned this one checkbox into a 13px bar over a shouted sentence. Links stand alone in the list, so they get 44px.
const EMAIL_LABEL: React.CSSProperties = { display: "flex", alignItems: "center", gap: "0.5rem", minHeight: 44, textTransform: "none", letterSpacing: "normal", fontSize: "inherit", fontWeight: "normal", cursor: "pointer" };
const TAP: React.CSSProperties = { display: "inline-block", verticalAlign: "top", minHeight: 44 };

/** The card itself, from its inputs only (tested without a browser). */
export function RecheckView({ map, record, today, changed, email, emailOn, pending, note, emailNote, actions, folded = false }: RecheckViewProps) {
  const due = recheckState(map, record, today);
  const next = due.due ? "" : `Next one: ${formatDay(due.waitUntil && due.reasons.length && due.waitUntil < due.nextYearlyOn ? due.waitUntil : due.nextYearlyOn)}.`;
  // A plain function, not a component, so the card's controls keep their state between renders.
  // The same card, or the same contents in a fold whose heading says whether it is due.
  const shell = (children: React.ReactNode) => folded
    ? <Fold id="yearly-recheck-fold" headingId="yearly-recheck" title={C.heading} hint={record?.stopped ? undefined : due.due ? DUE_NOW : next}>{children}</Fold>
    : <section className="card" aria-labelledby="yearly-recheck"><h2 id="yearly-recheck">{C.heading}</h2>{children}</section>;
  // Shown only once the adult is signed in; turning it on needs a working sender, turning it off never does.
  const emailForm = email && (email.available || email.on) && <p>
    <label className={styles.choice} style={EMAIL_LABEL}><input type="checkbox" checked={emailOn} disabled={!email.available && !emailOn} onChange={(e) => actions.toggleEmail(e.target.checked)} /> {C.email}</label>{" "}
    <button type="button" className="button button-secondary" disabled={pending} onClick={actions.saveEmail}>Save</button>
    <span role="status" aria-live="polite"> {emailNote}</span>
  </p>;
  const status = <p role="status" aria-live="polite">{note}</p>;

  if (record?.stopped) return shell(<>
    <p>{C.stopped}</p>
    <button type="button" className="button button-secondary" onClick={actions.resume}>Turn them back on</button>
    {emailForm}{status}
  </>);

  if (!due.due) return shell(<>
    <p>{next}</p>
    {emailForm}{status}
  </>);

  const bundle = buildBundle(map, today, changed);
  return shell(<>
    <p>{C.intro}</p>
    <ol>
      <li><a href={bundle.phoneCheck} style={TAP}>{C.phoneCheck}</a></li>
      <li><a href={bundle.plan.href} style={TAP}>{C.plan}</a> Next check-in: {formatDay(bundle.plan.checkInDueOn)}.
        {bundle.plan.bandsToConfirm > 0 && ` Age bands to confirm: ${bundle.plan.bandsToConfirm}.`}</li>
      <li>{bundle.changed.length ? <>{C.changed}<ul>
        {bundle.changed.map((page) => <li key={page.path}><a href={page.path} style={TAP}>{page.title}</a></li>)}
      </ul></> : C.noneChanged}</li>
      <li><a href={bundle.agreement} style={TAP}>{C.agreement}</a></li>
    </ol>
    <p>{C.privacy}</p>
    <p>
      <button type="button" className="button" onClick={actions.done}>Done for this year</button>{" "}
      <button type="button" className="button button-secondary" onClick={actions.stop}>Stop these reminders</button>
    </p>
    {emailForm}{status}
  </>);
}
