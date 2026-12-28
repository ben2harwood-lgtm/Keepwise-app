"use client";

import React, { useState } from "react";
import Link from "next/link";
import type { Pairing } from "../../../lib/first-phone/facts";
import { factLabels, gaming, guideProfile, householdRules, mismatchRoutes, preparation, type Fact } from "../guidance";

import styles from "./layout.module.css";

const evidenceKeys = Object.keys(factLabels) as (keyof typeof factLabels)[];

function Evidence({ fact }: { fact: Fact }) {
  return <p>
    {fact.text} Source checked <time dateTime={fact.date}>{fact.date}</time>
    {" · "}<a className="underline" href={fact.url} rel="noreferrer">{fact.label}</a>
  </p>;
}

type GuideLink = { slug: string; title: string; guideHref: string };

function ComparisonCard({ guide }: { guide: GuideLink }) {
  const profile = guideProfile(guide.slug);
  return <article className={`card ${styles.card}`}>
    <h3><a href={guide.guideHref}>{guide.title}</a></h3>
    <dl className={styles.details}>
      {evidenceKeys.map((key) => <div key={key}>
        <dt className="font-semibold">{factLabels[key]}</dt>
        <dd>{profile[key] ? <Evidence fact={profile[key]} /> : "Unknown in this comparison."}</dd>
      </div>)}
    </dl>
  </article>;
}

export function GuideComparison({ guides }: { guides: readonly GuideLink[] }) {
  const [left, setLeft] = useState("");
  const [right, setRight] = useState("");
  const [rule, setRule] = useState<keyof typeof householdRules>("");
  const a = guides.find(({ slug }) => slug === left);
  const b = guides.find(({ slug }) => slug === right);
  const matches = a && b && a.slug === b.slug;
  return <section aria-labelledby="guide-comparison">
    <h2 id="guide-comparison">Compare before allowing an app</h2>
    <p>Check the rules for your region, account and device. An age requirement, content rating and household decision answer different questions.</p>
    <div className={styles.grid}>
      <label>First guide
        <select className={styles.field} value={left} onChange={(event) => setLeft(event.target.value)}>
          <option value="">Choose a guide</option>
          {guides.map((guide) => <option key={guide.slug} value={guide.slug}>{guide.title}</option>)}
        </select>
      </label>
      <label>Second guide
        <select className={styles.field} value={right} onChange={(event) => setRight(event.target.value)}>
          <option value="">Choose a guide</option>
          {guides.map((guide) => <option key={guide.slug} value={guide.slug}>{guide.title}</option>)}
        </select>
      </label>
    </div>
    <p role="status">{matches ? "Choose a different second guide to compare." : a && b ? `Comparing ${a.title} and ${b.title}.` : "Choose up to two guides."}</p>
    <div className={styles.grid}>
      {a && <ComparisonCard guide={a} />}
      {b && !matches && <ComparisonCard guide={b} />}
    </div>
    <label>Household rule to preview
      <select className={styles.field} value={rule} onChange={(event) => setRule(event.target.value as typeof rule)}>
        <option value="">Choose a rule to discuss</option>
        <option value="contact">People and chat</option>
        <option value="spending">Purchases and gifts</option>
        <option value="use">Purpose and review</option>
      </select>
    </label>
    <p role="status">{rule && householdRules[rule]}</p>
    <p><a href="/library/tools/new-app-decision">Open the new-app decision worksheet</a></p>
  </section>;
}

const mismatchLabels = {
  version: "Software version differs",
  "missing-menu": "Menu is missing or greyed out",
  account: "Account type differs",
  region: "Region differs",
};

