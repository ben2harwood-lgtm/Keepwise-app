import type { Metadata } from "next";
import "./globals.css";
import "./glass.css";
import { STORE_APP_MARKER } from "@/lib/store-app";
import { brand } from "@/lib/brand";
import { SHARE_METADATA } from "@/lib/search";
import { Analytics } from "@/components/Analytics";
import { PreviewBanner } from "@/components/PreviewBanner";
import { SkipLink } from "@/components/SkipLink";
import { OfflineReading } from "@/components/OfflineReading";
import { manifestPath, pwaEnabled } from "@/lib/pwa/config";

export const metadata: Metadata = {
  ...(pwaEnabled() ? { manifest: manifestPath } : {}),
  title: {
    default: `${brand.name} — first-phone set-up for UK parents`,
    template: `%s — ${brand.name}`,
  },
  description:
    "Four questions, an instant first-phone plan, and step-by-step set-up linked to Apple's and Google's own instructions. Not monitoring software.",
  metadataBase: new URL(brand.url),
  ...SHARE_METADATA,
  // Only individual free pages can opt in through searchMetadata.
  robots: { index: false, follow: false },
};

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
        {/* Older Android WebViews inject the native guard only after load. Apply the buy CSS before first paint. */}
        <script dangerouslySetInnerHTML={{ __html:
          `if(navigator.userAgent.includes(${JSON.stringify(STORE_APP_MARKER)}))document.documentElement.classList.add("kw-store-app")`
        }} />
      </head>
      <body>
        <SkipLink />
        <PreviewBanner />
        {children}
        <Analytics />
        {pwaEnabled() && <OfflineReading />}
      </body>
    </html>
  );
}
