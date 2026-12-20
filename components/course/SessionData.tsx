import React from "react";
import { RECAP_TITLE } from "./two-part";
import type { Route } from "./types";

/** Server-side switch shared by the player payload and the printable key. */
export function consequencesEnabled() {
  return process.env.KEEPWISE_COURSE_CONSEQUENCES === "1" || process.env.NEXT_PUBLIC_COURSE_FULL === "1";
}

/** Embeds a session's steps as inert JSON for SessionPlayer to read when a route is chosen. */
export function SessionData({ id, routes }: { id: string; routes: readonly Route[] }) {
  const omitScenes = (key: string, value: unknown) => key === "consequence" ? undefined : value;
  const json = JSON.stringify(routes, consequencesEnabled() ? undefined : omitScenes).replace(/</g, "\\u003c");
  return <script id={id} type="application/json" dangerouslySetInnerHTML={{ __html: json }} />;
}

export function summaries(routes: readonly Route[]) {
  return routes.map(({ id, name, ages, how, steps }) => ({
    id, name, ages, how,
    recap: steps.findIndex(step => step.title === RECAP_TITLE),
    later: steps.findIndex(step => step.title === "A week later"),
  }));
}
