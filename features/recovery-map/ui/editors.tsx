"use client";

import React, { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { mappedItems, requirements } from "../logic/simulate";
import {
  accessKey, certainty, items, MAX_ACCESS, MAX_ROUTES, owners, purposes, recipients, resources, routeKey, startingPoints,
  type Access, type ItemId, type RecoveryMap, type Route,
} from "../state";
import { CHILDLINE_UNDER_19, TOOL_SAFETY_LINES } from "../../../lib/safety/tool-lines";
import { AccessResult, RouteDescription } from "./results";
import type { ChangeMap, LocationSource } from "./screen";
import styles from "./screen.module.css";

type EditorProps = { map: RecoveryMap; change: ChangeMap };

function fields(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  return new FormData(event.currentTarget);
}

function options(labels: Record<string, string>) {
  return Object.entries(labels).map(([id, label]) => <option key={id} value={id}>{label}</option>);
}

export function RecoveryRoutes({ map, change }: EditorProps) {
  const heading = useId();
  const [point, setPoint] = useState<ItemId>("primary-phone");
  const [edit, setEdit] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const editor = useRef<HTMLFormElement>(null);
  useEffect(() => { if (edit) editor.current?.querySelector("select")?.focus(); }, [edit]);
  const route = map.routes.find((entry) => routeKey(entry) === edit);
  const mapped = mappedItems(map);
  return <section aria-labelledby={heading}>
    <h2 id={heading}>Recovery routes</h2>
    <p>Choose what you could still use on its own. Add a separate route for each alternative, and a second requirement only when both are needed.</p>
    <div className={styles.fields}>
      <label>Device, account or role
        <select value={point} onChange={(event) => setPoint(event.target.value as ItemId)}>{options(items)}</select>
      </label>
      <label>Starting availability
        <select value={map.startingPoints[point] ?? ""} onChange={(event) => {
          const value = event.target.value as keyof typeof startingPoints | "";
          change((current) => {
            const next = { ...current.startingPoints };
            if (value) next[point] = value;
            else delete next[point];
            return { ...current, startingPoints: next };
          });
        }}>
          <option value="">Unrecorded</option>
          {options(startingPoints)}
        </select>
      </label>
    </div>
    {mapped.length > 0 && <ul>
      {mapped.map((id) => {
        const start = map.startingPoints[id];
        return <li key={id}>{items[id]} · {start ? startingPoints[start] : "Starting availability unrecorded"}</li>;
      })}
    </ul>}
    {/* Closed until wanted, so the results stay near the top (21 Dec review: the page was 5,700px tall). */}
    <details className={styles.editor} open={open || !!route} onToggle={(event) => {
      const now = event.currentTarget.open;
      setOpen(now);
      if (!now && route) { setEdit(null); setError(""); }
    }}>
    <summary>{route ? "Change this route" : "Add a recovery route"}</summary>
    <form ref={editor} className={styles.fields} key={route ? JSON.stringify(route) : "new-route"} onSubmit={(event) => {
      const form = fields(event);
      const next: Route = {
        target: form.get("target") as ItemId,
        required: form.get("required") as ItemId,
        also: (form.get("also") || null) as ItemId | null,
        certainty: form.get("certainty") as Route["certainty"],
      };
      if (next.required === next.also) {
        setError("Choose two different requirements, or leave the second empty.");
        return;
      }
      const key = routeKey(next);
      if (map.routes.some((entry) => routeKey(entry) === key && routeKey(entry) !== edit)) {
        setError("That route is already in your map. Use its edit button to change what you know about it.");
        return;
      }
      change((current) => ({
        ...current,
        routes: [...current.routes.filter((entry) => routeKey(entry) !== edit), next],
      }));
      setError("");
      setEdit(null);
    }}>
      {route && <p>Editing route: <RouteDescription route={route} /></p>}
      <label>What needs this route?
        <select name="target" defaultValue={route?.target ?? "primary-email"}>{options(items)}</select>
      </label>
      <label>First requirement
        <select name="required" defaultValue={route?.required ?? "primary-phone"}>{options(items)}</select>
      </label>
      <label>Second requirement, if both are needed
        <select name="also" defaultValue={route?.also ?? ""}><option value="">None</option>{options(items)}</select>
      </label>
      <label>How sure are you about the route?
        <select name="certainty" defaultValue={route?.certainty ?? "unknown"}>{options(certainty)}</select>
      </label>
      <button disabled={map.routes.length >= MAX_ROUTES && !route}>{route ? "Save route" : "Add recovery route"}</button>
      {route && <button type="button" onClick={() => { setEdit(null); setError(""); }}>Cancel route edit</button>}
      <p role="status">{error || (map.routes.length >= MAX_ROUTES ? "Your map has the maximum of 24 routes." : "")}</p>
    </form>
    </details>
    <ul>
      {map.routes.map((entry) => {
        const key = routeKey(entry);
        const via = requirements(entry).map((id) => items[id]).join(" and ");
        return <li key={key}>
          <RouteDescription route={entry} />
          <div className={styles.actions}>
            <button type="button" aria-label={`Edit route for ${items[entry.target]} via ${via}`}
              onClick={() => { setError(""); setEdit(key); }}>Edit</button>
            <button type="button" aria-label={`Remove from map: route for ${items[entry.target]} via ${via}`}
              onClick={() => {
                if (edit === key) setEdit(null);
                setError("");
                change((current) => ({ ...current, routes: current.routes.filter((other) => routeKey(other) !== key) }));
              }}>Remove from map</button>
          </div>
        </li>;
      })}
    </ul>
  </section>;
}

export function AccessMap({ map, change, locationSources }: EditorProps & { locationSources: LocationSource[] }) {
  const heading = useId();
  const [edit, setEdit] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [support, setSupport] = useState(false);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const editor = useRef<HTMLFormElement>(null);
  useEffect(() => { if (edit && !support) editor.current?.querySelector("select")?.focus(); }, [edit, support]);
  const edited = map.access.find((entry) => accessKey(entry) === edit);
  const selected = map.access.find((entry) => accessKey(entry) === preview);

  return <section aria-labelledby={heading}>
    <h2 id={heading}>Access connections</h2>
    {/* shared-words.md item 1, word for word, before anything here that leads to a real change of access. */}
    <p><strong>{TOOL_SAFETY_LINES.WATCHED}</strong></p>
    <p>Record what a role can access, who owns that access, why it exists and when to review it. A review date is a reminder to check; it does not send a notification.</p>
    {support ? <div>
      {/* Astra A10 J01-12 (26 Dec): Wales first, with its own number, and direct links to each nation's service in
          place of GOV.UK's list, which still shows a wrong Wales number. Words as the emergency thread's shared helpline
          list (emergency-pages/practice-fixes/chosen-words-2026-12-26.md). Sources checked 26 December 2026. */}
      <p>Specialist support for pressure or controlling behaviour. Calls are free.</p>
      <ul>
        <li><a href="https://www.gov.wales/live-fear-free/contact-live-fear-free" rel="noreferrer">Wales — Live Fear Free, 0808 80 10 800, free, 24 hours</a></li>
        <li><a href="https://www.nationaldahelpline.org.uk/" rel="noreferrer">England, for women: 0808 2000 247</a></li>
        <li><a href="https://www.victimsupport.org.uk/crime-info/types-crime/domestic-abuse/" rel="noreferrer">England, for anyone, including men: Victim Support, 0808 168 9111</a></li>
        <li><a href="https://sdafmh.org.uk/" rel="noreferrer">Scotland, for anyone: 0800 027 1234</a></li>
        <li><a href="https://dsahelpline.org/" rel="noreferrer">Northern Ireland, for anyone aged 18 or over: 0808 802 1414</a></li>
      </ul>
      <p>{CHILDLINE_UNDER_19}</p>
      <p><a href="/emergency">Get urgent help</a></p>
      <button type="button" onClick={() => setSupport(false)}>Return to access map</button>
    </div> : <>
      <button type="button" onClick={() => { setPreview(null); setSupport(true); }}>Find specialist support for a sensitive change</button>
      <details className={styles.editor} open={open || !!edited} onToggle={(event) => {
        const now = event.currentTarget.open;
        setOpen(now);
        if (!now && edited) { setEdit(null); setError(""); }
      }}>
      <summary>{edited ? "Change this connection" : "Add an access connection"}</summary>
      <form ref={editor} className={styles.fields} key={edited ? JSON.stringify(edited) : "new-access"} onSubmit={(event) => {
        const form = fields(event);
        const next: Access = {
          resource: form.get("resource") as Access["resource"],
          recipient: form.get("recipient") as Access["recipient"],
          owner: form.get("owner") as Access["owner"],
          purpose: form.get("purpose") as Access["purpose"],
          reviewOn: (form.get("reviewOn") || null) as string | null,
          certainty: form.get("certainty") as Access["certainty"],
        };
        const key = accessKey(next);
        if (map.access.some((entry) => accessKey(entry) === key && accessKey(entry) !== edit)) {
          setError("That connection is already in your map. Use its edit button to change its review date or certainty.");
          return;
        }
        change((current) => ({
          ...current,
          access: [...current.access.filter((entry) => accessKey(entry) !== edit), next],
        }));
        setError("");
        setEdit(null);
      }}>
        {edited && <p>Editing connection: {resources[edited.resource]} for {recipients[edited.recipient]} · Owner: {owners[edited.owner]} · Reason: {purposes[edited.purpose]}</p>}
        <label>Resource<select name="resource" defaultValue={edited?.resource ?? "invitation"}>{options(resources)}</select></label>
        <label>Recipient role<select name="recipient" defaultValue={edited?.recipient ?? "unknown"}>{options(recipients)}</select></label>
        <label>Owner<select name="owner" defaultValue={edited?.owner ?? "unknown"}>{options(owners)}</select></label>
        <label>Reason<select name="purpose" defaultValue={edited?.purpose ?? "unknown"}>{options(purposes)}</select></label>
        <label>Review date
          <input name="reviewOn" type="date" min="0100-01-01" max="9999-12-31" defaultValue={edited?.reviewOn ?? ""} />
        </label>
        <label>How sure are you about this access?
          <select name="certainty" defaultValue={edited?.certainty ?? "unknown"}>{options(certainty)}</select>
        </label>
        <button disabled={map.access.length >= MAX_ACCESS && !edited}>{edited ? "Save connection" : "Add access connection"}</button>
        {edited && <button type="button" onClick={() => { setEdit(null); setError(""); }}>Cancel connection edit</button>}
        <p role="status">{error || (map.access.length >= MAX_ACCESS ? "Your map has the maximum of 16 access connections." : "")}</p>
      </form>
      </details>
      <ul>
        {map.access.map((entry) => {
          const key = accessKey(entry);
          const label = `${resources[entry.resource]} for ${recipients[entry.recipient]}`;
          const connection = `${label}, owner: ${owners[entry.owner]}, reason: ${purposes[entry.purpose]}`;
          return <li key={key}>
            <strong>{label}</strong> · {certainty[entry.certainty]}<br />
            Owner · {owners[entry.owner]}<br />
            Reason · {purposes[entry.purpose]}<br />
            Review · {entry.reviewOn ? <time dateTime={entry.reviewOn}>{entry.reviewOn}</time> : "Date unknown"}
            <div className={styles.actions}>
              <button type="button" aria-label={`Preview removal of ${connection}`}
                onClick={() => setPreview(key)}>Preview removal</button>
              <button type="button" aria-label={`Edit ${connection}`}
                onClick={() => { setError(""); setEdit(key); }}>Edit</button>
              <button type="button" aria-label={`Delete map entry: ${connection}`}
                onClick={() => {
                  if (edit === key) setEdit(null);
                  if (preview === key) setPreview(null);
                  setError("");
                  change((current) => ({ ...current, access: current.access.filter((other) => accessKey(other) !== key) }));
                }}>Delete map entry</button>
            </div>
          </li>;
        })}
      </ul>
      <div aria-live="polite">
        {selected && <AccessResult map={map} selected={selected} locationSources={locationSources} />}
      </div>
      <p>Deleting a map entry only changes this browser’s record. Real access can change through the provider or service.</p>
    </>}
  </section>;
}
