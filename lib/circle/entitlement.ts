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

// The adult's own current paid membership. Household cover never counts, and a gift grants nothing, but an adult who also
// pays keeps payer status while their own paid window (ownAccessEndsAt, never the gift's date) is still open. Refusing a
// paying customer because they were also given a gift is a complaints risk (coordinator's request, mirroring PR 316).
// The database still has the last word: kw_circle2_can_start reads only the adult's own subscription window.
export function circlePayer(user: AccessUser, now = Date.now()) {
  if (!user.hasPaidPurchase || !user.isCurrent || user.viaHousehold) return false;
  if (!user.viaGift) return true;
  const ownEnd = Date.parse(user.ownAccessEndsAt ?? "");
  return Number.isFinite(ownEnd) && ownEnd > now;
}
