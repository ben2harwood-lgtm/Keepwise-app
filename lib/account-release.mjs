// Also imported by the Node launch gate and mobile build.
export const supportedRelease = value => value === "r0" || value === "r1";

/** Unsupported deployments must not expose account or sales paths. */
export function isFreeSiteOnly(release = process.env.KEEPWISE_RELEASE) {
  const value = release?.trim().toLowerCase();
  return !!value && value !== "r1";
}

/** A rollback can retain the public support route without exposing auth or mutation. */
export function deletionRollback() {
  return isFreeSiteOnly() && process.env.KEEPWISE_DELETION_ROLLBACK === "1";
}

/** @param {string} pathname @param {string | undefined} launchAll */
export function accountPathAllowed(pathname, launchAll) {
  const path = pathname.replace(/\/+$/, "");
  if (path === "/account/delete" && deletionRollback()) return true;
  if (!/^\/(sign-in|auth|library\/household|api\/account\/household|account\/delete)(\/|$)/.test(path)) return true;
  return !isFreeSiteOnly() && (!!process.env.KEEPWISE_RELEASE?.trim() || launchAll === "1");
}
