/**
 * The KeepWise iPhone and Android apps (mobile/, Team 13) must not sell or show prices (App Store rule 3.1.1;
 * Apple doesn't yet let UK apps link to web payment). The apps add "KeepWiseApp/" to their user agent.
 * middleware.ts refuses the buying routes to them, so even a client-side <Link> to /pricing gets nothing.
 * The apps also block these URLs and Stripe natively, and hide buy elements (mobile/www/store-guard.js).
 */
export const STORE_APP_MARKER = "KeepWiseApp/";
export const STORE_APP_BLOCKED = [
  "/pricing", "/gift", "/checkout", "/api/billing",
  // The app has local information only. The site's /auth prefix otherwise admits the deletion POST.
  "/account/delete", "/auth/delete-account",
] as const;

export function isStoreApp(userAgent: string | null | undefined): boolean {
  return typeof userAgent === "string" && userAgent.includes(STORE_APP_MARKER);
}

/** Lower-cased, repeated slashes and dot segments folded, so /Pricing, //pricing and /a/../pricing all match. */
export function isStoreAppBlockedPath(pathname: string): boolean {
  let decoded = pathname;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return true;
  }
  const segments: string[] = [];
  for (const segment of decoded.toLowerCase().replace(/\\/g, "/").split("/")) {
    if (!segment || segment === ".") continue;
    if (segment === "..") segments.pop();
    else segments.push(segment);
  }
  const path = `/${segments.join("/")}`;
  return STORE_APP_BLOCKED.some((blocked) => path === blocked || path.startsWith(`${blocked}/`));
}
