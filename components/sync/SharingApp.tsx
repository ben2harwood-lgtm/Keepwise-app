"use client";
/**
 * Share the household plan with other adults (G3-SYNC, docs/sync/G3-SYNC-DESIGN.md).
 *
 * Safeguarding rules (Astra review of PR 38):
 * - Opening this page only looks (peekNow). It never sends this browser's edits.
 * - "Stop sharing on this browser" is always on screen when this browser shares, and works offline, signed out
 *   or after an error: the keys go first, then the server is asked. Each part is reported separately.
 * - Every browser with access is listed with its own code; this browser is marked; each can be removed.
 * - What others can see and do is said in full before starting, joining and approving.
 */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import encodeQR from "qr";
import { sliceReaders } from "../../features/_shell/generated-state";
import type { MemberSchema } from "../../lib/member/types";
import { RELATIONS } from "../../lib/household/catalogue";
import { OUTSIDE_VIEWER, isPersonId, viewerStands, type PersonId } from "../../lib/household/state";
import { deviceCode } from "../../lib/sync/crypto";
import {
  SyncProblem, approveDevice, cancelInvites, codeFor, confirmJoin, declineDevice, joinHousehold, loadDevice, makeInvite, peekNow,
  removeFromHousehold, restoreWithCode, retryLeave, setViewer, sharingState, startHousehold, stopSharing, syncNow, type Member, type SharingState,
  agreeToNewDetails, detailsListed, detailsWaiting,
  type StopResult, type SyncStatus,
} from "../../lib/sync/client";
import { HelpIfWorried, QuickExit } from "./HelpIfWorried";
import { approved } from "../../lib/household/copy";
import type { SharingSite } from "../../lib/sync/switch";
import { noticeText } from "./notices";
import styles from "./sharing.module.css";

const PROBLEMS: Record<string, string> = {
  no_plan: "Make your household plan first, then come back to share it.",
  start_interrupted: "Starting sharing was interrupted. Please try again. If your account still shows a shared plan, stop sharing there first.",
  membership_required: "Starting a shared plan needs a KeepWise membership. You can still join one you’re invited to.",
  sync_invite_invalid: "This invite link has expired or was already used. Ask for a new one.",
  sync_already_member: "This account already shares a household plan. Leave that one first.",
  sync_household_full: "This household is full (6 adults or 12 browsers).",
  sync_too_many_invites: "There are already 3 open invites. Cancel them to make a new one.",
  sync_no_recovery: "There is no recovery code for a household on this account.",
  wrong_code: "That recovery code didn’t work. Check each character and try again.",
  sync_wrong_code: "That recovery code didn’t work. Check each character and try again.",
  sync_slow_down: "Too many changes in a short time. Wait ten minutes and try again. Stop sharing still works.",
  household_full: "This household is full (6 adults or 12 browsers).",
  request_changed: "That request changed. Nothing was approved. Check the code again.",
  sign_in_required: "Please sign in again. You can still stop sharing on this browser below.",
  rollback: "The shared plan looked older than the copy here, so this browser didn’t use it. Try again later.",
  key_unverified: "This browser couldn’t check the household’s new key, so it didn’t use it. Ask an adult in the household to remove this browser, then join again.",
  not_on_roster: "This browser isn’t on the household’s own list of approved browsers. Ask an adult to remove it, then join again.",
  use_leave: "To take this browser or your own account out, use Stop sharing below.",
  cleared_here: "The plan was cleared in this browser, so nothing more is sent or brought back. Stop sharing below to finish, or join again later.",
  clear_incomplete: "The plan was cleared in this browser, but a copy that had just arrived couldn’t be removed, so it may still be here. Nothing more is sent or brought back. Use “Clear only the household map” or “Clear everything saved in this browser” on the Household page again, then stop sharing below.",
  wrong_household: "This browser’s sharing record doesn’t match the household. Stop sharing below, then join again.",
  not_sharing: "Sharing was stopped on this browser, or was being stopped, while this ran, so it didn’t finish. Check below whether this browser still shares.",
  agree_unconfirmed: "We couldn’t confirm whether the new details reached the shared plan, so they may already be there.",
  record_rejected: "The shared plan couldn’t be read here, so this browser didn’t use it.",
};
/** The line for any failure without its own: a request may have reached the server before its reply was lost. */
const UNREACHED = "We couldn’t reach sharing just now, so we can’t confirm whether anything changed. Use Check again before you try a second time.";
/** Problems the adult must act on, said after the "couldn't confirm" line when agreeing ends on one of them. */
const ALSO_SAY = ["cleared_here", "clear_incomplete", "not_on_roster", "key_unverified", "wrong_household", "sign_in_required", "record_rejected"];
/** Said only once the "sharing-details" wording is approved; before that the general line stands in. */
const NEW_DETAILS = "This browser has new child details that weren’t on the list when sharing started, so they weren’t sent. Read what’s new on this page first.";
const say = (error: unknown) => {
  const code = error instanceof SyncProblem ? error.message : "";
  if (code === "new_details" && detailsListed()) return NEW_DETAILS;
  const cause = error instanceof SyncProblem ? error.cause_ ?? "" : "";
  if (code === "agree_unconfirmed" && ALSO_SAY.includes(cause)) return `${PROBLEMS.agree_unconfirmed} ${PROBLEMS[cause]}`;
  // A request may have reached the server before its reply was lost: never "nothing was sent" without proof.
  return PROBLEMS[code] ?? UNREACHED;
};
/** The line on the newer child details (lib/sync/details.ts), in every list of what the other adults see. */
const CHILD_DETAILS = "For each child: when their age band was last confirmed, where their phone charges and when it was last replaced, the school’s AI and device rules, spending rules, and whether they live across two homes.";
const time = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

