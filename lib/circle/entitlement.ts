import type { AccessUser } from "../access";
import { isPreviewSite } from "../preview";
import { isFreeSiteOnly } from "../release";

export const circleLimits = { households: 4, adults: 8, phaseHouseholds: 2 } as const;

// No plan grants this. Only named, verified local test logins, even if Plus goes on sale.
const testers = () => (process.env.CIRCLE_TEST_ADULTS ?? "").split(",").map(s => s.trim().toLowerCase()).filter(Boolean);

export function circleEnabled() {
  return (process.env.NODE_ENV === "development" || process.env.NODE_ENV === "test") &&
    !isFreeSiteOnly() && !isPreviewSite() && testers().length > 0 &&
    Math.min(circleLimits.households, circleLimits.adults, circleLimits.phaseHouseholds) >= 2;
}

// KW-CIRCLE2 switch. Default off: CIRCLE_PHASE2 must be exactly "1", on top of every phase 1 gate above
// (development or tests only, named testers, never the free site or a preview). Listed in .env.example and docs/CIRCLE.md.
export const CIRCLE_PHASE2_FLAG = "CIRCLE_PHASE2";
export function circle2Enabled() {
  return process.env[CIRCLE_PHASE2_FLAG] === "1" && circleEnabled();
}

export function circleTester(email: string) {
  return circleEnabled() && testers().includes(email.toLowerCase());
}

export function circlePayer(user: AccessUser) {
  return user.hasPaidPurchase && user.isCurrent && !user.viaGift && !user.viaHousehold;
}
