"use client";

import Link from "next/link";
import React, { useId, useRef, useState } from "react";
import { memberButton } from "../../../lib/member/ui";
import type { DeviceId } from "../../../lib/household/catalogue";
import type { MemberSchema } from "../../../lib/member/types";
import { CheckedOn, NorthernIreland101, SourceLinks, printOpen } from "../../_kit/checked";
import { firstMatching, useChildrenUse, usualOrder } from "../../_kit/family-map";
import { MapChoice } from "../../_kit/map-choice";
import styles from "../../_kit/fact-guide.module.css";
import {
  AGE_ADVICE, BEFORE_YOU_PAY, NEEDS, NEED_IDS, SETUP_GUIDES, STATUS_LABELS, checkedOn, sources, tools, type Answer, type NeedId,
} from "../tools";

const Status = ({ answer }: { answer: Answer }) =>
  <strong className={styles.status} data-status={answer.status}>{STATUS_LABELS[answer.status]}</strong>;

/** Before the results when a parent picks that need, and in the advice below when they haven't. */
const LocationNote = () => <p className={styles.note}><strong>Before you share a location:</strong> a phone’s location can be wrong or out of date. It can also show where another home is, and other people may see when someone stops sharing. If changing it could put anyone at risk, get advice first, from a device they can’t check.</p>;
const MessagesNote = () => <div className={styles.note}>
  <p><strong>Before you read their messages:</strong> reading a child’s messages also means reading their friends’ messages. If you’re thinking about it, talk to your child first and say why you’re worried. Ask about the part that worries you, instead of reading everything.</p>
  <p>If a message might have a nude or sexual picture or video of anyone under 18, don’t ask your child to open it or show you. They can tell you what happened. Don’t open, save, screenshot, copy, download or forward a nude or sexual image or video of an under-18, and don’t ask a child to show or resend it. If you already have it, in a message or on your device, ask the police straight away what to do with it, and don’t keep it longer than they tell you to.</p>
</div>;

/** No prefetch: which guides load early would tell the server which devices are on the map. */
const GuideLinks = ({ guides }: { guides: typeof SETUP_GUIDES }) =>
  <ul className={styles.links}>{guides.map(({ href, label }) => <li key={href}><Link href={href} prefetch={false}>{label}</Link></li>)}</ul>;