/** What the other adults can see and do: said in full before starting, joining and approving. */
export function WhatIsShared() {
  return <>
    <h3 className={styles.h3}>What every adult in the household can see</h3>
    <ul className={styles.points}>
      {approved("times") && <li>Everyone you approve can see and change the family’s phone times and phone-free places. Changes made while sharing is paused will be sent when it resumes.</li>}
      <li>Everyone on the map by role and age band, what devices, apps and AI tools each person uses, and their main account type.</li>
      {detailsListed() && <li>{CHILD_DETAILS}</li>}
      <li>Who can get each person back into their accounts, and who each person checks with before acting on an urgent request.</li>
      <li>Which steps are done or set aside, and on which day; the dates of household check-ins; and a short list of recent steps, some linked to a person.</li>
      <li>Every adult and browser that has access or has asked to join: a partly hidden email, a short code for the browser, whether it is approved or still waiting, and the date they joined or asked.</li>
      <li>If another adult gets into KeepWise through your membership, they can see the date it covers them until.</li>
      <li>Adults approved later will see all of this too, including about you, even if someone else approves them.</li>
    </ul>
    <h3 className={styles.h3}>What every adult can do</h3>
    <ul className={styles.points}>
      <li>Change anything on the plan, including other people’s entries. A tick shows a step was marked done, not who did it.</li>
      <li>Invite other adults, approve or decline them, and remove any adult or browser.</li>
    </ul>
    <p className={styles.small}>If there is something you don’t want others to see, such as who can recover your account, leave it as “Not sure” on the plan. Changes you make on the Household page are sent automatically while sharing is on, so stop sharing first if you need to change something privately.</p>
  </>;
}

/** Always shown when this browser shares, whatever the network or sign-in state. */
function StopHere({ schema, onDone, site }: { schema: MemberSchema; onDone: (result: StopResult) => void; site: SharingSite }) {
  const [clear, setClear] = useState(false);
  const [busy, setBusy] = useState(false);
  const stop = async (everywhere: boolean) => { setBusy(true); try { onDone(await stopSharing(schema, everywhere, clear)); } finally { setBusy(false); } };
  return <section className={styles.glass} aria-labelledby="stop-h">
    <h2 id="stop-h" className={styles.h2}>Stop sharing</h2>
    <ul className={styles.points}>
      <li>This browser tries to delete its sharing keys first, even offline or signed out, and the next screen tells you whether that worked. Once they are deleted it can’t read or send anything new. Another open KeepWise tab can stop the delete.</li>
      <li>{site === "off" ? "No one is emailed. Sharing is switched off, so the household list can’t change now: only this browser’s keys can be deleted."
        : site === "paused" ? "No one is emailed. Sharing is paused, so the other adults can’t see the household list until it resumes."
        : "No one is emailed. The other adults will see this browser (or your account) leave the list the next time their screen checks, which can be straight away."}</li>
      <li>Your entry on the plan, its history and recovery details stay on the shared plan, and in other people’s browsers and any screenshots. Leaving doesn’t take back what they’ve already seen.</li>
    </ul>
    <label className={styles.check}>
      <input type="checkbox" checked={clear} onChange={(event) => setClear(event.target.checked)} />
      <span>Also remove the household plan from this browser (only this browser). Without this, the plan as it is now stays readable here.</span>
    </label>
    <div className={styles.actions}>
      <button type="button" className={`button button-primary ${styles.button}`} disabled={busy} onClick={() => stop(false)}>Stop sharing on this browser</button>
      <button type="button" className={`button button-secondary ${styles.button}`} disabled={busy} onClick={() => stop(true)}>Leave on all my browsers</button>
    </div>
  </section>;
}

