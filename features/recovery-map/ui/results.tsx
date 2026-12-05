"use client";

import React, { useId, useMemo, useState } from "react";
import { availability, findCycles, mappedItems, previewRemoval, requirements, simulateLoss, singlePoints } from "../logic/simulate";
import { accessKey, certainty, items, owners, purposes, recipients, resources, routeKey, type Access, type ItemId, type RecoveryMap, type Route } from "../state";
import type { LocationSource } from "./screen";
import styles from "./screen.module.css";

export function RouteDescription({ route }: { route: Route }) {
  return <>{items[route.target]} depends on {requirements(route).map((id) => items[id]).join(" and ")}
    {" ("}{certainty[route.certainty]}{")"}</>;
}

export function LossResults({ map }: { map: RecoveryMap }) {
  const heading = useId();
  const [chosen, setChosen] = useState<ItemId | "">("");
  const mapped = useMemo(() => mappedItems(map), [map]);
  const lost = chosen || undefined;
  const result = simulateLoss(map, lost);
  const { cycles, points } = useMemo(() => ({ cycles: findCycles(map), points: singlePoints(map) }), [map]);

  return <section aria-labelledby={heading}>
    <h2 id={heading}>What if I lose access?</h2>
    <div className={styles.fields}>
      <label>Make one item unavailable
        <select value={chosen} onChange={(event) => setChosen(event.target.value as ItemId | "")}>
          <option value="">No loss · current map</option>
          {Object.entries(items).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
    </div>
    <p role="status">{lost ? `Showing the model without ${items[lost].toLowerCase()}.` : "Showing the current map."}</p>
    <p>Your provider decides whether recovery is possible. Unrecorded details and uncertain routes can change the result.</p>
    {mapped.length === 0 && <p>Add a recovery route or choose a starting point to see how the map responds.</p>}
    <ul>
      {mapped.map((id) => {
        const path = result.path(id);
        const routes = map.routes.filter((route) => route.target === id);
        return <li key={id}>
          <strong>{items[id]}</strong> · {availability[result.status(id)]}
          {path.starts.length > 0 && <p>Independent starting points in this model: {path.starts.map((start) => items[start]).join(", ")}.</p>}
          {path.routes.length > 0 && <details>
            <summary>Show the available chain for {items[id].toLowerCase()}</summary>
            <ul>{path.routes.map((route) => <li key={routeKey(route)}><RouteDescription route={route} /></li>)}</ul>
          </details>}
          {routes.length > 0 && <ul>{routes.map((route) => <li key={routeKey(route)}>
            <RouteDescription route={route} /> · {result.routeStatus(route)}
          </li>)}</ul>}
        </li>;
      })}
    </ul>
    {cycles.length > 0 && <div>
      <h3>Circular routes in your map</h3>
      <ul>{cycles.map((cycle) => {
        const chain = [items[cycle[0].route.target], ...cycle.map(({ next }) => items[next])].join(" → ");
        const kind = cycle.some(({ route }) => route.certainty === "unknown") ? "Uncertain loop" : "Recorded loop";
        return <li key={cycle.map(({ route, next }) => `${routeKey(route)}:${next}`).join("|")}>{kind} · {chain}</li>;
      })}</ul>
      <p>Review whether any item in the loop could be reached through an independent route.</p>
    </div>}
    {points.length > 0 && <div>
      <h3>Dependencies to review</h3>
      <ul>{points.map(({ lost: dependency, affected }) => <li key={dependency}>
        Without {items[dependency].toLowerCase()}, these lose their known routes: {affected.map((id) => items[id]).join(", ")}.
      </li>)}</ul>
      <p>Review what each affected item depends on and which alternatives the provider currently offers.</p>
    </div>}
  </section>;
}

export function AccessResult({ map, selected, locationSources }: { map: RecoveryMap; selected: Access; locationSources: LocationSource[] }) {
  const preview = previewRemoval(map.access, selected);
  const role = selected.recipient;
  const recoveryRoutes = selected.resource === "recovery-role" && (role === "usual-helper" || role === "backup-helper")
    ? map.routes.filter((route) => requirements(route).includes(role))
    : [];
  return <div className={styles.preview}>
    <h3>Removal preview</h3>
    <p>This preview leaves out one connection for {resources[selected.resource].toLowerCase()} and {recipients[role].toLowerCase()}.
      {selected.certainty === "unknown" && " Whether the selected connection exists is unknown."}
    </p>
    <p>Selected connection · Owner: {owners[selected.owner]} · Reason: {purposes[selected.purpose]} · Review: {selected.reviewOn
      ? <time dateTime={selected.reviewOn}>{selected.reviewOn}</time> : "Date unknown"}</p>
    {preview.sameRole.length > 0
      ? <ul>{preview.sameRole.map((entry) => <li key={accessKey(entry)}>
        Another entry with this role remains in the model · {certainty[entry.certainty]} · Owner: {owners[entry.owner]} · Reason: {purposes[entry.purpose]}
      </li>)}</ul>
      : <p>The map records no other connection for this resource and role. Other access may exist.</p>}
    {preview.unknownRole && <p>The map also has an entry with an unknown recipient for this resource.</p>}
    {recoveryRoutes.length > 0 && <div>
      <p>These recovery routes also use this helper role. Try making the helper unavailable in the loss simulator to explore that impact.</p>
      <ul>{recoveryRoutes.map((route) => <li key={routeKey(route)}><RouteDescription route={route} /></li>)}</ul>
    </div>}
    <p>Review the owner, who still needs access, and what they could lose in the provider’s own settings before making a real change.
      Access through other roles and copies already made are unknown.</p>
    {selected.resource === "location" && locationSources.length > 0 && <ul>
      {locationSources.map(({ label, url, checked }) => <li key={url}>
        <a href={url} rel="noreferrer">{label}</a> · Source checked <time dateTime={checked}>{checked}</time>
      </li>)}
    </ul>}
  </div>;
}
