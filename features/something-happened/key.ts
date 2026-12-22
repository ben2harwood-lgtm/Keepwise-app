/**
 * Where an adult's own record is kept, on their device only (features/something-happened/browser.ts).
 * The "member:" start matters: lib/household/browser-privacy.ts clears every such key at sign-out and when another
 * adult signs in. Backups and household sharing read named keys only, and this is not one of them.
 */
export const INCIDENT_KEY = "member:incident:v1";
