import type { Metadata } from "next";
import "./globals.css";
import { brand } from "@/lib/brand";
import { Analytics } from "@/components/Analytics";
import { PreviewBanner } from "@/components/PreviewBanner";
import { isPreviewSite } from "@/lib/preview";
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
  // A preview build is never indexed (lib/preview.ts).
  ...(isPreviewSite() ? { robots: { index: false, follow: false } } : {}),
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en-GB">
      <body>
        <PreviewBanner />
        {children}
        <Analytics />
        {pwaEnabled() && <OfflineReading />}
      </body>
    </html>
  );
}
