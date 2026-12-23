"use client";

import { useState } from "react";
import styles from "./BedtimeAgreement.module.css";
import { printPage } from "../lib/files/output";

const SETUPS = {
  unknown: "Not sure yet",
  supervised: "Supervised main YouTube account",
  standard: "Standard YouTube account",
  kids: "YouTube Kids app",
  shared: "Shared tablet, TV or signed-out screen",
};
const DEVICES = { unknown: "Other / not sure", iphone: "iPhone / iPad", android: "Android phone / tablet" };
const CONTROLS = {
  shorts: "Supervised Shorts feed limit",
  autoplay: "Supervised autoplay control",
  kids: "YouTube Kids timer",
  device: "Device time limit",
  quiet: "Device quiet schedule / chat mute",
  fallback: "Agreed stopping cue; setting unavailable or not checked",
};
const SUPERVISED_HELP = "https://support.google.com/youtubekids/answer/13877231?hl=en";

// Calendar arithmetic at UTC noon avoids DST shifts; the chosen date is not an identity field.
export function sevenDayDates(start: string): string[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) return [];
  const date = new Date(`${start}T12:00:00Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== start) return [];
  return Array.from({ length: 8 }, (_, index) => {
    const day = new Date(date);
    day.setUTCDate(day.getUTCDate() + index);
    return day.toISOString().slice(0, 10);
  });
}

export function BedtimeAgreement({ journey, preview = true }: { journey: "shorts" | "bedtime"; preview?: boolean }) {
  const [plan, setPlan] = useState({
    activity: "", watching: "", setup: "unknown" as keyof typeof SETUPS,
    device: "unknown" as keyof typeof DEVICES, control: "fallback" as keyof typeof CONTROLS,
    checked: false, cue: "", child: "", adult: "", essential: "", reply: "",
    essentialChecked: false, start: "", childReview: "Decide together on review day",
    adultReview: "Decide together on review day", easier: "",
  });
  const update = (change: Partial<typeof plan>) => setPlan((previous) => ({ ...previous, ...change }));
  const dates = sevenDayDates(plan.start);
  const available = ["fallback", "device", "quiet",
    ...(plan.setup === "supervised" ? ["shorts", "autoplay"] : []),
    ...(plan.setup === "kids" ? ["kids"] : []),
  ];
  const textField = (key: "activity" | "watching" | "cue" | "child" | "adult" | "essential" | "reply" | "easier", label: string, example: string) => (
    <div className="form-row">
      <label htmlFor={`bed-${key}`}>{label}</label>
      <input id={`bed-${key}`} value={plan[key]} maxLength={240} autoComplete="off"
        placeholder={`Fictional example: ${example}`} onChange={(event) => update({ [key]: event.target.value, ...(key === "essential" ? { essentialChecked: false } : {}), ...(key === "cue" ? { checked: false } : {}) })} />
    </div>
  );
  return <div className={`two-col ${styles.layout}`} style={{ alignItems: "start", minWidth: 0 }}>
    <div className="no-print" style={{ minWidth: 0 }}>
      <h2>{journey === "shorts" ? "Keep the good part of watching" : "Rest while staying reachable"}</h2>
      <p>This adult-led worksheet uses fictional examples. Do not enter names, handles, school, chat messages, health details or real routines. Nothing is saved or sent by this tool. Reloading clears it. Paper and saved PDFs remain on your device; keep or dispose of them carefully on a shared device.</p>
      <fieldset style={{ minWidth: 0 }}>
        <legend>1. What is worth keeping?</legend>
        {textField("watching", "What did they come to watch or do?", "a drawing tutorial or checking tomorrow’s class task")}
        {textField("activity", "What would they like time for?", "drawing, a game with friends or feeling rested")}
      </fieldset>
      <fieldset style={{ minWidth: 0 }}>
        <legend>2. Check the actual screen together</legend>
        <div className="form-row"><label htmlFor="bed-setup">Account or screen setup</label>
          <select aria-describedby="bed-setup-choice" id="bed-setup" value={plan.setup} onChange={(e) => update({ setup: e.target.value as typeof plan.setup, control: "fallback", checked: false, essentialChecked: false })}>
            {Object.entries(SETUPS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <div className="form-row"><label htmlFor="bed-device">Device used for this plan</label>
          <select aria-describedby="bed-device-choice" id="bed-device" value={plan.device} onChange={(e) => update({ device: e.target.value as typeof plan.device, checked: false, essentialChecked: false })}>
            {Object.entries(DEVICES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <p id="bed-setup-choice">Selected setup: {SETUPS[plan.setup]}.</p>
        <p id="bed-device-choice">Selected device: {DEVICES[plan.device]}.</p>
        <p>Check the signed-in profile on the viewing device; do not type its details here. Age, region, app version and supervision affect availability. A shared TV may use a different account.</p>
        {plan.setup === "supervised" && <p><a href={SUPERVISED_HELP}>Official supervised YouTube instructions</a>: in the linked parent account, open Settings → Family Center → the child’s account → Time management → daily Shorts feed limit. Check the options on your screen. For autoplay, return to the child’s profile and switch Disable autoplay and autoscroll on. It does not set a Shorts time limit.</p>}
        {plan.setup === "kids" && <p><a href="https://support.google.com/youtubekids/answer/6130558?hl=en">Official YouTube Kids timer instructions</a>: open Settings, complete the adult check, choose Set Timer and start it. This limits a Kids session; it is not the main YouTube Shorts control.</p>}
        {(plan.setup === "standard" || plan.setup === "shared" || plan.setup === "unknown") && <p>A supervised Shorts setting is not confirmed for this setup. Use a device control if supported, or agree an ending and a timer together. Do not treat a reminder as a lock.</p>}
        <p>Device limits cover an app or device rather than just Shorts. Use the existing <a href="/library/platforms/apple-screen-time">Apple Screen Time</a> or <a href="/library/platforms/google-family-link">Family Link</a> guide and confirm the setting on the actual device.</p>
        <p>For night notifications, mute the class chat or use a quiet schedule with exceptions. Keep needed functions available; avoid switching off the whole phone when it is needed.</p>
        {plan.device === "iphone" && <p><a href="https://support.apple.com/en-gb/guide/iphone/iph21d43af5b/ios">Official iPhone Focus instructions</a>: Settings → Focus → choose a Focus, then review People, calls and Apps. Check exceptions and scheduled times.</p>}
        {plan.device === "android" && <p><a href="https://support.google.com/android/answer/9069335?hl=en">Official Android quiet-mode instructions</a>: Settings → Modes → Do Not Disturb (menus vary), then review notification filters for people, apps and alarms.</p>}
        {plan.device === "unknown" && <p>No device instructions are confirmed for this screen. Open the maker’s official help or use the agreed cue. Keep essential access unchanged until someone can check it with you.</p>}
        <div className="form-row"><label htmlFor="bed-control">One change to try</label>
          <select aria-describedby="bed-control-choice" id="bed-control" value={plan.control} onChange={(e) => update({ control: e.target.value as typeof plan.control, checked: false, essentialChecked: false })}>
            {Object.entries(CONTROLS).filter(([key]) => available.includes(key)).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </div>
        <p id="bed-control-choice">Selected change: {CONTROLS[plan.control]}.</p>
        <label><input type="checkbox" style={{ width: "auto" }} checked={plan.checked} onChange={(e) => update({ checked: e.target.checked })} /> We tried the chosen setting or cue on this screen and checked what happens.</label>
        <p className="fine">Official help consulted 3 December 2026. This is guidance, not an automatic settings check. If the menu differs, choose the fallback and agree a stopping cue below.</p>
      </fieldset>
      <fieldset style={{ minWidth: 0 }}>
        <legend>3. Agree the school-night plan</legend>
        {textField("cue", "School-night stopping cue and time", "at the agreed 8 pm timer, finish this video and put the screen down")}
        {textField("child", "Young person’s commitment", "pause the feed at the cue and ask for help if stopping feels hard")}
        {textField("adult", "Adult’s reciprocal commitment", "put my own feed away too and listen without blame")}
        {textField("essential", "What must still work, and who can still get through? Use roles only", "a carer’s call, the morning alarm and needed accessibility tools")}
        {textField("reply", "When can a chat reply wait until?", "after breakfast; let friends know we reply then")}
        <p>Before relying on a quiet schedule, test an ordinary call from the intended allowed contact, a chat notification, an alarm and any needed accessibility function with the planned settings active. Check volume, exceptions and the overnight schedule. Do not test by calling emergency services. If anything needed fails or is uncertain, undo that change and use a chat-only mute or a cue that preserves access; get help checking it.</p>
        <label><input type="checkbox" style={{ width: "auto" }} checked={plan.essentialChecked} onChange={(e) => update({ essentialChecked: e.target.checked })} /> We manually checked needed calls, alarms and accessibility functions, or confirmed which do not apply.</label>
        <div className="form-row"><label htmlFor="bed-start">First day of the seven-day trial</label>
          <input id="bed-start" type="date" value={plan.start} onChange={(e) => update({ start: e.target.value })} />
        </div>
      </fieldset>
      <fieldset style={{ minWidth: 0 }}>
        <legend>4. Come back together after seven days</legend>
        <p>Use the printed plan to return on the review date. Either person can ask to revisit it sooner; no punishment for finding a change unhelpful.</p>
        {(["childReview", "adultReview"] as const).map((key) => <div className="form-row" key={key}>
          <label htmlFor={`bed-${key}`}>{key === "childReview" ? "Young person’s review" : "Adult’s review"}</label>
          <select aria-describedby={`bed-${key}-choice`} id={`bed-${key}`} value={plan[key]} onChange={(e) => update({ [key]: e.target.value })}>
            {["Decide together on review day", "Keep", "Change", "Drop"].map((value) => <option key={value}>{value}</option>)}
          </select>
          <p id={`bed-${key}-choice`}>Selected review: {plan[key]}.</p>
        </div>)}
        {textField("easier", "What got easier, what activity stayed, and what shall we change?", "we kept drawing time; move the cue a little earlier")}
      </fieldset>
      <p><a href="/library/tools/screen-routine">Use the Screen-Routine Builder</a> to explore a bedtime cue and an exception together. Copy the choice onto this seven-day plan; this worksheet does not save it.</p>
      <p><a href="/library/platforms/youtube">YouTube guide</a> · {preview && <><a href="/library/playbooks/screen-time-sleep">Sleep guide</a> · </>}<a href={preview ? "/library/conversations" : "/library/practice"}>Conversation starters</a></p>
      <button type="button" className="button button-primary" data-kw-print onClick={() => void printPage()}>Print / save seven-day plan as PDF</button>
    </div>
    <article className="agreement-sheet card" style={{ minWidth: 0, overflowWrap: "anywhere" }} aria-labelledby="bed-sheet-title">
      <h2 id="bed-sheet-title">Our seven-day evening agreement</h2>
      <p>A small experiment we can keep, change or drop together.</p>
      <dl>
        <dt>What we came for</dt><dd>{plan.watching || "Agree together: __________________"}</dd>
        <dt>Activity worth keeping</dt><dd>{plan.activity || "Agree together: __________________"}</dd>
        <dt>Setup</dt><dd>{SETUPS[plan.setup]} · {DEVICES[plan.device]}</dd>
        <dt>Change to try</dt><dd>{CONTROLS[plan.control]}{plan.control === "fallback" ? null : <> — {plan.checked ? "manually tried by us" : "not checked; use the agreed cue until verified"}</>}</dd>
        <dt>School-night stopping cue</dt><dd>{plan.cue || "Agree a time and ending: __________________"}</dd>
        <dt>Young person will</dt><dd>{plan.child || "Agree together: __________________"}</dd>
        <dt>Adult will</dt><dd>{plan.adult || "Agree together: __________________"}</dd>
        <dt>Essential access and reachable contact roles</dt><dd>{plan.essential || "Confirm needed calls, alarms and accessibility: __________________"}</dd>
        <dt>Manual essential-function check</dt><dd>{plan.essentialChecked ? "Recorded by us; recheck after settings change" : "Not verified. Keep essential access unchanged; undo any change that interferes."}</dd>
        <dt>A reply can wait until</dt><dd>{plan.reply || "Agree together: __________________"}</dd>
      </dl>
      {dates.length ? <><p>Trial: {dates[0]} to {dates[6]}. Review together: {dates[7]}.</p>
        <ol>{dates.slice(0, 7).map((day) => <li key={day}>{day} — What helped? __________________</li>)}</ol></>
        : <p>Choose a valid start date before relying on this plan. Day 1: __________ Review after day 7: __________</p>}
      <h3>At the seven-day review</h3>
      <p>Young person: {plan.childReview}. Adult: {plan.adultReview}.</p>
      <p>What got easier? What useful activity did we keep? What changes next?</p>
      <p>{plan.easier || "________________________________________________"}</p>
      <p>Either person can keep, change or drop the experiment. Agree the next step and next review date: __________</p>
      <p className="fine">Not monitoring or a guarantee of outcomes. This tool changes no settings. Keep paper/PDF copies private. For something happening now, use <a href="/emergency">official help</a>.</p>
    </article>
  </div>;
}
