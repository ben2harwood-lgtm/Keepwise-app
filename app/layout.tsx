import type { Metadata } from "next";
import "./globals.css";
import { brand } from "@/lib/brand";
import { Analytics } from "@/components/Analytics";
import { PreviewBanner } from "@/components/PreviewBanner";

export const metadata: Metadata = {
  title: {
    default: `${brand.name} — first-phone set-up for UK parents`,
    template: `%s — ${brand.name}`,
  },
  description:
    "Four questions, an instant first-phone plan, and step-by-step set-up linked to Apple's and Google's own instructions. Not monitoring software.",
  metadataBase: new URL(brand.url),
  // Only individual free pages can opt in through searchMetadata.
  robots: { index: false, follow: false },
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
      </body>
    </html>
  );
}
