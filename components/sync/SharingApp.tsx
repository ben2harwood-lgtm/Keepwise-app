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
 * - The shared abuse question (AbuseFirst, rolling/shared-words.md item 1) comes before starting, joining, inviting,
 *   approving, removing anyone and stopping: sharing can be used to watch someone, and each of these shows on the others' screens.
 * - An invite code is taken out of the page's address as soon as the page has read it.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import encodeQR from "qr";
import { sliceReaders } from "../../features/_shell/generated-state";
import type { MemberSchema } from "../../lib/member/types";
import { RELATIONS } from "../../lib/household/catalogue";
import { YEARLY } from "../../lib/household/yearly-copy";
import { clearWithPlan } from "../../lib/household/check-in-ticks";
import { OUTSIDE_VIEWER, isPersonId, viewerStands, type PersonId } from "../../lib/household/state";
import { deviceCode } from "../../lib/sync/crypto";
import {
  SyncProblem, approveDevice, cancelInvites, codeFor, confirmJoin, declineDevice, joinHousehold, loadDevice, makeInvite, makeRecoveryCodeAt, peekNow,
  removeFromHousehold, restoreWithCode, retryLeave, setViewer, sharingState, startHousehold, stopSharing, syncNow, type Member, type SharingState,
  type StopResult, type SyncStatus,
} from "../../lib/sync/client";
import { HelpIfWorried, QuickExit, QuickExitNote } from "./HelpIfWorried";
import { AbuseFirst, WATCHED } from "./AbuseFirst";
import { approved } from "../../lib/household/copy";
import { formatDay } from "../household/parts";
import { noticeText } from "./notices";
import styles from "./sharing.module.css";
import { printPage } from "../../lib/files/output";
import { PrintLabel } from "@/components/files/PrintLabel";

const PROBLEMS: Record<string, string> = {
  no_plan: "Make your household plan first, then come back to share it.",
  start_interrupted: "Starting sharing was interrupted. Please try again. If your account still shows a shared plan, stop sharing there first.",
  membership_required: "Starting a shared plan needs a KeepWise membership. You can still join one you’re invited to.",
  sync_invite_invalid: "This invite link is no longer valid. Ask for a new one if you still want to join.",
  sync_already_member: "This account already belongs to a shared household or has asked to join one. Leave that one first.",
  sync_household_full: "This household is full (6 adults or 12 browsers).",
  sync_too_many_invites: "There are already 3 open invites. Cancel them to make a new one.",
  sync_no_recovery: "There is no recovery code for a household on this account.",
  wrong_code: "That recovery code didn’t work. Check each character and try again.",
  sync_wrong_code: "That recovery code didn’t work. Check each character and try again.",
  sync_slow_down: "Too many changes in a short time. Wait ten minutes and try again. Stop sharing still works.",
  household_full: "This household is full (6 adults or 12 browsers).",
  request_changed: "That request changed, so we couldn’t complete this check. Check the code again.",
  sign_in_required: "Please sign in again. If this browser shares a plan, look for Stop sharing on this page.",
  rollback: "The shared plan looked older than the copy here, so nothing was changed. Try again later.",
  key_unverified: `This browser couldn’t check the household’s new key, so it didn’t use it. ${WATCHED} When you can, use Stop sharing on this page before joining again.`,
  not_on_roster: `This browser isn’t on the household’s own list of approved browsers. ${WATCHED} When you can, use Stop sharing on this page before joining again.`,
  use_leave: "To take this browser or your own account out, use Stop sharing on this page.",
  cleared_here: "Sharing is paused on this browser because the plan was being cleared or sharing changed in another tab. Reload this page to see whether this browser still shares.",
  clear_incomplete: "The plan was cleared in this browser, but a copy that had just arrived couldn’t be removed, so it may still be here. Nothing more is sent or brought back. Use “Clear only the household map” or “Clear everything saved in this browser” on the Household page again, then stop sharing on this page.",
  wrong_household: "This browser’s sharing record doesn’t match the household. KeepWise received a request to check sharing, but no plan changes were sent. Stop sharing on this page, then join again.",
  not_sharing: "Sharing stopped or changed on this browser, so we couldn’t confirm whether your last request went through. Reload this page to check.",
  record_too_large: "The household plan is too large to share, so nothing was sent. Remove something from the plan, then try again.",
  recovery_unchecked: "The new recovery code couldn’t be checked in this browser, so it wasn’t saved. If the household’s key changed first, an earlier code no longer works. Press Check again to see the recovery code status, then try again.",
  recovery_changed: "The household’s recovery code was made again or removed since this page last checked, perhaps in another tab or browser. This attempt didn’t save a new code. Check the household’s recovery code status on this page before making another.",
  no_locks: "This browser can’t stop two of its tabs from saving over each other, so it can’t share the household plan. Nothing was sent or changed. Try updating it, or use another browser.",
};
const say = (error: unknown) =>
  PROBLEMS[error instanceof SyncProblem || (error instanceof Error && error.message === "record_too_large") ? error.message : ""] ?? "We couldn’t confirm what happened. Your request may have reached KeepWise and changes may have been saved. When you can, check the household list and plan before trying again.";
