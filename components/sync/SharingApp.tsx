"use client";
/**
 * Share the household plan with other adults (G3-SYNC, docs/sync/G3-SYNC-DESIGN.md).
 * Encrypted in this browser; KeepWise stores only scrambled data it cannot read.
 * Every join needs a person to check a join code. Anyone can leave without asking, and no one is emailed.
 */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import encodeQR from "qr";
import { sliceReaders } from "../../features/_shell/generated-state";
import type { MemberSchema } from "../../lib/member/types";
import {
  SyncProblem, approveDevice, cancelInvites, codeFor, confirmJoin, declineDevice, joinHousehold, leaveHousehold, makeInvite,
  removeDevices, restoreWithCode, setViewer, startHousehold, syncNow, type Member, type SyncStatus,
} from "../../lib/sync/client";
import { RELATIONS } from "../../lib/household/catalogue";
import { isPersonId, type PersonId } from "../../lib/household/state";
import { HelpIfWorried } from "./HelpIfWorried";
import styles from "./sharing.module.css";

const PROBLEMS: Record<string, string> = {
  no_plan: "Make your household plan first, then come back to share it.",
  membership_required: "Starting a shared plan needs a KeepWise membership. You can still join one you’re invited to.",
  sync_invite_invalid: "This invite link has expired or was already used. Ask for a new one.",
  sync_already_member: "This account already shares a household plan. Leave that one first.",
  sync_household_full: "This household is full (6 adults or 12 devices).",
  sync_too_many_invites: "There are already 3 open invites. Cancel them to make a new one.",
  sync_no_recovery: "There is no recovery code for a household on this account.",
  wrong_code: "That recovery code didn’t work. Check each character and try again.",
  request_changed: "That request changed. Nothing was approved. Check the code again.",
  sign_in_required: "Please sign in again.",
  rollback: "The shared plan looked older than the copy here, so nothing was changed. Try again later.",
  key_unverified: "This browser couldn’t check the household’s new key, so it didn’t use it. Ask an adult in the household to remove this device, then join again.",
  not_on_roster: "This device isn’t on the household’s own list of approved devices. Ask an adult to remove it, then join again.",
};
const say = (error: unknown) =>
  PROBLEMS[error instanceof SyncProblem ? error.message : ""] ?? "Sharing couldn’t be reached. Nothing in this browser was changed. Try again in a minute.";

function byAdult(members: Member[]) {
  const groups = new Map<string, Member[]>();
  for (const member of members) groups.set(member.adultId, [...(groups.get(member.adultId) ?? []), member]);
  return [...groups.values()];
}