function StopReport({ result, onRetry, busy, site }: { result: StopResult; onRetry: () => void; busy: boolean; site: SharingSite }) {
  // Switched off (not paused), the server answers nothing, so a retry could never work. Paused, leaving still works,
  // but nothing is shared, nobody sees the list and nobody can remove a browser until sharing resumes.
  const off = site === "off"; const live = site === "live";
  const unreached = !off && result.server === "failed";
  return <section className={styles.glass} role="status" aria-labelledby="stopped-h">
    <h2 id="stopped-h" className={styles.h2}>What happened</h2>
    <ul className={styles.points}>
      <li>This browser: {result.local === "done" ? "stopped. Its sharing keys are deleted."
        : result.local === "unconfirmed" ? "not confirmed. This tab’s sharing keys are deleted, but browser storage couldn’t tell your other KeepWise tabs, so one that is joining or recovering could still save new keys. Close every other KeepWise tab and press Stop sharing again below."
        : result.server === "done" ? "its sharing keys couldn’t be deleted, perhaps because another KeepWise tab is open. It is off the household list, so it gets nothing new, but the old keys are still stored here. Close other KeepWise tabs and press Stop sharing again below."
        : !live ? "still holds its sharing keys: they couldn’t be deleted, perhaps because another KeepWise tab is open. Close other KeepWise tabs and press Stop sharing again below."
        : "still shares: its keys couldn’t be deleted, perhaps because another KeepWise tab is open. Close other KeepWise tabs and press Stop sharing again below."}</li>
      <li>The household list: {result.server === "done" ? (result.everywhere ? "you and all your browsers have been taken off it." : "this browser has been taken off it.")
        : result.server === "not-needed" ? "nothing to change."
        : off && result.server === "failed" ? (result.everywhere
          ? "not changed. Sharing is switched off, so your browsers can’t be taken off the household list now. Your other browsers may still hold sharing keys: stop sharing on each of them."
          : "not changed. Sharing is switched off, so this browser can’t be taken off the household list now.")
        : result.server === "unknown" ? (live ? "not asked, because this browser’s sharing record couldn’t be read. If it was in a household, the other adults may still see it listed until one of them removes it."
          : "not asked, because this browser’s sharing record couldn’t be read. If it was in a household, it may still be on the household list.")
        : !live ? (result.everywhere
          ? "not confirmed: the request failed or its answer was lost. Your other browsers may still hold sharing keys and be on the household list when sharing resumes. Try again when you’re online and signed in, or stop sharing on each of them."
          : result.local === "failed" ? "not confirmed either, so this browser may still be on the household list, and could read and change the plan again when sharing resumes. Close other KeepWise tabs, then press Stop sharing again; or use “Leave shared households” on your account page when it’s shown there."
          : "not confirmed: the request failed or its answer was lost, so this browser may still be on the household list. Try again when you’re online and signed in.")
        : result.everywhere ? "not confirmed: the request failed or its answer was lost. Your other browsers may still be connected and able to see and change the plan, and the other adults may still see them listed. Try again when you’re online and signed in, or stop sharing on each of them."
        : result.local === "done" ? "not confirmed: the request failed or its answer was lost, so the other adults may still see this browser listed until you try again or someone removes it. It can’t read anything new."
        : result.local === "unconfirmed" ? "not confirmed: the request failed or its answer was lost, so the other adults may still see this browser listed. Until you close your other KeepWise tabs and stop sharing again, one of them could still be in the household."
        : "not confirmed either, so this browser may still be in the household and able to read and change the plan. Close other KeepWise tabs, then press Stop sharing again; or use “Leave shared households” on your account page when it’s shown there."}</li>
      {result.othersTold === false && result.local !== "unconfirmed" && <li>Other tabs: browser storage couldn’t record the stop for other KeepWise tabs. Close any other KeepWise tabs now, in case one of them is joining or recovering.</li>}
      <li>The plan on this browser: {result.plan === "cleared" ? "removed." : result.plan === "kept" ? "kept here." : "couldn’t be removed. Use Household to clear it."}</li>
    </ul>
    {unreached && result.device && <div className={styles.actions}>
      <button type="button" className={`button button-secondary ${styles.button}`} disabled={busy} onClick={onRetry}>Try again to take {result.everywhere ? "all my browsers" : "this browser"} off the list</button>
    </div>}
  </section>;
}