/**
 * A comparison code as it reads on screen, and digit by digit for a screen reader, so it is never spoken as one large
 * number (Astra roll-93 Q03 J01-12).
 */
export function Code({ code, label = "" }: { code: string; label?: string }) {
  const spelled = [...code.replace(/\s+/g, "")].join(" ");
  return <p className={styles.code}><span aria-hidden="true">{code}</span><span className="visually-hidden">{label ? `${label} ` : ""}{spelled}</span></p>;
}
/** A recovery code on screen, with the revision it was made at and when. */
export interface ShownCode { code: string; rev: number; at: string }
/**
 * Still the household's code, as far as this page knows: a check made after it was made shows no code, or another
 * revision (another adult or browser made or ended one, or the key changed), and it goes (Astra roll-100 Q01 J01-8).
 * A check from before it was made says nothing about it.
 */
export function codeStillShown(shown: ShownCode, status: SyncStatus | null): boolean {
  if (status?.kind !== "synced" || status.checkedAt < shown.at) return true;
  return status.hasRecovery && (status.recoveryRev ?? 0) === shown.rev;
}
export const UNSENT_LINE = "A change made in this browser while this ran hasn’t been sent yet. Press Send and get changes now again before relying on it.";
const time = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

/** What the other adults can see and do: said in full before starting, joining and approving. */
export function WhatIsShared() {
  return <>
    <h3 className={styles.h3}>What every adult in the household can see</h3>
    <ul className={styles.points}>
      {approved("times") && <li>Everyone you approve can see and change the family’s phone times and phone-free places. Changes made while sharing is paused will be sent when it resumes.</li>}
      <li>Everyone on the map by role and age band, what devices, apps and AI tools each person uses, and their main account type.</li>
      <li>For each child: when you last confirmed their age band, where their phone stays overnight, when it was last replaced, the school’s AI and device rules, spending rules, and whether they live across two homes.</li>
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
    <p className={styles.small}>Leave anything you don’t want to share as “Not answered yet” where that choice is available. Changes on the Household page are sent automatically while sharing is on. Before making private changes, check that sharing has stopped on this browser and that nobody else can access it.</p>
  </>;
}

/** `ticksLeft`: the check-in ticks were to go with the plan, and this browser wouldn't delete them. */
type Stopped = StopResult & { ticksLeft?: boolean };