export function DeviceHelp({ pairings }: { pairings: readonly Pairing[] }) {
  const [phone, setPhone] = useState("");
  const [mismatch, setMismatch] = useState<keyof typeof mismatchRoutes | "">("");
  const pairing = pairings.find(({ id }) => id === phone);
  return <section aria-labelledby="device-walkthrough">
    <h2 id="device-walkthrough">Device walkthrough and missing settings</h2>
    <label>Phone pairing
      <select className={styles.field} value={phone} onChange={(event) => setPhone(event.target.value)}>
        <option value="">Choose a pairing</option>
        {pairings.map(({ id, title }) => <option key={id} value={id}>{title}</option>)}
        <option value="other">Another pairing or device</option>
      </select>
    </label>
    {pairing && <div className={`card ${styles.card}`}>
      <h3>{pairing.title}</h3>
      <ul className={styles.list}>{[...pairing.where, ...pairing.cannot, ...(pairing.stepsNote ? [pairing.stepsNote] : [])]
        .map((line) => <li key={line}>{line}</li>)}</ul>
      {pairing.notSaid.map(({ text, link }) => <p key={text}>{text} <a href={link.url} rel="noreferrer">{link.label}</a></p>)}
      <p>Source checked <time dateTime={pairing.lastChecked}>{pairing.lastChecked}</time></p>
      <p><a href={pairing.source} rel="noreferrer">Open {pairing.childPhone === "iphone" ? "iPhone · Apple Screen Time" : pairing.parentPhone === "none" ? "Android · on-device parental controls (PIN)" : "Android · Google Family Link"} provider setup instructions</a></p>
      <p>For this selection: {pairing.title}. Read the pairing limits above before following the provider’s steps. This opens official help, without loading or changing your saved household answers.</p>
    </div>}
    {!pairing && <p role="status">{phone ? "Pairing coverage is unknown for this setup. Use the maker’s instructions for the exact device and account." : "Choose a pairing to see its route and limits."}</p>}
    <p>Device, software version and account eligibility have not been checked on your phone. Source dates record the earlier source consultation, not a real-device test. If help is unavailable offline, leave the setting unconfirmed and return when connected.</p>
    <aside aria-label="Separate saved household plan">
      <h3>Separate saved household plan</h3>
      <p><Link prefetch={false} href="/library/first-phone">Open the saved household first-phone walkthrough</Link></p>
      <p>This uses the family answers already saved in this browser, which may describe a different phone. Your selection above is not carried into that plan. If no answers are saved, the walkthrough asks you to answer the four questions first.</p>
    </aside>
    <label>What differs on your screen?
      <select className={styles.field} value={mismatch} onChange={(event) => setMismatch(event.target.value as typeof mismatch)}>
        <option value="">Choose what differs</option>
        {(Object.keys(mismatchRoutes) as (keyof typeof mismatchRoutes)[]).map((key) =>
          <option value={key} key={key}>{mismatchLabels[key]}</option>)}
      </select>
    </label>
    <p role="status">{mismatch && mismatchRoutes[mismatch]}</p>
    <ul>
      <li><a href="/library/platforms/game-consoles">Console setup guide</a></li>
      <li><a href="/library/platforms/windows-family-safety">Windows computer guide</a></li>
      <li><a href="/library/platforms/chromebook">Chromebook guide</a></li>
      <li><a href="/library/platforms/school-devices">School-managed devices guide</a></li>
      <li><a href="/library/platforms/broadband-router">Home router guide</a></li>
    </ul>
  </section>;
}

export function GameSetup() {
  const [game, setGame] = useState<keyof typeof gaming | "">("");
  return <section aria-labelledby="gaming-setup">
    <h2 id="gaming-setup">Gaming and spending setup</h2>
    <label>Game and account
      <select className={styles.field} value={game} onChange={(event) => setGame(event.target.value as typeof game)}>
        <option value="">Choose a game</option>
        <option value="roblox">Roblox with a linked parent account</option>
        <option value="fortnite">Fortnite with Epic parental controls</option>
      </select>
    </label>
    {game && <ul className={styles.list}>
      {gaming[game].map((fact) => <li key={fact.text}><Evidence fact={fact} /></li>)}
    </ul>}
    <p>Use the account’s settings screen to confirm each available control. Console, region and account features can differ.</p>
    <p><a href="/library/tools/gaming-spending">Open the gaming spending worksheet</a></p>
  </section>;
}

export function DevicePreparation() {
  const [occasion, setOccasion] = useState<"device" | "trip">("device");
  const [marks, setMarks] = useState<Partial<Record<typeof occasion, Partial<Record<(typeof preparation)[number]["id"], boolean>>>>>({});
  const done = marks[occasion] ?? {};
  const steps = preparation.filter(({ id }) => id !== "connection" || occasion === "trip");
  return <section aria-labelledby="device-preparation">
    <h2 id="device-preparation">New device and travel checklist</h2>
    <label>Prepare for
      <select className={styles.field} value={occasion} onChange={(event) => setOccasion(event.target.value as typeof occasion)}>
        <option value="device">A new device</option>
        <option value="trip">A trip</option>
      </select>
    </label>
    <ol className={styles.details}>
      {steps.map(({ id, title, action, check }) => <li key={id} className="card">
        <h3>{title}</h3>
        <Evidence fact={action} />
        <p>{check}</p>
        <label className={styles.check}>
          <input type="checkbox" checked={done[id] ?? false}
            onChange={(event) => setMarks({ ...marks, [occasion]: { ...done, [id]: event.target.checked } })} />
          {done[id] ? "Marked complete by you" : "Mark complete"}<span className={styles.visuallyHidden}> · {title}</span>
        </label>
      </li>)}
    </ol>
  </section>;
}