export function SharingApp({ baseSchema, canStart, signedIn }: { baseSchema: MemberSchema; canStart: boolean; signedIn: boolean }) {
  const schema = useMemo(() => ({ ...baseSchema, sliceReaders }), [baseSchema]);
  const [enrolled, setEnrolled] = useState<boolean | null>(null);
  // Starts as "not sharing" (most browsers), so the page doesn't jump once this browser is checked. Buttons stay
  // disabled until then.
  const [status, setStatus] = useState<SyncStatus | null>({ kind: "off" });
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [recovery, setRecovery] = useState(false);
  const [recoveryCode, setRecoveryCode] = useState<string | null>(null);
  const [invite, setInvite] = useState<{ link: string; expires: string } | null>(null);
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [tags, setTags] = useState<Record<string, string>>({});
  const [approved, setApproved] = useState<{ adult: string; check: string } | null>(null);
  const [stopped, setStopped] = useState<StopResult | null>(null);
  const [notes, setNotes] = useState<string[]>([]);
  // Newer child details held back on this browser until its adult has read the line (lib/sync/details.ts).
  const [detailsHeld, setDetailsHeld] = useState(false);

  /**
   * Look only. Never sends this browser's edits. `known` is a status an action has just returned: it is used as it is,
   * with no second request that could fail. After an action that worked (`kept`), a failed look never replaces what
   * the action said: the screen empties and offers Check again instead.
   */
  const look = useCallback(async (known?: SyncStatus, kept = false) => {
    // A record that can't be read may still be a household's: keep Stop on screen rather than hide it.
    let unreadable = false;
    const me = await loadDevice().catch(() => { unreadable = true; return undefined; });
    setEnrolled(!!me || unreadable);
    if (!signedIn) { setStatus(me ? null : { kind: "off" }); return; }
    if (known) setStatus(known);
    else try { setStatus(await peekNow()); } catch (error) { setMessage((said) => kept && said ? said : say(error)); setStatus(null); }
    setDetailsHeld(detailsListed() && await detailsWaiting(schema).catch(() => false));
  }, [signedIn, schema]);
  useEffect(() => {
    // The invite token travels in the link’s #fragment, which browsers never send to a server.
    const match = /^#join=([A-Za-z0-9_-]{43})$/.exec(window.location.hash);
    if (match) setToken(match[1]);
    void look().finally(() => setBusy(false));
  }, [look]);
  useEffect(() => {
    if (status?.kind !== "synced") return;
    const members = status.members;
    void Promise.all(members.map(async (member) => [member.id, await deviceCode(member.publicKey)] as const)).then((pairs) => setTags(Object.fromEntries(pairs)));
    void Promise.all(members.filter((m) => m.status === "pending").map(async (member) => [member.id, await codeFor(status.household, member)] as const))
      .then((pairs) => setCodes(Object.fromEntries(pairs)));
  }, [status]);

  /** An action, then a look. The action may say what happened itself (setMessage) and return the status it ended on. */
  async function act(work: () => Promise<SyncStatus | void>, done?: string) {
    setBusy(true); setMessage("");
    let worked = false;
    try { const known = await work(); worked = true; if (done) setMessage(done); await look(known ?? undefined, true); }
    // A failed action also looks again (keeping what it said), so the page shows the state it really ended in.
    catch (error) { if (!worked) { setMessage(say(error)); await look(undefined, true); } }
    finally { setBusy(false); }
  }
  const button = (primary = false) => `button ${primary ? "button-primary" : "button-secondary"} ${styles.button}`;
  // The stop panel goes only once this browser's keys really are gone, so a blocked delete can be tried again.
  const stopPanel = enrolled ? <StopHere schema={schema} site="live" onDone={(result) => {
    // What happened is now in the report: an older line ("Check again", "Stop sharing below") would sit beside it.
    setStopped(result); setMessage("");
    if (result.local === "done") { setEnrolled(false); setStatus({ kind: "off" }); }
  }} /> : null;
  const retry = () => { if (stopped?.device) void act(async () => { setStopped({ ...stopped, server: await retryLeave(stopped.device!, stopped.everywhere) }); }); };

  return <div className={styles.root}>
    <div className={styles.topBar}><QuickExit /></div>
    {stopped && <StopReport result={stopped} busy={busy} onRetry={retry} site="live" />}
    {!signedIn && <p>Please <a href="/sign-in?next=/library/household/sharing">sign in</a> to start, join or manage sharing. If someone sent you an invite link, open it again once you’re signed in.</p>}

    {status?.kind === "off" && signedIn && !stopped && <>
      {token ? <section className={styles.glass} aria-labelledby="join-h">
        <h2 id="join-h" className={styles.h2}>Ask to join a shared household plan</h2>
        <ul className={styles.points}>
          <li>When you ask, the adults already in the household will see your email (partly hidden), a short code for this browser and the date you asked.</li>
          <li>You won’t see their plan until one of them checks a code with you and says yes. Then their plan replaces any household plan in this browser. <a href="/library/household">Download a copy first</a> if you want to keep yours.</li>
        </ul>
        <WhatIsShared />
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
        <WhatIsShared />
        <h3 className={styles.h3}>What is not shared</h3>
        <ul className={styles.points}>
          <li>Your courses, tools, practice and first-phone answers. Those stay in this browser.</li>
        </ul>
        <h3 className={styles.h3}>What KeepWise can see</h3>
        <ul className={styles.points}>
          <li>Nothing in the plan. It’s scrambled in this browser with a key that only your household’s browsers hold.</li>
          <li>Which accounts share a household, how many browsers, and when it last changed.</li>
          <li>If every browser is lost and there is no recovery code, the plan can’t be read by anyone, including us.</li>
        </ul>
        <label className={styles.check}>
          <input type="checkbox" checked={recovery} onChange={(event) => setRecovery(event.target.checked)} />
          <span>Make a recovery code to print. Anyone who finds it and can sign in to a member’s account could use it to add a browser, so keep it somewhere only you go.</span>
        </label>
        <div className={styles.actions}>
          <button type="button" className={button(true)} disabled={busy || !canStart} onClick={() => act(async () => {
            setRecoveryCode((await startHousehold(schema, recovery)).recoveryCode);
          }, "Sharing is on. Invite an adult below.")}>Start sharing</button>
        </div>
        {!canStart && <p className={styles.small}>{PROBLEMS.membership_required}</p>}
        <details className={styles.details}>
          <summary>Lost every browser? Use a recovery code</summary>
          <RestoreForm busy={busy} onRestore={(code) => act(() => restoreWithCode(code), "This browser is back in your household. It shows in the list for everyone.")} />
        </details>
      </section>}
    </>}

    {status?.kind === "pending" && <section className={styles.glass} aria-labelledby="pending-h">
      <h2 id="pending-h" className={styles.h2}>Waiting for an adult to say yes</h2>
      <p>Ask the adult who invited you to open Household, then Sharing, on their phone or computer. They should see these numbers:</p>
      <p className={styles.code} aria-label={`Join code ${status.code}`}>{status.code}</p>
      <p className={styles.small}>Check them together in person, or on a call you start yourself. If they don’t match, don’t go ahead. They can already see your partly hidden email, a short code for this browser and when you asked.</p>
      <div className={styles.actions}><button type="button" className={button()} disabled={busy} onClick={() => act(async () => undefined)}>Check again</button></div>
    </section>}

    {status?.kind === "confirm" && <section className={`${styles.glass} ${styles.tinted}`} aria-labelledby="confirm-h">
      <h2 id="confirm-h" className={styles.h2}>You’ve been let in. One last check</h2>
      <p>The adult who said yes should see these numbers on their screen too:</p>
      <p className={styles.code}>{status.check}</p>
      <p className={styles.small}>Only carry on if they match. Nothing from the household is used on this browser until you do.</p>
      <div className={styles.actions}>
        <button type="button" className={button(true)} disabled={busy} onClick={() => act(() => confirmJoin(status.check), "You’re in. Open your household: the plan arrives there, and it asks which person you are before showing the map.")}>They match</button>
      </div>
      <p className={styles.small}>If they don’t match, use Stop sharing below.</p>
    </section>}

    {status?.kind === "removed" && <section className={styles.glass} aria-labelledby="removed-h">
      <h2 id="removed-h" className={styles.h2}>This browser no longer shares a household plan</h2>
      <p>Someone in the household removed this browser, or the request was declined. The plan already here stays in this browser. New changes won’t reach it. Use Stop sharing below to tidy up.</p>
    </section>}

    {status?.kind === "synced" && <>
      {notes.length > 0 && <section className={`${styles.glass} ${styles.tinted}`} role="status" aria-labelledby="notes-h">
        <h2 id="notes-h" className={styles.h2}>Two changes overlapped</h2>
        <ul className={styles.points}>{notes.map((note) => <li key={note}>{note}</li>)}</ul>
        <div className={styles.actions}><button type="button" className={button()} onClick={() => setNotes([])}>OK</button></div>
      </section>}
      {detailsHeld && <section className={`${styles.glass} ${styles.tinted}`} aria-labelledby="details-h">
        <h2 id="details-h" className={styles.h2}>New child details on your plan</h2>
        <p>The list of what other adults see has changed since this browser started sharing. This browser won’t send any of the new or changed child details below until you agree. If you agree, every approved adult will see all of these:</p>
        <ul className={styles.points}><li>{CHILD_DETAILS}</li></ul>
        <p className={styles.small}>If you’d rather not share the school rules, spending rules or two-homes choices, set them back to “Not answered yet” or “One home” on the Household page.</p>
        <div className={styles.actions}>
          <button type="button" className={button(true)} disabled={busy} onClick={() => act(async () => {
            // Anything short of a confirmed success says it couldn't confirm, with whatever state the page ended in
            // (removed, stopped) shown below it: a write may have gone out first.
            const { status: ended, confirmed } = await agreeToNewDetails(schema);
            setMessage(confirmed ? "The new details are now on the shared plan." : PROBLEMS.agree_unconfirmed);
            return ended;
          })}>Share these details</button>
        </div>
      </section>}
      {recoveryCode && <section className={`${styles.glass} ${styles.tinted}`} aria-labelledby="rc-h">
        <h2 id="rc-h" className={styles.h2}>Your recovery code</h2>
        <p className={styles.code}>{recoveryCode}</p>
        <p>Print it or write it down now. It won’t be shown again. It stops working when the household’s key changes, which happens whenever an adult or browser leaves or is removed.</p>
        <div className={`${styles.actions} ${styles.noPrint}`}>
          <button type="button" className={button(true)} onClick={() => window.print()}>Print</button>
          <button type="button" className={button()} onClick={() => setRecoveryCode(null)}>I’ve kept it</button>
        </div>
      </section>}

      {status.members.filter((member) => member.status === "pending").map((member) =>
        <section key={member.id} className={`${styles.glass} ${styles.tinted}`} aria-labelledby={`req-${member.id}`}>
          <h2 id={`req-${member.id}`} className={styles.h2}>{member.mine ? "One of your own browsers wants to join" : "Someone wants to join"}</h2>
          <p>{member.adult} asked on {member.joined} from browser {tags[member.id] ?? "…"}. Their screen shows a code. Only say yes if it matches this one exactly:</p>
          <p className={styles.code}>{codes[member.id] ?? "…"}</p>
          <ul className={styles.points}>
            <li>Check in person, or on a call you start yourself. A message or email isn’t enough.</li>
            <li>Saying yes lets them see and change everything listed below, and invite or remove others.</li>
            <li>The code checks the phone or computer, not whether the person is choosing freely.</li>
          </ul>
          <WhatIsShared />
          <div className={styles.actions}>
            <button type="button" className={button(true)} disabled={busy || !codes[member.id]} onClick={() => act(async () => {
              setApproved({ adult: member.adult, check: await approveDevice(member) });
            })}>Yes, the numbers match</button>
            <button type="button" className={button()} disabled={busy} onClick={() => act(() => declineDevice(member.id), "Request declined.")}>No, decline</button>
          </div>
        </section>)}

      {approved && <section className={`${styles.glass} ${styles.tinted}`} aria-labelledby="approved-h">
        <h2 id="approved-h" className={styles.h2}>One last check with {approved.adult}</h2>
        <p>Their screen should now show these numbers. If it shows anything else, remove that browser below.</p>
        <p className={styles.code}>{approved.check}</p>
        <div className={styles.actions}><button type="button" className={button()} onClick={() => setApproved(null)}>They match</button></div>
      </section>}

      <section className={styles.glass} aria-labelledby="who-h">
        <h2 id="who-h" className={styles.h2}>Every browser that can see this plan</h2>
        <p className={styles.small}>Checked at {time(status.checkedAt)}. This browser is {tags[status.device] ?? "…"}. <button type="button" className={`${styles.linkButton}`} disabled={busy} onClick={() => act(async () => undefined)}>Check again</button></p>
        <ul className={styles.list}>
          {status.members.map((member) => <li key={member.id}>
            <span>
              <strong>{tags[member.id] ?? "…"}</strong> · {member.adult}
              {member.id === status.device && <span className={styles.tag}>This browser</span>}
              {member.mine && member.id !== status.device && <span className={styles.tag}>Your account</span>}
              {member.status === "pending" && <span className={styles.tag}>Asking to join</span>}
              <span className={`${styles.small} ${styles.muted}`}> · since {member.joined}</span>
            </span>
            {member.id !== status.device && <button type="button" className={button()} disabled={busy} onClick={() => {
              if (window.confirm(`Remove browser ${tags[member.id] ?? ""}? It keeps what it has already seen, but gets nothing new. Its owner will see it has gone.`)) {
                void act(() => removeFromHousehold({ devices: [member.id] }), "Removed. The plan now has a new key.");
              }
            }}>Remove this browser</button>}
          </li>)}
        </ul>
        <AdultRemoval members={status.members} busy={busy} onRemove={(adult, label) => act(() => removeFromHousehold({ adult }), `${label} and all their browsers are removed. The plan now has a new key.`)} />
        <div className={styles.actions}>
          <button type="button" className={button(true)} disabled={busy} onClick={() => act(async () => {
            const made = await makeInvite();
            setInvite({ link: `${window.location.origin}/library/household/sharing#join=${made.token}`, expires: made.expires });
          })}>Invite an adult</button>
          <button type="button" className={button()} disabled={busy} onClick={() => act(async () => { await cancelInvites(); setInvite(null); }, "Open invites cancelled.")}>Cancel open invites</button>
          <button type="button" className={button()} disabled={busy} onClick={() => act(async () => {
            const result = await syncNow(schema);
            const notes = result.kind === "synced" ? result.notices.map(noticeText) : [];
            setNotes(notes);
            // Said only if it ended synced; the page then shows the status this sync ended on, with no second request.
            if (result.kind === "synced") setMessage("This browser’s plan and the shared plan are now the same.");
            return result;
          })}>Send and get changes now</button>
        </div>
        {invite && <div>
          <h3 className={styles.h3}>Send this link to one adult</h3>
          <p className={styles.link}>{invite.link}</p>
          <QrCode text={invite.link} />
          <p className={styles.small}>Works once, for 24 hours. The link alone doesn’t let anyone in: you’ll still check a code with them.</p>
        </div>}
      </section>

      <ViewerChoice status={status} busy={busy} onChoose={(viewer) => act(() => setViewer(viewer), "Saved on this browser.")} />
    </>}

    {(status === null || (message === UNREACHED && status.kind !== "pending" && status.kind !== "synced")) && signedIn && !stopped && <div className={styles.actions}>
      <button type="button" className={button()} disabled={busy} onClick={() => act(async () => undefined)}>Check again</button>
    </div>}
    {stopPanel}
    <HelpIfWorried />
    <p role="status" aria-live="polite" className={styles.small}>{message}</p>
  </div>;
}