/** Always shown when this browser shares, whatever the network or sign-in state. */
export function StopHere({ schema, onDone }: { schema: MemberSchema; onDone: (result: Stopped) => void }) {
  const [clear, setClear] = useState(false);
  const [busy, setBusy] = useState(false);
  const stop = async (everywhere: boolean) => { setBusy(true); try { const result = await stopSharing(schema, everywhere, clear); onDone({ ...result, ticksLeft: clear && !await clearWithPlan() }); } finally { setBusy(false); } };
  return <section className={styles.glass} aria-labelledby="stop-h">
    <h2 id="stop-h" className={styles.h2}>Stop sharing</h2>
    <AbuseFirst id="stop-watched" />
    <ul className={styles.points}>
      <li>This browser tries to delete its sharing keys first, even offline or signed out. Another open KeepWise tab can prevent this or save new keys. Check the next screen to see whether sharing has stopped before making private changes.</li>
      <li>No one is emailed. Other adults may see this browser or your account disappear from the household list straight away. If KeepWise can’t update the list, you may still appear on it. Check the result after stopping.</li>
      <li>Your entry on the plan, its history and recovery details stay on the shared plan, and in other people’s browsers and any screenshots. Leaving doesn’t take back what they’ve already seen.</li>
      {/* The server deletes a household once no approved browser is left (kwsync_drop_empty, kwsync_household.sql). */}
      <li>If this is the household’s last approved browser, KeepWise deletes the shared plan and its history when it leaves. Download your household first if you want a copy.</li>
      <li>If another adult gets into KeepWise through your membership, that access may end when you leave, unless another membership covers them, and they may notice.</li>
      {/* Both directions (Astra roll-93 Q03 J01-4). */}
      <li>If you leave on all your browsers, or this is your last one, any access you have through another adult’s membership ends too, unless you have your own.</li>
      <li>Once KeepWise has recorded that you’ve left, another approved browser needs to complete the household key change. Don’t assume a printed recovery code has stopped working until the key has changed.</li>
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

function StopReport({ result, onRetry, busy }: { result: Stopped; onRetry: () => void; busy: boolean }) {
  const [ticksGone, setTicksGone] = useState(false);
  const ticksLeft = !!result.ticksLeft && !ticksGone;
  const unreached = result.server === "failed";
  return <section className={styles.glass} role="status" aria-labelledby="stopped-h">
    <h2 id="stopped-h" className={styles.h2}>What happened</h2>
    <ul className={styles.points}>
      <li>This browser: {result.local === "done" ? "stopped. Its sharing keys are deleted."
        : result.local === "unconfirmed" ? "not confirmed. This tab’s sharing keys are deleted, but browser storage couldn’t tell your other KeepWise tabs, so one that is joining or recovering could still save new keys. Close every other KeepWise tab and press Stop sharing again below."
        : result.server === "done" ? "its sharing keys couldn’t be deleted, perhaps because another KeepWise tab is open. It is off the household list, so it gets nothing new, but the old keys are still stored here. Close other KeepWise tabs and press Stop sharing again below."
        : "sharing may still be on: we couldn’t confirm that its keys were deleted, perhaps because another KeepWise tab is open. Close other KeepWise tabs and press Stop sharing again below."}</li>
      <li>The household list: {result.server === "done" ? (result.everywhere ? "you and all your browsers have been taken off it." : "this browser has been taken off it.")
        : result.server === "not-needed" ? "nothing to change."
        : result.server === "unknown" ? "not asked, because this browser’s sharing record couldn’t be read. This browser may still be listed. If you chose to leave on all your browsers, your other browsers may still see and change the plan. When you can, sign in and use “Leave shared households” on your account page."
        : result.everywhere ? "not confirmed: the request failed or its answer was lost. Your other browsers may still be connected and able to see and change the plan, and the other adults may still see them listed. Try again when you’re online and signed in, or stop sharing on each of them."
        : result.local === "done" ? "not confirmed: the request failed or its answer was lost, so the other adults may still see this browser listed until you try again or someone removes it. It can’t read anything new."
        : result.local === "unconfirmed" ? "not confirmed: the request failed or its answer was lost, so the other adults may still see this browser listed. Until you close your other KeepWise tabs and stop sharing again, one of them could still be in the household."
        : "not confirmed either, so this browser may still be in the household and able to read and change the plan. Close other KeepWise tabs, then press Stop sharing again; or use “Leave shared households” on your account page from any browser."}</li>
      {result.othersTold === false && result.local !== "unconfirmed" && <li>Other tabs: browser storage couldn’t record the stop for other KeepWise tabs. Close any other KeepWise tabs now, in case one of them is joining or recovering.</li>}
      <li>The plan on this browser: {result.plan === "cleared" ? "removed." : result.plan === "kept" ? "kept here." : "couldn’t be removed. Use Household to clear it, or remove KeepWise’s data in your browser’s site-data settings."}</li>
    </ul>
    {ticksLeft && approved("yearly-check-in") && <p role="alert">{YEARLY.notCleared}{" "}
      <button type="button" className={`button button-secondary ${styles.button}`} onClick={() => void clearWithPlan().then(setTicksGone)}>{YEARLY.clear}</button></p>}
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
  const [recoveryCode, setRecoveryCode] = useState<ShownCode | null>(null);
  const [invite, setInvite] = useState<{ link: string; expires: string } | null>(null);
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [tags, setTags] = useState<Record<string, string>>({});
  // The approved browser's own code too: an adult can have several, and after a mismatch the right one is removed (Astra roll-100 Q04 J01-4).
  const [approved, setApproved] = useState<{ adult: string; check: string; browser: string } | null>(null);
  const [stopped, setStopped] = useState<Stopped | null>(null);
  const [notes, setNotes] = useState<string[]>([]);
  // A removal the adult has asked for but not yet confirmed (after reading the abuse question).
  const [removing, setRemoving] = useState<Removing | null>(null);

  /** Look only. Never sends this browser's edits. */
  const look = useCallback(async () => {
    // A record that can't be read may still be a household's: keep Stop on screen rather than hide it.
    let unreadable = false;
    const me = await loadDevice().catch(() => { unreadable = true; return undefined; });
    setEnrolled(!!me || unreadable);
    if (!signedIn) { setStatus(me ? null : { kind: "off" }); return; }
    try { setStatus(await peekNow()); } catch (error) { setMessage(say(error)); setStatus(null); }
  }, [signedIn]);
  useEffect(() => {
    // The invite code is made in the inviting browser, which sends us only its hash, and travels in the link’s #fragment,
    // which browsers don't send when opening a page. It reaches the server once, when it is used to ask to join (hashed
    // there to find the invite; never stored or logged).
    // It is taken out of the address at once, so it doesn't stay on screen, in this tab's history or in a copied link.
    const match = /^#join=([A-Za-z0-9_-]{43})$/.exec(window.location.hash);
    if (match) { setToken(match[1]); history.replaceState(null, "", window.location.pathname + window.location.search); }
    void look().finally(() => setBusy(false));
  }, [look]);
  // A code replaced or ended elsewhere (or by a key change) goes from the screen as soon as a newer check shows it,
  // so no one prints a code that no longer works (Astra roll-100 Q01 J01-8).
  useEffect(() => { if (recoveryCode && !codeStillShown(recoveryCode, status)) setRecoveryCode(null); }, [recoveryCode, status]);
  useEffect(() => {
    if (status?.kind !== "synced") return;
    const members = status.members;
    void Promise.all(members.map(async (member) => [member.id, await deviceCode(member.publicKey)] as const)).then((pairs) => setTags(Object.fromEntries(pairs)));
    void Promise.all(members.filter((m) => m.status === "pending").map(async (member) => [member.id, await codeFor(status.household, member)] as const))
      .then((pairs) => setCodes(Object.fromEntries(pairs)));
  }, [status]);

  async function act(work: () => Promise<void>, done?: string) {
    setBusy(true); setMessage("");
    try { await work(); if (done) setMessage(done); await look(); }
    catch (error) { setMessage(say(error)); }
    finally { setBusy(false); }
  }
  const button = (primary = false) => `button ${primary ? "button-primary" : "button-secondary"} ${styles.button}`;
  // The stop panel goes only once this browser's keys really are gone, so a blocked delete can be tried again.
  const stopPanel = enrolled ? <StopHere schema={schema} onDone={(result) => {
    setStopped(result);
    if (result.local === "done") { setEnrolled(false); setStatus({ kind: "off" }); }
  }} /> : null;
  const retry = () => { if (stopped?.device) void act(async () => { setStopped({ ...stopped, server: await retryLeave(stopped.device!, stopped.everywhere) }); }); };

  return <div className={styles.root}>
    <div className={styles.topBar}><QuickExit /></div>
    <QuickExitNote />
    {stopped && <StopReport result={stopped} busy={busy} onRetry={retry} />}
    {!signedIn && <p>Please <a href="/sign-in?next=/library/household/sharing">sign in</a> to start, join or manage sharing. If someone sent you an invite link, open it again once you’re signed in.</p>}

    {status?.kind === "off" && signedIn && !stopped && <>
      {token ? <section className={styles.glass} aria-labelledby="join-h">
        <h2 id="join-h" className={styles.h2}>Ask to join a shared household plan</h2>
        <AbuseFirst id="join-watched" />
        <ul className={styles.points}>
          <li>When you ask, the adults already in the household will see your email (partly hidden), a short code for this browser and the date you asked.</li>
          <li>You won’t see their plan until one of them checks a code with you and says yes. Then their plan replaces any household plan in this browser. <a href="/library/household">Download a copy first</a> if you want to keep yours.</li>
          <li>The invite code has been taken out of this page’s address. If you reload the page, open the link again.</li>
        </ul>
        <WhatIsShared />
        <div className={styles.actions}>
          <button type="button" className={button(true)} disabled={busy} onClick={() => act(async () => {
            await joinHousehold(token);
            setToken(null);
          })}>Ask to join</button>
        </div>
      </section> : <section className={styles.glass} aria-labelledby="start-h">
        <h2 id="start-h" className={styles.h2}>Share your household plan with another adult</h2>
        <p className={styles.lede}>A partner, an older relative or another adult who helps run the house can see the plan and tick things off on their own phone.</p>
        <AbuseFirst id="start-watched" />
        <WhatIsShared />
        <h3 className={styles.h3}>What is not shared</h3>
        <ul className={styles.points}>
          {/* What the first-phone bridge copied into the map goes with the map (Astra roll-93 Q03 J01-11). */}
          <li>Your courses, tools, practice and first-phone answers stay in this browser. If you started the map from your first-phone answers, the age band, phones and agreement date it copied are part of the map, so they are shared.</li>
        </ul>
        <h3 className={styles.h3}>What KeepWise can see</h3>
        <ul className={styles.points}>
          <li>Nothing in the plan. It’s locked in this browser before it is sent, with a key that only your household’s browsers hold, and padded to a fixed size so its length gives nothing away.</li>
          <li>Which accounts share a household, each browser’s public key, and when each browser was added or asked to join.</li>
          <li>When the shared plan’s locked record was made and last updated, and how many times it has been updated.</li>
          <li>How many times the household’s key has changed. A key change can indicate that an adult or browser has left or been removed.</li>
          <li>Whether there is a recovery code, when it was made and which account made it.</li>
          <li>Invite links: which account made each one, when it expires and whether it has been used. We store a scrambled form of the code. We receive the code itself each time someone uses the link to ask to join.</li>
          <li>When each account sends or fetches changes. We also count each account’s recent changes and other requests that change something (not views), to stop misuse. Our server normally also gets each request’s internet address and browser type, as websites do. No name is sent for any browser.</li>
          <li>The locking is done by the KeepWise page your browser loads from our server, so you are trusting that page as well as the lock.</li>
          <li>If every browser is lost and there is no recovery code, the plan can’t be read by anyone, including us.</li>
        </ul>
        <label className={styles.check}>
          <input type="checkbox" checked={recovery} onChange={(event) => setRecovery(event.target.checked)} />
          <span>Make a recovery code to print. Anyone who finds it and can sign in to the account of an adult still in the household could use it to add a browser, so keep it somewhere only you go.</span>
        </label>
        <div className={styles.actions}>
          <button type="button" className={button(true)} disabled={busy || !canStart} onClick={() => act(async () => {
            // A new household's code is its first, at revision 0.
            const made = (await startHousehold(schema, recovery)).recoveryCode;
            setRecoveryCode(made ? { code: made, rev: 0, at: new Date().toISOString() } : null);
          }, "Sharing is on. Use Invite an adult on this page.")}>Start sharing</button>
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
      <Code code={status.code} label="Join code" />
      <p className={styles.small}>Check them together in person, or on a call you start yourself. If they don’t match, don’t go ahead. They can already see your partly hidden email, a short code for this browser and when you asked.</p>
      <div className={styles.actions}><button type="button" className={button()} disabled={busy} onClick={() => act(async () => undefined)}>Check again</button></div>
    </section>}

    {status?.kind === "confirm" && <section className={`${styles.glass} ${styles.tinted}`} aria-labelledby="confirm-h">
      <h2 id="confirm-h" className={styles.h2}>You’ve been let in. One last check</h2>
      <p>The adult who said yes should see these numbers on their screen too:</p>
      <Code code={status.check} />
      <p className={styles.small}>Only carry on if they match. Nothing from the household is used on this browser until you do.</p>
      <div className={styles.actions}>
        <button type="button" className={button(true)} disabled={busy} onClick={() => act(() => confirmJoin(status.check), "You’re in. Open Household to get the shared plan and choose which person you are on the map.")}>They match</button>
      </div>
      <p className={styles.small}>If they don’t match, use Stop sharing below.</p>
    </section>}

    {status?.kind === "removed" && <section className={styles.glass} aria-labelledby="removed-h">
      <h2 id="removed-h" className={styles.h2}>This account doesn’t share a household plan on this browser</h2>
      {/* The server answers "none" for a browser registered under another account too (kwsync_state). */}
      <p>If you shared a plan on this browser with another account, sign in with that account to check it.</p>
      <p>Someone removed this browser, declined its request, or you left from another browser or your account page. New changes won’t reach this browser. Any plan already saved here may still be readable by someone using it. If your request was declined, this could be your own original plan. Use Stop sharing below to remove the sharing keys. Only tick the box to remove the saved plan if you’re sure you no longer need it.</p>
    </section>}

    {status?.kind === "synced" && <>
      {notes.length > 0 && <section className={`${styles.glass} ${styles.tinted}`} role="status" aria-labelledby="notes-h">
        <h2 id="notes-h" className={styles.h2}>Two changes overlapped</h2>
        <ul className={styles.points}>{notes.map((note) => <li key={note}>{note}</li>)}</ul>
        <div className={styles.actions}><button type="button" className={button()} onClick={() => setNotes([])}>OK</button></div>
      </section>}
      {recoveryCode && codeStillShown(recoveryCode, status) && <section className={`${styles.glass} ${styles.tinted}`} aria-labelledby="rc-h">
        <h2 id="rc-h" className={styles.h2}>Your recovery code</h2>
        <p className={styles.code}>{recoveryCode.code}</p>
        <p>Print it or write it down now and keep it somewhere private. It won’t be shown again. It stops working when the household’s key changes or anyone makes a replacement code, including you.</p>
        <div className={`${styles.actions} ${styles.noPrint}`}>
          <button type="button" className={button(true)} data-kw-print onClick={() => void printPage()}><PrintLabel>Print</PrintLabel></button>
          <button type="button" className={button()} onClick={() => setRecoveryCode(null)}>I’ve kept it</button>
        </div>
      </section>}

      {status.members.filter((member) => member.status === "pending").map((member) =>
        <section key={member.id} className={`${styles.glass} ${styles.tinted}`} aria-labelledby={`req-${member.id}`}>
          <h2 id={`req-${member.id}`} className={styles.h2}>{member.mine ? "Someone using your account wants to add a browser" : "Someone wants to join"}</h2>
          {member.mine && <p><strong>Only approve this if you started the request yourself and the numbers match.</strong></p>}
          <p>{member.adult} asked on {formatDay(member.joined)} from browser {tags[member.id] ?? "…"}. Their screen shows a code. Only say yes if it matches this one exactly:</p>
          {codes[member.id] ? <Code code={codes[member.id]} /> : <p className={styles.code}>…</p>}
          <ul className={styles.points}>
            <li>Check in person, or on a call you start yourself. A message or email isn’t enough.</li>
            <li>Saying yes lets them see everything listed below, change the plan, and invite or remove others.</li>
            <li>The code checks the phone or computer, not whether the person is choosing freely.</li>
          </ul>
          <AbuseFirst id={`watched-${member.id}`} />
          <WhatIsShared />
          <div className={styles.actions}>
            <button type="button" className={button(true)} disabled={busy || !codes[member.id]} onClick={() => act(async () => {
              const browser = await deviceCode(member.publicKey);
              setApproved({ adult: member.adult, check: await approveDevice(member), browser });
            })}>Yes, the numbers match</button>
            <button type="button" className={button()} disabled={busy} onClick={() => act(() => declineDevice(member.id), "Request declined.")}>No, decline</button>
          </div>
        </section>)}

      {approved && <ApprovedCheck approved={approved} onMatch={() => setApproved(null)} />}

      <section className={styles.glass} aria-labelledby="who-h">
        <h2 id="who-h" className={styles.h2}>Every browser that can see this plan</h2>
        <p className={styles.small}>Checked at {time(status.checkedAt)}. This browser is {tags[status.device] ?? "…"}. <button type="button" className={`${styles.linkButton}`} disabled={busy} onClick={() => act(async () => undefined)}>Check again</button></p>
        <ul className={styles.list}>
          {status.members.map((member) => <li key={member.id}>
            <span id={`who-${member.id}`}>
              <strong>{tags[member.id] ?? "…"}</strong> · {member.adult}
              {member.id === status.device && <span className={styles.tag}>This browser</span>}
              {member.mine && member.id !== status.device && <span className={styles.tag}>Your account</span>}
              {member.status === "pending" && <span className={styles.tag}>Asking to join</span>}
              <span className={`${styles.small} ${styles.muted}`}> · since {formatDay(member.joined)}</span>
            </span>
            {/* Named with its browser and adult, so a screen reader listing buttons can tell them apart (Astra roll-93 Q03 J01-12). */}
            {member.id !== status.device && <button type="button" className={button()} disabled={busy}
              id={`rm-${member.id}`} aria-labelledby={`rm-${member.id} who-${member.id}`}
              onClick={() => setRemoving({ device: member.id, label: tags[member.id] ?? "" })}>Remove this browser</button>}
          </li>)}
        </ul>
        <AdultRemoval members={status.members} busy={busy} onAsk={(adult, label) => setRemoving({ adult, label })} />
        {removing ? <RemoveConfirm removing={removing} busy={busy} onCancel={() => setRemoving(null)} onRemove={() => {
          const target = removing; setRemoving(null);
          // The household key changes, so a recovery code still on screen no longer works (Astra roll-93 Q05 J01-2).
          void act(async () => { await removeFromHousehold(target.adult ? { adult: target.adult } : { devices: [target.device!] }); setRecoveryCode(null); }, target.adult
            ? `${target.label} and all their browsers are removed. The plan now has a new key, so any printed recovery code no longer works.`
            : "Removed. The plan now has a new key, so any printed recovery code no longer works.");
        }} /> : <>
        <h3 className={styles.h3}>Recovery code</h3>
        <p className={styles.small}>{status.hasRecovery ? <>This household has a recovery code for its current key, made by {status.recoveryMine ? "you" : "another adult"}{status.recoveryMadeOn ? ` on ${formatDay(status.recoveryMadeOn)}` : ""}. We can’t tell whether anyone has kept a copy. Making a new one stops the old one working.</>
          : "This household has no working recovery code. If every browser is lost, the plan can’t be read by anyone, including us."}{" "}
          Every adult in the household can see whether there is one, when it was made and whether they made it.</p>
        <div className={styles.actions}>
          <button type="button" className={button()} disabled={busy} onClick={() => act(async () => {
            // Made only over the code this screen shows: one changed elsewhere since is shown before anyone decides again
            // (Astra roll-93 Q01 J01-2).
            try { const made = await makeRecoveryCodeAt(status.recoveryRev); setRecoveryCode({ ...made, at: new Date().toISOString() }); }
            catch (error) {
              // Any code still on screen is no longer the household's: it goes at once (Astra roll-100 Q01 J01-8).
              if (error instanceof SyncProblem && error.message === "recovery_changed") setRecoveryCode(null);
              // A key change may have ended it on the way: the next check hides it if so.
              await look(); throw error;
            }
          }, "Your new recovery code is above.")}>Make a new recovery code</button>
        </div>
        <h3 className={styles.h3}>Invite an adult</h3>
        <AbuseFirst id="invite-watched" />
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
            // Said to be the same only when the sync says so (Astra roll-93 Q05 J01-6).
            // Not when a change made here while it ran is still to be sent (Astra roll-100 Q02 J01-7).
            setMessage(result.kind === "synced" && !result.unsent ? "This browser’s plan and the shared plan are now the same."
              : result.kind === "synced" ? UNSENT_LINE
              : "We couldn’t confirm that this browser and the shared plan are up to date. Check the sharing status before relying on your changes.");
          })}>Send and get changes now</button>
        </div>
        </>}
        {invite && <div>
          <h3 className={styles.h3}>Send this link to one adult</h3>
          <p className={styles.link}>{invite.link}</p>
          <QrCode text={invite.link} />
          <p className={styles.small}>Works once, for 24 hours. It stops working sooner if you cancel open invites or the household’s key changes. The link alone doesn’t let anyone in. Any approved adult in the household can check the code and let them in.</p>
        </div>}
      </section>

      <ViewerChoice status={status} busy={busy} onChoose={(viewer) => act(() => setViewer(viewer), "Saved on this browser.")} />
    </>}

    {stopPanel}
    <HelpIfWorried />
    <p role="status" aria-live="polite" className={styles.small}>{message}</p>
  </div>;
}

