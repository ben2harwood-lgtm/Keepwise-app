import React from "react";
import type { Route } from "./types";

/** Embeds a session's steps as inert JSON for SessionPlayer to read when a route is chosen. */
export function SessionData({ id, routes }: { id: string; routes: readonly Route[] }) {
  const json = JSON.stringify(routes).replace(/</g, "\\u003c");
  return <script id={id} type="application/json" dangerouslySetInnerHTML={{ __html: json }} />;
}

export function summaries(routes: readonly Route[]) {
  return routes.map(({ id, name, ages, how }) => ({ id, name, ages, how }));
}
