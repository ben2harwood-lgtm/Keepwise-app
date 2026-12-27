"use client";
/* eslint-disable @next/next/no-html-link-for-pages -- plain links keep router code out of this client bundle (TBT budget, Team 8's finding). */
/**
 * Academy progress on this device (Team 11). Reads the household map (Team 3) only to suggest tracks by age band,
 * and never changes it. Pages pass in track names and titles, so this bundle never carries the lesson text. Writes only the academy-progress slice, and only when "Mark this activity done" is pressed.
 */
import React, { useMemo } from "react";
import { sliceReaders } from "../../features/_shell/generated-state";
import { todayLocal } from "../../lib/first-phone/progress";
import { useMember } from "../../lib/member/browser";
import type { MemberSchema } from "../../lib/member/types";
import { SLICE, readHouseholdMap } from "../../lib/household/state";
import { ACADEMY_SLICE, EMPTY_ACADEMY, doneIn, markActivity, readAcademyProgress, type AcademyProgress } from "../../lib/academy/progress";
import type { TrackSummary } from "../../lib/academy/tracks";
import styles from "./academy.module.css";

function useAcademy(baseSchema: MemberSchema) {
  const schema = useMemo(() => ({ ...baseSchema, sliceReaders }), [baseSchema]);
  const { state, ready, message, update } = useMember(schema);
  const slices = state.version === 2 ? state.slices : {};
  const progress = (slices[ACADEMY_SLICE] === undefined ? null : readAcademyProgress(slices[ACADEMY_SLICE])) ?? EMPTY_ACADEMY;
  const map = slices[SLICE] === undefined ? null : readHouseholdMap(slices[SLICE]);
  const save = (change: (p: AcademyProgress) => AcademyProgress) => update((member) => {
    if (member.version !== 2) return member;
    const current = (member.slices[ACADEMY_SLICE] === undefined ? null : readAcademyProgress(member.slices[ACADEMY_SLICE])) ?? EMPTY_ACADEMY;
    const next = change(current);
    const slices = { ...member.slices };
    if (Object.keys(next.done).length) slices[ACADEMY_SLICE] = next; else delete slices[ACADEMY_SLICE];
    return { ...member, slices };
  });
  return { ready, message, progress, map, save };
}

/** Hub: which tracks fit the household, and how far each has got. */
export function AcademyStatus({ baseSchema, tracks }: { baseSchema: MemberSchema; tracks: TrackSummary[] }) {
  const { ready, progress, map, save, message } = useAcademy(baseSchema);
  const [confirm, setConfirm] = React.useState(false);
  if (!ready) return <p className={styles.small} aria-busy="true">Checking this browser for your progress…</p>;
  const bands = new Set(map?.people.filter((p) => p.role === "child").map((p) => p.ageBand) ?? []);
  const suggested = tracks.filter((t) => t.band && bands.has(t.band));
  const started = tracks.filter((t) => doneIn(progress, t.id) > 0);
  return <div className={styles.small} aria-live="polite">
    {suggested.length > 0
      ? <p style={{ margin: 0 }}>From your household map: {suggested.map((t, i) => <React.Fragment key={t.id}>{i ? ", " : ""}<a href={`/library/academy/${t.id}`}>{t.name}</a></React.Fragment>)}, and <a href="/library/academy/adults">For adults</a>.</p>
      : <p style={{ margin: 0 }}>Pick the track for each child’s age. <a href="/library/household">Add children to your household map</a> and we’ll suggest their tracks.</p>}
    {started.length > 0 && <>
      <p style={{ margin: "var(--kw-space-2) 0 0" }}>Done so far: {started.map((t) => `${t.name}, ${doneIn(progress, t.id)} of ${t.activities.length}`).join("; ")}.</p>
      <p style={{ margin: "var(--kw-space-2) 0 0" }}>
        {confirm
          ? <button type="button" className={`button button-secondary ${styles.button}`} onClick={() => { save(() => EMPTY_ACADEMY); setConfirm(false); }}>Yes, clear all academy progress</button>
          : <button type="button" className={`button button-secondary ${styles.button}`} onClick={() => setConfirm(true)}>Clear academy progress</button>}
      </p>
    </>}
    {message && <p role="status" style={{ margin: "var(--kw-space-2) 0 0" }}>{started.length === 0 && message.startsWith("Saved") && !message.startsWith("Saved choices could not") ? "Academy progress cleared from this browser." : message}</p>}
  </div>;
}

/** One mission for the chosen track. Replaying never clears a completion mark. */
export function TrackStatus({ baseSchema, track: t }: { baseSchema: MemberSchema; track: TrackSummary }) {
  const { ready, progress } = useAcademy(baseSchema);
  const track = t.id;
  const completed = t.activities.filter((a) => progress.done[`${track}/${a.id}`]);
  const next = t.activities.find((a) => !progress.done[`${track}/${a.id}`]);
  const suggested = next ?? t.activities[0];
  return <section className={styles.glass} aria-labelledby="suggested-mission" aria-live="polite">
    <h2 id="suggested-mission" className={styles.h2}>Your mission</h2>
    <a className={`button button-primary ${styles.button}`} href={`/library/academy/${track}/${suggested.id}#mission`}>
      {next ? "Start" : "Try again"} · {suggested.mission}
    </a>
    {ready && <p className={styles.small} style={{ marginBottom: 0 }}>
      {!next ? "Every activity in this track is done." : completed.length === 0 ? "Nothing marked done yet in this track."
        : `${completed.length} of ${t.activities.length} done: ${completed.map((a) => a.title).join(", ")}.`}
    </p>}
  </section>;
}

/** Activity page: the one button that writes anything. */
export function ActivityDone({ baseSchema, track, activity }: { baseSchema: MemberSchema; track: string; activity: string }) {
  const { ready, message, progress, save } = useAcademy(baseSchema);
  const key = `${track}/${activity}`;
  const day = progress.done[key];
  return <div className={styles.row}>
    {track === "adults" && !day && <p className={styles.small} style={{ margin: 0, flexBasis: "100%" }}>You can finish without this. Marking it done saves the activity and the date in this browser, where anyone else using it may see them.</p>}
    {day
      ? <><p className={styles.celebrate}>Done on {new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" })}.</p>
        <button type="button" className={`button button-secondary ${styles.button}`} disabled={!ready} onClick={() => save((p) => markActivity(p, key, false, todayLocal()))}>Undo</button></>
      : <button type="button" className={`button button-primary ${styles.button}`} disabled={!ready} onClick={() => save((p) => markActivity(p, key, true, todayLocal()))}>Mark this activity done</button>}
    <p role="status" aria-live="polite" className={styles.small} style={{ margin: 0 }}>{message}</p>
  </div>;
}
