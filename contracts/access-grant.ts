import type { AccessUser } from "../lib/access";
import { boolean, id, nullable, oneOf, readRecord, uniqueTextList, utcTime } from "./primitives";

/** The existing access projection without an email, identity or administrative flag. */
export type EntitlementProjection = Pick<AccessUser, "hasPaidPurchase" | "isCurrent" | "accessEndsAt">;

export function parseEntitlementProjection(value: unknown): EntitlementProjection | null {
  const entitlement = readRecord<EntitlementProjection>(value, {
    hasPaidPurchase: boolean,
    isCurrent: boolean,
    accessEndsAt: nullable(utcTime),
  }, ["accessEndsAt"]);
  return entitlement?.isCurrent && !entitlement.hasPaidPurchase ? null : entitlement;
}

interface GrantAudit {
  id: string;
  date: string;
  event: "issued" | "revoked";
}

export interface AccessGrant {
  id: string;
  issuerAdultId: string;
  recipientAdultId: string;
  resourceIds: string[];
  expiresAt: string;
  revokedAt: string | null;
  audit: GrantAudit;
}

/** A shape for server-owned records. A successful parse never authenticates or authorises a grant. */
export function parseAccessGrant(value: unknown): AccessGrant | null {
  const grant = readRecord<AccessGrant>(value, {
    id,
    issuerAdultId: id,
    recipientAdultId: id,
    resourceIds: uniqueTextList(id, 40, 1),
    expiresAt: utcTime,
    revokedAt: nullable(utcTime),
    audit: (entry) => readRecord<GrantAudit>(entry, {
      id, date: utcTime, event: oneOf(["issued", "revoked"]),
    }) !== null,
  });
  if (!grant || grant.issuerAdultId === grant.recipientAdultId) return null;
  if (grant.audit.event === "issued") {
    return grant.revokedAt === null && Date.parse(grant.audit.date) < Date.parse(grant.expiresAt) ? grant : null;
  }
  return grant.revokedAt !== null && Date.parse(grant.audit.date) === Date.parse(grant.revokedAt) ? grant : null;
}
