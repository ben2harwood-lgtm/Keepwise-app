// Also imported by the Node launch gate and mobile build.
/** True when this deployment is the free-only R0 site. Reads the server environment. */
export function isFreeSiteOnly(release = process.env.KEEPWISE_RELEASE) {
  return release?.trim().toLowerCase() === "r0";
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
