"use client";

import Link from "next/link";
import React, { useEffect, useState } from "react";
import { readAnswers } from "../../../lib/first-phone/browser";
import type { FirstPhoneChoices } from "../../../lib/first-phone/choices";
import { todayLocal } from "../../../lib/first-phone/progress";
import { matchConsultations, type Consultation } from "../../../lib/member/matching";
import { householdBriefing, type DatedNotice } from "../changes";
import { providerHealth, reviewEvents, reviewPrompt, type ReviewEvent } from "../review";

const healthCopy = {
  unknown: "No provider report is available. Connection, coverage and cost are unknown.",
  disconnected: "The last report showed a disconnected provider. Check the provider before relying on its status.",
  outage: "The provider reported an outage. Check the provider for updates.",
  stale: "The last provider report has expired. Check the provider for a current report.",
  connected: "The provider reported a connection within the dates below. Settings on your devices are still unknown.",
};

export function ChangePanel({ consultations, notices, health }: {
  consultations: Consultation[];
  notices: (DatedNotice & { replacementVersion?: number })[];
  health: ReturnType<typeof providerHealth>;
}) {
  const [choices, setChoices] = useState<FirstPhoneChoices | null>(null);
  const [readChoices, setReadChoices] = useState(false);
  const [briefing, setBriefing] = useState(false);
  const [event, setEvent] = useState<ReviewEvent | "">("");
  const [reviewDay, setReviewDay] = useState("");
  useEffect(() => {
    if (!briefing) return;
    function load() {
      try { setChoices(readAnswers()); }
      catch { setChoices(null); }
      setReadChoices(true);
    }
    load();
    window.addEventListener("storage", load);
    return () => window.removeEventListener("storage", load);
  }, [briefing]);

  const matches = briefing && readChoices ? matchConsultations(consultations, choices) : [];
  const day = new Date().toISOString().slice(0, 10);
  const updates = householdBriefing(notices.filter((notice) => notice.date <= day && day <= notice.reviewBy),
    consultations, choices, briefing && readChoices);
  const evidence = health.evidence;
  const prompt = event && reviewDay ? reviewPrompt(event, reviewDay) : null;
  return <>
    <section aria-labelledby="household-briefing">
      <h2 id="household-briefing">Your briefing</h2>
      <label><input type="checkbox" checked={briefing} onChange={(e) => {
        setBriefing(e.currentTarget.checked);
        setReadChoices(false);
        setChoices(null);
      }} /> Match updates to the first-phone choices in this browser</label>
      <p>Your choice lasts for this visit. Updates appear here when you ask to see them.</p>
      <p role="status">{!briefing ? "Matching is off." : !readChoices ? "Reading choices from this browser…"
        : !choices ? "There are no readable first-phone choices in this browser."
        : !updates.length ? "There are no current announcements for these choices."
        : updates.length === 1 ? "One announcement matches." : `${updates.length} announcements match.`}</p>
      {!!updates.length && <ul>{updates.map((notice) => <li key={notice.id}>
        <strong>{notice.kind === "withdrawal" ? "Withdrawn" : notice.kind === "correction" ? "Correction" : "Update"}</strong>
        <p>{notice.consequence}</p>
        <p>{notice.affected.id} version {notice.affected.version} · <time dateTime={notice.date}>{notice.date}</time></p>
        {notice.kind !== "update" && <p>{notice.replacementVersion
          ? `Use version ${notice.replacementVersion} of this action.` : "A replacement for this version is unavailable."}</p>}
        <p><a href={notice.sourceUrl} rel="noreferrer">Source for this announcement</a> consulted {notice.consultedOn}. Review due {notice.reviewBy}.</p>
      </li>)}</ul>}
      <details>
        <summary>See a fictional example</summary>
        <p>In this example, a notice dated 27 November 2026 withdraws version 1 of a practice guide for an app. It appears only if the app was selected. The old action pauses until a current version is available.</p>
      </details>
      <p>Earlier downloads keep the advice they had when saved. Check the current guide for corrections.</p>
    </section>
    <section aria-labelledby="household-coverage">
      <h2 id="household-coverage">What is covered</h2>
      <p>Coverage of your exact app and device versions is unknown. These dates record when the guidance sources were consulted.</p>
      {!!matches.length && <ul>{matches.map((item) => <li key={item.id}><a href={item.href} rel="noreferrer">{item.title}</a>
        {" · "}<time dateTime={item.consultedOn}>{item.consultedOn}</time>
      </li>)}</ul>}
      <p><Link prefetch={false} href="/library/whats-changing">Open the first-phone source record</Link></p>
    </section>
    <section aria-labelledby="household-review">
      <h2 id="household-review">Plan a review</h2>
      <label htmlFor="household-review-event">What has changed?</label>{" "}
      <select id="household-review-event" value={event} onChange={(e) => {
        const value = e.currentTarget.value;
        setEvent(Object.prototype.hasOwnProperty.call(reviewEvents, value) ? value as ReviewEvent : "");
        setReviewDay(todayLocal());
      }}>
        <option value="">Choose an event</option>
        {Object.entries(reviewEvents).map(([id, [label]]) => <option key={id} value={id}>{label}</option>)}
      </select>
      <div role="status">{prompt && <p>{prompt.action} Suggested recheck <time dateTime={prompt.reviewOn}>{prompt.reviewOn}</time>.</p>}</div>
      <p><Link prefetch={false} href="/library/first-phone">Open your first-phone walkthrough</Link></p>
    </section>
    <section aria-labelledby="household-provider">
      <h2 id="household-provider">Provider connection</h2>
      <p>{healthCopy[health.state]}</p>
      {evidence && <p>Reported {evidence.checkedOn}. Report expires {evidence.expiresOn}.
        {" "}{evidence.costLabel ?? "Cost unknown."}{" "}
        <a href={evidence.sourceUrl} rel="noreferrer">Provider status and connection help</a>
      </p>}
    </section>
  </>;
}
