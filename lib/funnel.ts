import { oneOf } from "../contracts/primitives";
import { isLaunchPath, isStudyBuild } from "./launch";
import { isFreeSitePath } from "./release";

export function funnelEnabled() {
  return process.env.NEXT_PUBLIC_FUNNEL_COUNTS === "1" && !isStudyBuild();
}

// Fixed names only. The page is checked locally and never sent with the event.
const paths = [
  ["/code-word", "code_word"], ["/family-pact", "family_pact"],
  ["/start", "start"], ["/plan", "plan"], ["/sample", "sample"], ["/checklist", "checklist"],
] as const;

export const FUNNEL_EVENTS = [
  ...paths.flatMap(([, tool]) => [`view_${tool}`, `share_${tool}`] as const),
  "card_printed", "opt_in_confirmed",
] as const;
export type FunnelEvent = (typeof FUNNEL_EVENTS)[number];
export const isFunnelEvent = oneOf(FUNNEL_EVENTS);

export function toolFor(pathname: string) {
  if (!isFreeSitePath(pathname) || !isLaunchPath(pathname)) return;
  return paths.find(([path]) => path === pathname)?.[1];
}

/** The server can verify the named tool is open. Only the browser knows the current page. */
export function matchesTool(type: FunnelEvent, pathname?: string) {
  return paths.some(([path, tool]) =>
    (pathname === undefined || path === pathname) &&
    (type === `view_${tool}` || type === `share_${tool}` || (type === "card_printed" && path === "/code-word")) &&
    isFreeSitePath(path) && isLaunchPath(path));
}