export function SharingApp({ baseSchema, canStart }: { baseSchema: MemberSchema; canStart: boolean }) {
  const schema = useMemo(() => ({ ...baseSchema, sliceReaders }), [baseSchema]);
  const [status, setStatus] = useState<SyncStatus | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [recovery, setRecovery] = useState(false);
  const [recoveryCode, setRecoveryCode] = useState<string | null>(null);
  const [invite, setInvite] = useState<{ link: string; expires: string } | null>(null);
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [approved, setApproved] = useState<{ adult: string; check: string } | null>(null);

  const refresh = useCallback(async () => {
    try { setStatus(await syncNow(schema)); } catch (error) { setMessage(say(error)); setStatus((s) => s ?? { kind: "off" }); }
  }, [schema]);
  useEffect(() => {
    // The invite token travels in the link’s #fragment, which browsers never send to a server.
    const match = /^#join=([A-Za-z0-9_-]{43})$/.exec(window.location.hash);
    if (match) setToken(match[1]);
    void refresh();
  }, [refresh]);
  useEffect(() => {
    if (status?.kind !== "synced") return;
    const pending = status.members.filter((member) => member.status === "pending");
    void Promise.all(pending.map(async (member) => [member.id, await codeFor(status.household, member)] as const))
      .then((pairs) => setCodes(Object.fromEntries(pairs)));
  }, [status]);

  async function act(work: () => Promise<void>, done?: string) {
    setBusy(true); setMessage("");
    try { await work(); if (done) setMessage(done); await refresh(); }
    catch (error) { setMessage(say(error)); }
    finally { setBusy(false); }
  }

  const button = (primary = false) => `button ${primary ? "button-primary" : "button-secondary"} ${styles.button}`;

  if (status === null) return <div className={styles.root} aria-busy="true"><p className={styles.lede}>Checking sharing on this browser…</p></div>;

  return <div className={styles.root}>
    {status.kind === "off" && <>
      {token ? <section className={styles.glass} aria-labelledby="join-h">
        <h2 id="join-h" className={styles.h2}>Join a shared household plan</h2>
        <ul className={styles.points}>
          <li>You’ll see and update the same household plan as the other adults in it.</li>
          <li>The shared plan will replace any household plan in this browser. <a href="/library/household">Download a copy first</a> if you want to keep yours.</li>
          <li>Nothing is shared until an adult already in the household checks a code with you and says yes.</li>
        </ul>
        <div className={styles.actions}>
          <button type="button" className={button(true)} disabled={busy} onClick={() => act(async () => {
            await joinHousehold(token);
            history.replaceState(null, "", window.location.pathname);
            setToken(null);
          })}>Ask to join</button>
        </div>
      </section> : <section className={styles.glass} aria-labelledby="start-h">
        <h2 id="start-h" className={styles.h2}>Share your household plan with another adult</h2>
        <p className={styles.lede}>A partner, an older relative or another adult who helps run the house can see the plan and tick things off on their own phone.</p>
        <h3 className={styles.h3}>What is shared</h3>
        <ul className={styles.points}>
          <li>The household map and plan only: who’s in the house by role and age band, what they use, and what’s been done.</li>
          <li>Not your courses, tools, practice or first-phone answers. Those stay in this browser.</li>
        </ul>
        <h3 className={styles.h3}>What KeepWise can see</h3>
        <ul className={styles.points}>
          <li>Nothing in the plan. It’s scrambled in this browser with a key that only your household’s devices hold.</li>
          <li>We can see which accounts share a household, how many devices, and when it last changed. Nothing else.</li>
          <li>If every device is lost and there is no recovery code, the plan can’t be read by anyone, including us.</li>
        </ul>
        <label className={styles.check}>
          <input type="checkbox" checked={recovery} onChange={(event) => setRecovery(event.target.checked)} />
          <span>Make a recovery code to print. Anyone who finds it and can sign in to a member’s account could use it, so keep it somewhere only you go.</span>
        </label>
        <div className={styles.actions}>
          <button type="button" className={button(true)} disabled={busy || !canStart} onClick={() => act(async () => {
            const started = await startHousehold(schema, recovery);
            setRecoveryCode(started.recoveryCode);
          }, "Sharing is on. Invite an adult below.")}>Start sharing</button>
        </div>
        {!canStart && <p className={styles.small}>{PROBLEMS.membership_required}</p>}
        <details className={styles.details}>
          <summary>Lost every device? Use a recovery code</summary>
          <RestoreForm busy={busy} onRestore={(code) => act(() => restoreWithCode(code), "This browser is back in your household.")} />
        </details>
      </section>}
    </>}

    {status.kind === "pending" && <section className={styles.glass} aria-labelledby="pending-h">
      <h2 id="pending-h" className={styles.h2}>Waiting for an adult to say yes</h2>
      <p>Ask the adult who invited you to open Household, then Sharing, on their device. They should see these numbers:</p>
      <p className={styles.code} aria-label={`Join code ${status.code}`}>{status.code}</p>
      <p className={styles.small}>Check them together in person, or on a call you start yourself. If they don’t match, don’t go ahead.</p>
      <div className={styles.actions}>
        <button type="button" className={button(true)} disabled={busy} onClick={() => act(async () => undefined)}>Check again</button>
        <button type="button" className={button()} disabled={busy} onClick={() => act(() => leaveHousehold(schema, false, false), "Request cancelled.")}>Cancel my request</button>
      </div>
    </section>}

    {status.kind === "confirm" && <section className={`${styles.glass} ${styles.tinted}`} aria-labelledby="confirm-h">
      <h2 id="confirm-h" className={styles.h2}>You’ve been let in. One last check</h2>
      <p>The adult who said yes should see these numbers on their screen too:</p>
      <p className={styles.code}>{status.check}</p>
      <p className={styles.small}>Only carry on if they match. Nothing from the household is used on this browser until you do.</p>
      <div className={styles.actions}>
        <button type="button" className={button(true)} disabled={busy} onClick={() => act(() => confirmJoin(status.check), "You’re in. The household plan is now on this browser.")}>They match</button>
        <button type="button" className={button()} disabled={busy} onClick={() => act(() => leaveHousehold(schema, false, false), "Stopped. Nothing was shared with this browser.")}>They don’t match</button>
      </div>
    </section>}

    {status.kind === "removed" && <section className={styles.glass} aria-labelledby="removed-h">
      <h2 id="removed-h" className={styles.h2}>This browser no longer shares a household plan</h2>
      <p>Someone in the household removed this device, or it was declined. The plan already here stays in this browser. New changes won’t reach it.</p>
      <div className={styles.actions}>
        <button type="button" className={button(true)} disabled={busy} onClick={() => act(() => leaveHousehold(schema, false, false), "Sharing is off on this browser.")}>OK, turn sharing off here</button>
      </div>
    </section>}

    {status.kind === "synced" && <>
      {recoveryCode && <section className={`${styles.glass} ${styles.tinted}`} aria-labelledby="rc-h">
        <h2 id="rc-h" className={styles.h2}>Your recovery code</h2>
        <p className={styles.code}>{recoveryCode}</p>
        <p>Print it or write it down now. It won’t be shown again. It stops working if anyone is removed from the household; you can make a new one then.</p>
        <div className={`${styles.actions} ${styles.noPrint}`}>
          <button type="button" className={button(true)} onClick={() => window.print()}>Print</button>
          <button type="button" className={button()} onClick={() => setRecoveryCode(null)}>I’ve kept it</button>
        </div>
      </section>}

      {status.notices.length > 0 && <p role="status" className={styles.glass}>
        Another adult changed the same thing at the same time, so their version was kept. Check the plan looks right.
      </p>}

      {status.members.filter((member) => member.status === "pending").map((member) =>
        <section key={member.id} className={`${styles.glass} ${styles.tinted}`} aria-labelledby={`req-${member.id}`}>
          <h2 id={`req-${member.id}`} className={styles.h2}>Someone wants to join</h2>
          <p>{member.adult} asked to join on {member.joined}. Their screen shows a code. Only say yes if it matches this one exactly:</p>
          <p className={styles.code}>{codes[member.id] ?? "…"}</p>
          <p className={styles.small}>Check in person, or on a call you start yourself. A message or email isn’t enough.</p>
          <div className={styles.actions}>
            <button type="button" className={button(true)} disabled={busy || !codes[member.id]} onClick={() => act(async () => {
              setApproved({ adult: member.adult, check: await approveDevice(member) });
            })}>Yes, the numbers match</button>
            <button type="button" className={button()} disabled={busy} onClick={() => act(() => declineDevice(member.id), "Request declined.")}>No, decline</button>
          </div>
        </section>)}

      {approved && <section className={`${styles.glass} ${styles.tinted}`} aria-labelledby="approved-h">
        <h2 id="approved-h" className={styles.h2}>One last check with {approved.adult}</h2>
        <p>Their screen should now show these numbers. If it shows anything else, remove them below and start again.</p>
        <p className={styles.code}>{approved.check}</p>
        <div className={styles.actions}><button type="button" className={button()} onClick={() => setApproved(null)}>They match</button></div>
      </section>}

      <ViewerChoice status={status} busy={busy} onChoose={(viewer) => act(() => setViewer(viewer), "Saved on this device.")} />

      <section className={styles.glass} aria-labelledby="who-h">
        <h2 id="who-h" className={styles.h2}>Who can see this plan</h2>
        <ul className={styles.list}>
          {byAdult(status.members.filter((member) => member.status === "active")).map((devices) => {
            const mine = devices.some((device) => device.mine);
            return <li key={devices[0].adultId}>
              <span>{devices[0].adult}{mine && <span className={styles.tag}>You</span>}
                <span className={`${styles.small} ${styles.muted}`}> · {devices.length === 1 ? "1 device" : `${devices.length} devices`} · since {devices[0].joined}</span></span>
              {!mine && <button type="button" className={button()} disabled={busy} onClick={() => {
                if (window.confirm(`Remove ${devices[0].adult}? They keep what they’ve already seen, but get nothing new.`)) {
                  void act(() => removeDevices(schema, devices.map((device) => device.id)), "Removed. The plan now has a new key.");
                }
              }}>Remove</button>}
            </li>;
          })}
        </ul>
        <div className={styles.actions}>
          <button type="button" className={button(true)} disabled={busy} onClick={() => act(async () => {
            const made = await makeInvite();
            setInvite({ link: `${window.location.origin}/library/household/sharing#join=${made.token}`, expires: made.expires });
          })}>Invite an adult</button>
          <button type="button" className={button()} disabled={busy} onClick={() => act(async () => { await cancelInvites(); setInvite(null); }, "Open invites cancelled.")}>Cancel open invites</button>
        </div>
        {invite && <div>
          <h3 className={styles.h3}>Send this link to one adult</h3>
          <p className={styles.link}>{invite.link}</p>
          <QrCode text={invite.link} />
          <p className={styles.small}>Works once, for 24 hours. The link alone doesn’t let anyone in: you’ll still check a code with them.</p>
        </div>}
      </section>

      <section className={styles.glass} aria-labelledby="leave-h">
        <h2 id="leave-h" className={styles.h2}>Stop sharing</h2>
        <p>You can leave at any time without asking anyone, and nobody is emailed. The other adults will see that you’re no longer on the list.</p>
        <LeaveForm busy={busy} onLeave={(everywhere, clear) => act(() => leaveHousehold(schema, everywhere, clear), "You’ve left. Sharing is off on this browser.")} />
      </section>
    </>}

    <HelpIfWorried />
    <p role="status" aria-live="polite" className={styles.small}>{message}</p>
  </div>;
}