/** Remove an adult: every browser they have, or are asking to add, at the moment the server makes the change. */
function AdultRemoval({ members, busy, onRemove }: { members: Member[]; busy: boolean; onRemove: (adult: string, label: string) => void }) {
  const others = [...new Map(members.filter((m) => !m.mine).map((m) => [m.adultId, m.adult])).entries()];
  if (!others.length) return null;
  return <>
    <h3 className={styles.h3}>Remove an adult</h3>
    <p className={styles.small}>Takes every browser of theirs, including any they add or ask to add while you decide. They keep what they’ve already seen and any screenshots, but get nothing new. No one is emailed; they’ll see they’ve gone the next time they open the plan. If that could put you at risk, use Support below first.</p>
    <ul className={styles.list}>
      {others.map(([adultId, label]) => <li key={adultId}>
        <span>{label}</span>
        <button type="button" className={`button button-secondary ${styles.button}`} disabled={busy} onClick={() => {
          if (window.confirm(`Remove ${label} and all their browsers?`)) onRemove(adultId, label);
        }}>Remove this adult</button>
      </li>)}
    </ul>
  </>;
}

/** Which person on the map this adult is: their own steps then read as “You”. Kept on this browser only. */
export function ViewerChoice({ status, busy, onChoose }: { status: Extract<SyncStatus, { kind: "synced" }>; busy: boolean; onChoose: (viewer: PersonId | null) => void }) {
  // Just joined: the household's plan comes in on the household page's first sync, and only then can a person be
  // chosen (Codex, PR 76). Send the adult there rather than offer a choice that can't be saved yet.
  if (status.planHere === false) return <section className={styles.glass} aria-labelledby="viewer-h">
    <h2 id="viewer-h" className={styles.h2}>Which one is you on the map?</h2>
    <p className={styles.small}>The household’s plan hasn’t come into this browser yet. Open <a href="/library/household">your household</a>: the plan arrives there, and it asks which person you are before showing the map.</p>
  </section>;
  const adults = status.map.people.filter((person) => person.role === "adult" || person.role === "older");
  // Chosen, but that person was taken off the map since: choose again (Astra, PR 76 r6).
  const stands = status.viewerChosen && viewerStands(status.map, status.viewer);
  const value = !stands ? "" : status.viewer === null ? "maker" : status.viewer === OUTSIDE_VIEWER ? "outside" : status.viewer;
  return <section className={styles.glass} aria-labelledby="viewer-h">
    <h2 id="viewer-h" className={styles.h2}>Which one is you on the map?</h2>
    <p className={styles.small}>{status.viewerChosen && !stands ? "The person you chose is no longer on the household map. Choose again, so" : "So"} the plan shows your own steps as yours. This is kept on this browser only.</p>
    <label htmlFor="viewer" className={styles.small}>I am</label>
    <select id="viewer" className={styles.input} disabled={busy} value={value}
      onChange={(event) => { const v = event.target.value; if (v) onChoose(v === "outside" ? OUTSIDE_VIEWER : isPersonId(v) ? v : null); }}>
      {!stands && <option value="" disabled>Choose…</option>}
      <option value="maker">The person who made the map</option>
      <option value="outside">I’m not on this map</option>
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
    <p className={styles.small}>Sign in with the same account first. This adds this browser to your household, and it shows in the list for every adult. The household’s plan then replaces any household plan in this browser. <a href="/library/household">Download a copy first</a> if you want to keep yours.</p>
    <label htmlFor="rc">Recovery code</label>
    <input id="rc" className={styles.input} autoComplete="off" spellCheck={false} value={code} onChange={(event) => setCode(event.target.value)} />
    <div className={styles.actions}><button type="submit" className={`button button-secondary ${styles.button}`} disabled={busy || code.length < 20}>Use recovery code</button></div>
  </form>;
}