export function MonitoringApps({ today, initialNeed = null, mapDevices = [], mapUnread = false, initialShowMap = false }: { today: string; initialNeed?: NeedId | null; mapDevices?: readonly DeviceId[]; mapUnread?: boolean; initialShowMap?: boolean }) {
  const [need, setNeed] = useState<NeedId | null>(initialNeed);
  const [showMap, setShowMap] = useState(initialShowMap);
  const devices = showMap ? mapDevices : [];
  const group = useId();
  const onMap = (entry: { devices: DeviceId[] }) => entry.devices.some((id) => devices.includes(id));
  const shown = firstMatching(tools, onMap);
  const matched = SETUP_GUIDES.some(onMap);
  const first = matched ? SETUP_GUIDES.filter(onMap) : SETUP_GUIDES.slice(0, 2);
  const root = useRef<HTMLDivElement>(null);

  return <div ref={root} className={styles.guide}>
    <div className={styles.urgent}>
      <p>If anyone is in immediate danger or someone is threatening violence, call 999 now.</p>
      <p><strong>Is your child missing?</strong> Call 999 now if they’re a young child, may be in danger, or you’re not sure. Otherwise call 101 now. You don’t have to wait 24 hours.</p>
      <NorthernIreland101 />
      <p>Do you suspect online child sexual abuse or grooming? Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now, or a serious crime is about to happen or has just happened. If it isn’t an emergency, call the police on 101 now.</p>
      <p>For other concerns about something that’s happened, <a href="/emergency">see Emergency help</a>. An app won’t be quick enough.</p>
    </div>
    <p className={styles.summary}>No app shows you everything, and none replaces your child being able to come to you. The controls already on the phone are free, so start there.</p>
    <div id="set-up-guides" className="no-print">
    <MapChoice what="devices" shown={showMap} found={matched || tools.some(onMap)} unread={mapUnread} onChange={setShowMap} />
    <p>{matched ? "These guides may help with the devices on your household map:" : "Our guides show you how to set them up:"}</p>
    <GuideLinks guides={first} />
    <details className={styles.more}><summary>Set-up guides for other devices</summary><GuideLinks guides={SETUP_GUIDES.filter((guide) => !first.includes(guide))} /></details>
    </div>
    <CheckedOn checkedOn={checkedOn} today={today} />

    <fieldset className={`kw-glass ${styles.picker} no-print`}>
      <legend>What do you want help with?</legend>
      <div className={`${styles.options} ${styles.wide}`}>{NEED_IDS.map((id) => <label key={id} className={styles.option}>
        <input type="radio" name={group} checked={need === id} onChange={() => setNeed(id)} /><span>{NEEDS[id]}</span>
      </label>)}</div>
    </fieldset>
    <p role="status" className="visually-hidden">{need && `Showing what each app does for: ${NEEDS[need]}.`}</p>
    {need && <>
      <h2>{NEEDS[need]}</h2>
      {need === "location" && <LocationNote />}
      {need === "messages" && <MessagesNote />}
      <ul className={styles.ordered}>{shown.map((tool) => <li key={tool.id} style={usualOrder(tools.indexOf(tool))}><strong>{tool.name}</strong> <Status answer={tool.needs[need]} /> {tool.needs[need].text}</li>)}</ul>
    </>}

    <h2>Tell your child first</h2>
    <p>We suggest you never hide it. Children who find out they’ve been watched in secret may stop telling you things. Action for Children suggests telling your child what you check and why. It says to look without their agreement only if you think they’re at risk of harm, and that risk outweighs their reaction. If you think they’re at risk, get advice about that first. Never use your child’s device to check on another adult. If a court order covers your child, follow it.</p>
    <p>The UK’s data protection regulator says apps should make it obvious to a child when a parent is monitoring them.</p>
    <blockquote className={styles.note}>
      <p><strong>You could say</strong></p>
      <p>“I’d like to put this on your phone. Here’s what I’ll be able to see, and what I won’t. Is there anything you’d want to stay private? We’ll look at it again in three months, or sooner if it worries you. If something’s wrong and you can’t tell me, you can tell a teacher or another adult you trust.”</p>
    </blockquote>
    {need !== "location" && <LocationNote />}
    {need !== "messages" && <MessagesNote />}
    <h3>What fits their age</h3>
    <ul>{AGE_ADVICE.map(({ title, text }) => <li key={title}><strong>{title}.</strong> {text}</li>)}</ul>
    <SourceLinks ids={["mon-action-for-children", "mon-internet-matters", "mon-ico-standard-11"]} sources={sources} />

    <h2>Six tools, one at a time</h2>
    <div className={styles.ordered}>{shown.map((tool) => <details key={tool.id} className={styles.card} style={usualOrder(tools.indexOf(tool))}>
      <summary><h3>{tool.name}</h3><span className={styles.maker}>{tool.kind}</span>{onMap(tool) && <span className="no-print"><strong className={styles.status}>Free controls for a device on your household map</strong></span>}</summary>
      <dl>
        {NEED_IDS.map((id) => <div key={id}><dt>{NEEDS[id]}</dt><dd><Status answer={tool.needs[id]} /> {tool.needs[id].text}</dd></div>)}
        <div><dt>What your child sees</dt><dd>{tool.child}</dd></div>
        <div><dt>Does it work in the UK?</dt><dd>{tool.uk}</dd></div>
      </dl>
      <h4>What it misses</h4>
      <ul>{tool.misses.map((text) => <li key={text}>{text}</li>)}</ul>
      <p><a href={sources[tool.start.source].href} rel="noreferrer">{tool.start.text}</a></p>
      <SourceLinks ids={tool.sources} sources={sources} />
    </details>)}</div>

    <h2>Others you may see</h2>
    <p>You may see <strong>Bark</strong> recommended. Its own help page says it’s only available in the United States, Australia and South Africa, so it isn’t an option in the UK for now.</p>
    <SourceLinks ids={["mon-bark-countries"]} sources={sources} />
    <p>We haven’t looked into every monitoring app. Avoid any that promises to watch someone in secret.</p>

    <h2>Before you pay for one</h2>
    <ul>{BEFORE_YOU_PAY.map((text) => <li key={text}>{text}</li>)}</ul>

    <p className={`${styles.summary} no-print`}>Next: <a href="#set-up-guides">set up the free controls on your child’s device</a>.</p>
    <div className={`${styles.actions} no-print`}>
      <button type="button" className="button button-secondary" style={memberButton} data-kw-print onClick={() => printOpen(root.current)}>Print this guide</button>
    </div>
  </div>;
}

export default function MonitoringForFamily({ today, baseSchema }: { today: string; baseSchema: MemberSchema }) {
  const { use, readError } = useChildrenUse(baseSchema);
  return <MonitoringApps today={today} mapDevices={use?.devices} mapUnread={readError} />;
}