/** Which person on the map this adult is: their own actions then read as “You”. Kept on this device only. */
function ViewerChoice({ status, busy, onChoose }: { status: Extract<SyncStatus, { kind: "synced" }>; busy: boolean; onChoose: (viewer: PersonId | null) => void }) {
  const adults = status.map.people.filter((person) => person.role === "adult" || person.role === "older");
  if (!adults.length) return null;
  return <section className={styles.glass} aria-labelledby="viewer-h">
    <h2 id="viewer-h" className={styles.h2}>Which one is you on the map?</h2>
    <p className={styles.small}>So the plan shows your own steps as yours. This is kept on this device only.</p>
    <label htmlFor="viewer" className={styles.small}>I am</label>
    <select id="viewer" className={styles.input} disabled={busy} value={status.viewer ?? ""}
      onChange={(event) => onChoose(isPersonId(event.target.value) ? event.target.value : null)}>
      <option value="">The person who made the map</option>
      {adults.map((person) => <option key={person.id} value={person.id}>
        {RELATIONS[person.relation ?? (person.role === "older" ? "other-relative" : "other-adult")]} ({person.id.slice(1)})
      </option>)}
    </select>
  </section>;
}

/** Drawn here from the code’s grid, so nothing is fetched. */
function QrCode({ text }: { text: string }) {
  const grid = encodeQR(text, "raw");
  const path = grid.flatMap((row, y) => row.map((on, x) => on ? `M${x} ${y}h1v1h-1z` : "")).join("");
  return <svg className={styles.qr} viewBox={`-2 -2 ${grid.length + 4} ${grid.length + 4}`} role="img" aria-label="QR code for the invite link">
    <path d={path} fill="currentColor" />
  </svg>;
}