/** The approver's last check, naming the browser that was let in, so after a mismatch the right one is removed (Astra roll-100 Q04 J01-4). */
export function ApprovedCheck({ approved, onMatch }: { approved: { adult: string; check: string; browser: string }; onMatch: () => void }) {
  return <section className={`${styles.glass} ${styles.tinted}`} aria-labelledby="approved-h">
    <h2 id="approved-h" className={styles.h2}>One last check with {approved.adult}</h2>
    <p>Ask them to press Check again. When they see “One last check”, compare these numbers. If they don’t match, don’t continue, and remove the browser with the code shown here from the list below.</p>
    <Code code={approved.check} />
    <p className={styles.small}>Browser {approved.browser}</p>
    <div className={styles.actions}><button type="button" className={`button button-secondary ${styles.button}`} onClick={onMatch}>They match</button></div>
  </section>;
}

/** Remove an adult: every browser they have, or are asking to add, at the moment the server makes the change. */
export function AdultRemoval({ members, busy, onAsk }: { members: Member[]; busy: boolean; onAsk: (adult: string, label: string) => void }) {
  const others = [...new Map(members.filter((m) => !m.mine).map((m) => [m.adultId, m.adult])).entries()];
  if (!others.length) return null;
  return <>
    <h3 className={styles.h3}>Remove an adult</h3>
    <p className={styles.small}>Takes every browser of theirs, including any they add or ask to add while you decide. Those browsers get nothing new. They keep what they’ve already seen and any screenshots, and could still see the plan through another adult’s account or browser. No one is emailed. They may notice straight away, including if they already have KeepWise open or lose access through your membership.</p>
    <ul className={styles.list}>
      {others.map(([adultId, label]) => <li key={adultId}>
        <span id={`adult-${adultId}`}>{label}</span>
        <button type="button" className={`button button-secondary ${styles.button}`} disabled={busy} id={`rm-adult-${adultId}`}
          aria-labelledby={`rm-adult-${adultId} adult-${adultId}`} onClick={() => onAsk(adultId, label)}>Remove this adult</button>
      </li>)}
    </ul>
  </>;
}

