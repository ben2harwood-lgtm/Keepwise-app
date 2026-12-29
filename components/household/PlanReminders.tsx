"use client";
/**
 * The adult's choice to turn plan reminders on or off (Astra A08 J06-4, J06-10), under Download and restore on the
 * household page. Off by default: nothing for reminders is stored until this is pressed. It says what is kept, where,
 * for how long, and how to turn it off and clear it. Turning off removes the records and the cookie, and says so when
 * the cookie couldn't go (J06-7). Shown only while reminders can be offered (lib/household/reminders-open.ts).
 * Every write holds the household lock, so a save, restore or clear in another tab goes first or after, never between.
 */
import React, { useEffect, useState } from "react";
import { MEMBER_CHANGE_EVENT, withHouseholdLock } from "../../lib/member/browser";
import type { MemberSchema } from "../../lib/member/types";
import { checkMember } from "../../lib/household/browser-privacy";
import { remindersAvailable } from "../../lib/household/reminders-open";
import { todayLocal } from "../../lib/first-phone/progress";
import { REMINDERS_EVENT, askToKeepStorage, dropMarkerHeld, dropRecordsHeld, forgetCookie, notifyReminders, remindersOn,
  setCookie, turnOnHeld } from "../../lib/household/storage-keep";
import { REMINDER_WORDS as W } from "../../lib/household/reminder-words";
import { planSaved } from "./StorageNotice";

function ownerNow(): string | null {
  try { return checkMember()?.owner ?? null; } catch { return null; }
}

export function PlanReminders({ schema, markKept, forgetKept }: {
  schema: MemberSchema; markKept: (seconds?: number) => Promise<boolean>; forgetKept: () => Promise<boolean>;
}) {
  const [on, setOn] = useState(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    const read = () => { const who = ownerNow(); setReady(who !== null); setOn(remindersOn(who)); };
    read();
    for (const name of [MEMBER_CHANGE_EVENT, REMINDERS_EVENT, "storage"]) window.addEventListener(name, read);
    return () => { for (const name of [MEMBER_CHANGE_EVENT, REMINDERS_EVENT, "storage"]) window.removeEventListener(name, read); };
  }, []);
  if (!remindersAvailable()) return null;

  async function turnOn() {
    const who = ownerNow();
    if (!who) { setMessage(W.failed); return; }
    setBusy(true);
    setMessage("");
    try {
      // The choice and, beside saved choices, the marker: one step, checked and written with the lock held.
      const done = await withHouseholdLock(() => turnOnHeld(who, todayLocal(), planSaved(schema) === true));
      if (!done) { setMessage(W.failed); return; }
      askToKeepStorage();
      // The cookie only once there are saved choices. If it can't be set now, the notes try again on the next change.
      if (planSaved(schema) === true) await setCookie(markKept, true, forgetKept);
      setOn(remindersOn(who));
      notifyReminders();
    } catch { setMessage(W.failed); }
    finally { setBusy(false); }
  }
  async function turnOff() {
    const who = ownerNow();
    setBusy(true);
    setMessage("");
    try {
      // Turning off needs no sign-in: whoever uses this browser may always remove what is kept here.
      await withHouseholdLock(() => dropRecordsHeld());
      const gone = await forgetCookie(forgetKept);
      // The marker goes only once the cookie has, or a later visit would read the cookie as lost choices.
      if (gone) await withHouseholdLock(() => dropMarkerHeld(who, planSaved(schema)));
      setOn(remindersOn(who));
      setMessage(gone ? W.offDone : W.cookieLeft);
      notifyReminders();
    } catch { setMessage(W.failed); }
    finally { setBusy(false); }
  }
  return <div data-plan-reminders>
    <h3>{W.title}</h3>
    <p><strong>{on ? W.stateOn : W.stateOff}</strong></p>
    <p>{W.what}</p>
    <p>{W.browser}</p>
    <p>{W.cookie}</p>
    <p>{W.howLong}</p>
    <p>{W.offWays}</p>
    {on
      ? <button type="button" className="button button-secondary" disabled={busy} onClick={() => { void turnOff(); }}>{W.stop}</button>
      : <button type="button" className="button button-secondary" disabled={busy || !ready} onClick={() => { void turnOn(); }}>{W.start}</button>}
    <p role="status" aria-live="polite">{message}</p>
  </div>;
}
