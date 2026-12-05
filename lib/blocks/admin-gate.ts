/**
 * The local-only gate for the publish desk (Spec 1c admin security).
 *
 * Publishing writes to the git working tree, so the desk is a LOCAL editorial
 * tool — never a deployed surface. The gate is multi-factor on purpose: the
 * read-only serverless filesystem must NOT be the security boundary. Even if
 * `ADMIN_LOCAL=1` is set by accident on a host that happens to be writable, the
 * production/serverless checks below keep the write surface closed.
 */

export function isLocalAdminEnabled(): boolean {
  if (process.env.ADMIN_LOCAL !== "1") return false;
  if (process.env.NODE_ENV === "production") return false;
  // Common serverless / hosted-runtime indicators — refuse on any of them.
  if (
    process.env.VERCEL ||
    process.env.VERCEL_ENV ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.env.NETLIFY ||
    process.env.CF_PAGES
  ) {
    return false;
  }
  return true;
}

export function assertLocalAdmin(): void {
  if (!isLocalAdminEnabled()) {
    throw new Error(
      "Publish desk is local-only: disabled in production/serverless, and requires ADMIN_LOCAL=1 on a local dev server.",
    );
  }
}