function RestoreForm({ busy, onRestore }: { busy: boolean; onRestore: (code: string) => void }) {
  const [code, setCode] = useState("");
  return <form onSubmit={(event) => { event.preventDefault(); onRestore(code); }}>
    <p className={styles.small}>Sign in with the same account first. This adds this browser to your household.</p>
    <label htmlFor="rc">Recovery code</label>
    <input id="rc" className={styles.input} autoComplete="off" spellCheck={false} value={code} onChange={(event) => setCode(event.target.value)} />
    <div className={styles.actions}><button type="submit" className={`button button-secondary ${styles.button}`} disabled={busy || code.length < 20}>Use recovery code</button></div>
  </form>;
}

function LeaveForm({ busy, onLeave }: { busy: boolean; onLeave: (everywhere: boolean, clear: boolean) => void }) {
  const [clear, setClear] = useState(false);
  return <>
    <label className={styles.check}>
      <input type="checkbox" checked={clear} onChange={(event) => setClear(event.target.checked)} />
      <span>Also remove the household plan from this browser</span>
    </label>
    <div className={styles.actions}>
      <button type="button" className={`button button-secondary ${styles.button}`} disabled={busy} onClick={() => onLeave(false, clear)}>Stop sharing on this browser</button>
      <button type="button" className={`button button-secondary ${styles.button}`} disabled={busy} onClick={() => onLeave(true, clear)}>Leave on all my devices</button>
    </div>
  </>;
}