/**
 * Sharing switched off for the site: a browser that joined earlier (a test) still holds keys and a record, so it is
 * never told its plan only stays here; it gets the Stop control, which needs no network or sign-in.
 */
export function SharingOff({ baseSchema, site }: { baseSchema: MemberSchema; site: Exclude<SharingSite, "live"> }) {
  const paused = site === "paused";
  const schema = useMemo(() => ({ ...baseSchema, sliceReaders }), [baseSchema]);
  const [state, setState] = useState<"checking" | SharingState>("checking");
  const [stopped, setStopped] = useState<StopResult | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { void sharingState().then(setState, () => setState("unknown")); }, []);
  const retry = () => {
    if (!stopped?.device) return;
    setBusy(true);
    void retryLeave(stopped.device, stopped.everywhere).then((server) => setStopped({ ...stopped, server })).finally(() => setBusy(false));
  };
  return <div className={styles.root}>
    <div className={styles.topBar}><QuickExit /></div>
    {paused
      ? <p>Sharing the plan between adults is paused. Nothing new is shared. To take yourself out of a shared household from any browser, you can use “Leave shared households” on your <a href="/account">account page</a> when it’s shown there.</p>
      : <p>Sharing the plan between adults is being tested and isn’t switched on yet.</p>}
    {stopped && <StopReport result={stopped} busy={busy} onRetry={retry} site={site} />}
    {state === "checking" && <p role="status">Checking this browser…</p>}
    {state === "private" && !stopped && <p>Your plan stays in this browser.</p>}
    {(state === "shared" || state === "unknown") && !(stopped?.local === "done") && <>
      <p>{state === "shared" ? "This browser still has sharing keys from earlier, so it may still be in a shared household. Stop sharing here to delete them."
        : "We couldn’t check whether this browser still shares, so we can’t say the plan stays only here. If it joined a household before, stop sharing here."}</p>
      <StopHere schema={schema} site={site} onDone={(result) => { setStopped(result); if (result.local === "done") setState("private"); }} />
    </>}
    <HelpIfWorried />
  </div>;
}
