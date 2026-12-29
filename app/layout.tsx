import type { Metadata } from "next";
import "./globals.css";
import "./store-app.css";
import { StoreTabs } from "@/components/StoreTabs";
import { servedPath } from "@/lib/release";
import "./glass.css";
import { STORE_APP_MARKER } from "@/lib/store-app";
import { brand } from "@/lib/brand";
import { SHARE_METADATA } from "@/lib/search";
import { Analytics } from "@/components/Analytics";
import { PreviewBanner } from "@/components/PreviewBanner";
import { SkipLink } from "@/components/SkipLink";
import { EarlyLeave } from "@/components/free-tools/EarlyLeave";
import { homeAbuseHelpHeld } from "@/lib/safety/home-abuse-help";
import { OfflineReading } from "@/components/OfflineReading";
import FileSupport from "@/components/FileSupport";
import { appOfflineEnabled } from "@/lib/pwa/app-offline";
import { APP_OFFLINE_PAGES, manifestPath, pwaEnabled } from "@/lib/pwa/config";
import { AppleTransactionSync } from "@/components/apple/AppleTransactionSync";
import { appleRecoveryOn } from "@/lib/apple-iap/review";

export const metadata: Metadata = {
  ...(pwaEnabled() ? { manifest: manifestPath } : {}),
  title: {
    default: `${brand.name} — first-phone set-up for UK parents`,
    template: `%s — ${brand.name}`,
  },
  description:
    "Four questions, an instant first-phone plan, and step-by-step set-up linked to Apple's and Google's own instructions. Not monitoring software.",
  metadataBase: new URL(brand.url),
  // iPhone Safari turns phone numbers into links before React starts, and React then draws the whole page again. Numbers
  // that matter are real links instead (components/safety/Dial.tsx).
  formatDetection: { telephone: false },
  ...SHARE_METADATA,
  // Only individual free pages can opt in through searchMetadata.
  robots: { index: false, follow: false },
};

// Store app pages kept for offline use (A4): only those this build serves.
const appOffline = () => appOfflineEnabled() ? APP_OFFLINE_PAGES.filter(path => servedPath(path)) : [];

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en-GB" suppressHydrationWarning>
      <head>
        {/* Version B type: the two faces above the fold load first (app/tokens.css section 0). */}
        <link rel="preload" href="/fonts/manrope-var.woff2" as="font" type="font/woff2" crossOrigin="" />
        <link rel="preload" href="/fonts/newsreader-60pt-regular.woff2" as="font" type="font/woff2" crossOrigin="" />
        {/* Inside the iPhone app only, the site's text follows the phone's text size (Helper three, 28 Dec).
            Runs only once the app's user agent is seen. iPhone WebKit sizes -apple-system-body from the
            phone's text size (17 at the default), so its size over 17 is the phone's scale; it goes in --kw-
            type-scale on <html>, which the app-only rules use (lib/postcss/app-text-size.cjs). It is read
            again when the page comes back, since the text size is changed in Settings, outside the app.
            Android has no -apple-system-body: the app turns the WebView's own text zoom off and sets --kw-type-
            scale from the phone's font scale before the page runs (mobile/android TextSize.java). A value the app
            has set is kept: this never measures over it. The web never runs this. */}
        {/* Older Android WebViews inject the native guard only after load. Apply the buy CSS before first paint. In the
            apps the page also covers the safe areas, so store-app.css's env(safe-area-inset-*) padding keeps it clear of
            the status bar (dry run 28 Dec); browsers keep the viewport they have. Next renders the viewport tag again on
            hydration, as a new, later tag, and the last one wins, so every viewport tag the page gets covers them. */}
        <script dangerouslySetInnerHTML={{ __html:
          `if(navigator.userAgent.includes(${JSON.stringify(STORE_APP_MARKER)})){const root=document.documentElement;root.classList.add("kw-store-app");if(root.setAttribute)root.setAttribute("data-app","1");if(document.querySelectorAll){const fit=function(view){if(view.name==="viewport"&&!/viewport-fit/.test(view.content))view.setAttribute("content",view.content+", viewport-fit=cover")};document.querySelectorAll('meta[name="viewport"]').forEach(fit);if(typeof MutationObserver!=="undefined")new MutationObserver(function(changes){changes.forEach(function(change){change.addedNodes.forEach(fit)})}).observe(document.head,{childList:true})}
if(typeof CSS!=="undefined"&&CSS.supports&&CSS.supports("font","-apple-system-body")&&!root.style.getPropertyValue("--kw-type-scale")){const size=function(){const probe=document.createElement("span");probe.style.font="-apple-system-body";probe.style.position="absolute";probe.style.visibility="hidden";root.appendChild(probe);
const scale=parseFloat(getComputedStyle(probe).fontSize)/17;probe.remove();if(scale>0)root.style.setProperty("--kw-type-scale",String(Math.round(scale*1000)/1000))};
size();addEventListener("pageshow",size);document.addEventListener("visibilitychange",size)}}`
        }} />
        {/* First, so it is ready before the skip link can be pressed. See components/free-tools/EarlyLeave.tsx. */}
        {!homeAbuseHelpHeld() && <><EarlyLeave path="/emergency" /><EarlyLeave path="/first-hour" /></>}
      </head>
      <body>
        <SkipLink />
        <PreviewBanner />
        {children}
        <StoreTabs planAvailable={!!servedPath("/library")} />
        <Analytics />
        <FileSupport />
        {/* Always present, so a build with either flag off retires an earlier worker (KW161, A4). */}
        <OfflineReading web={pwaEnabled()} app={appOffline()} />
        {/* A7-1 (J01-7), roll-85 Q02 J01-1: unfinished Apple transactions go to the server from every page, whether or not
            anything is on sale, so closing sales never strands a payment. */}
        {appleRecoveryOn() ? <AppleTransactionSync /> : null}
      </body>
    </html>
  );
}