type Removing = { device?: string; adult?: string; label: string };
/** Asked before anyone is removed, on the page rather than in a browser dialog, with the abuse question first. */
export function RemoveConfirm({ removing, busy, onCancel, onRemove }: { removing: Removing; busy: boolean; onCancel: () => void; onRemove: () => void }) {
  // Focus moves to the question as it opens, and back to the button that opened it on Cancel (Astra roll-93 Q03 J01-12).
  const heading = useRef<HTMLHeadingElement>(null);
  const opener = useRef<Element | null>(null);
  useEffect(() => { opener.current = document.activeElement; heading.current?.focus(); }, []);
  const cancel = () => {
    const back = opener.current;
    onCancel();
    requestAnimationFrame(() => { if (back instanceof HTMLElement && back.isConnected) back.focus(); });
  };
  return <section className={`${styles.glass} ${styles.tinted}`} aria-labelledby="remove-h">
    <h3 id="remove-h" className={styles.h3} tabIndex={-1} ref={heading}>{removing.adult ? `Remove ${removing.label} and all their browsers?` : `Remove browser ${removing.label}?`}</h3>
    <AbuseFirst id="remove-watched" />
    <ul className={styles.points}>
      <li>{removing.adult ? "Every browser of theirs goes, including any they add or ask to add while you decide." : "That browser goes from the household list."}</li>
      <li>{removing.adult ? "Their removed browsers stop receiving new changes. They may still have earlier copies, screenshots or downloads."
        : "That browser stops receiving new changes. Anything already saved on it may still be readable. Any other approved browsers of theirs can still see and change the plan."}</li>
      <li>No one is emailed. They may notice straight away. Other adults can see the change when their household list updates.</li>
      <li>The household key changes, so any printed recovery code stops working. Any adult still in the household can make a new one.</li>
      {/* Removing the paying adult, or being theirs, ends inherited access both ways (Astra roll-93 Q03 J01-4). */}
      <li>If this takes away their last browser in the household, any access either of you has through the other’s membership ends straight away, unless you have your own.</li>
    </ul>
    <div className={styles.actions}>
      <button type="button" className={`button button-primary ${styles.button}`} disabled={busy} onClick={onRemove}>Yes, remove</button>
      <button type="button" className={`button button-secondary ${styles.button}`} disabled={busy} onClick={cancel}>Cancel</button>
    </div>
  </section>;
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
    <p className={styles.small}>Sign in with the same account first. This adds this browser to your household, and it shows in the list for every adult.</p>
    <label htmlFor="rc">Recovery code</label>
    <input id="rc" className={styles.input} autoComplete="off" spellCheck={false} value={code} onChange={(event) => setCode(event.target.value)} />
    <div className={styles.actions}><button type="submit" className={`button button-secondary ${styles.button}`} disabled={busy || code.length < 20}>Use recovery code</button></div>
  </form>;
}

