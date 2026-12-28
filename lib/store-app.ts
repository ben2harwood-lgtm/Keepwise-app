/**
 * The KeepWise iPhone and Android apps (mobile/, Team 13) must not sell or show prices (App Store rule 3.1.1;
 * Apple doesn't yet let UK apps link to web payment). The apps add "KeepWiseApp/" to their user agent.
 * middleware.ts refuses the buying routes to them, so even a client-side <Link> to /pricing gets nothing.
 * The apps also block these URLs and Stripe natively, and hide buy elements (mobile/www/store-guard.js).
 */
export const STORE_APP_MARKER = "KeepWiseApp/";
export const STORE_APP_BLOCKED = [
  "/pricing", "/gift", "/checkout", "/api/billing",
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

/**
 * Inside the iPhone app only, the site's text follows the phone's text size (Helper three, 28 Dec). Runs in the first
 * paint script of app/layout.tsx, only once the app's user agent is seen. iPhone WebKit sizes -apple-system-body from
 * the phone's text size (17 at the default), so its size over 17 is the phone's scale; it goes in --kw-type-scale on
 * <html>, which the app-only rules use (lib/postcss/app-text-size.cjs). It is read again when the page comes back,
 * since the text size is changed in Settings, outside the app. Android has no -apple-system-body: its WebView
 * already scales text by the phone's font scale, so nothing is set there. The web never runs this.
 */
export const APP_TEXT_SIZE_SCRIPT =
  `if(typeof CSS!=="undefined"&&CSS.supports&&CSS.supports("font","-apple-system-body")){` +
  `const size=function(){const probe=document.createElement("span");probe.style.font="-apple-system-body";` +
  `probe.style.position="absolute";probe.style.visibility="hidden";root.appendChild(probe);` +
  `const scale=parseFloat(getComputedStyle(probe).fontSize)/17;probe.remove();` +
  `if(scale>0)root.style.setProperty("--kw-type-scale",String(Math.round(scale*1000)/1000))};` +
  `size();addEventListener("pageshow",size);document.addEventListener("visibilitychange",size)}`;
