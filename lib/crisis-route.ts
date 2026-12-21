/**
 * Crisis route (red-team 18 Dec, findings L2 and F2): the home and /start links to the child threatened or
 * blackmailed steps, the steps themselves on /emergency, and the reworded /first-hour screenshot line.
 *
 * Dark: default OFF. Its wording is registered as pending-ben claims (CLM-2100, CLM-2101, CLM-2103, CLM-2112)
 * and waits for Ben and the independent safeguarding editor check (docs/LANES.md). Pending claims never render
 * on a public build, so CRISIS_ROUTE_PREVIEW=1 shows it on a local development or test server only.
 * A production build, the R0 free site and the preview site never show it, whatever the setting.
 * To release it after approval: mark the claims approved and delete this switch.
 */
type Env = Record<string, string | undefined>;

export function crisisRouteEnabled(env: Env = process.env): boolean {
  return env.CRISIS_ROUTE_PREVIEW?.trim() === "1" && (env.NODE_ENV === "development" || env.NODE_ENV === "test");
}