/**
 * Sharing switched off for the site: a browser that joined earlier (a test) still holds keys and a record, so it is
 * never told its plan only stays here; it gets the Stop control, which needs no network or sign-in.
 */
export function SharingOff({ baseSchema, paused = false }: { baseSchema: MemberSchema; paused?: boolean }) {
  const schema = useMemo(() => ({ ...baseSchema, sliceReaders }), [baseSchema]);
  const [state, setState] = useState<"checking" | SharingState>("checking");
  const [stopped, setStopped] = useState<Stopped | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { void sharingState().then(setState, () => setState("unknown")); }, []);
  const retry = () => {
    if (!stopped?.device) return;
    setBusy(true);
    void retryLeave(stopped.device, stopped.everywhere).then((server) => setStopped({ ...stopped, server })).finally(() => setBusy(false));
  };
  return <div className={styles.root}>
    <div className={styles.topBar}><QuickExit /></div>
    <QuickExitNote />
    {paused
      ? <p>Sharing between adults is paused. Changes aren’t sent while sharing is paused, but changes you make now may be sent when it resumes. To take yourself out of a shared household from any browser, use “Leave shared households” on your <a href="/account">account page</a>.</p>
      : <p>Sharing the plan between adults is being tested and isn’t switched on yet.</p>}
    {stopped && <StopReport result={stopped} busy={busy} onRetry={retry} />}
    {state === "checking" && <p role="status">Checking this browser…</p>}
    {state === "private" && !stopped && <p>Your plan stays in this browser.</p>}
    {(state === "shared" || state === "unknown") && !(stopped?.local === "done") && <>
      <p>{state === "shared" ? "This browser may still have sharing keys, or may be starting to share, so it may still be in a shared household."
        : "We couldn’t check whether this browser still shares, so we can’t say the plan stays only here. If it joined a household before, stop sharing here."}</p>
      <StopHere schema={schema} onDone={(result) => { setStopped(result); if (result.local === "done") setState("private"); }} />
    </>}
    <HelpIfWorried />
  </div>;
}
