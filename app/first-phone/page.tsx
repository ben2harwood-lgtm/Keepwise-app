import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteHeader } from "../../components/SiteHeader";
import { SiteFooter } from "../../components/SiteFooter";
import { getGuide } from "../../lib/guides";
import { firstPhoneQuestion, showHomeEntries } from "../../lib/home-entries";

export const metadata: Metadata = {
  title: firstPhoneQuestion,
  robots: { index: false, follow: false },
};

export default function FirstPhonePage() {
  if (!showHomeEntries()) notFound();
  return (
    <>
      <SiteHeader />
      <main className="container narrow section">
        <h1 className="kw-home-h2">{firstPhoneQuestion}</h1>
        <div className="mt-5 grid gap-4">
          {["iphone", "android"].map(device => {
            const guide = getGuide(`first-${device}`);
            if (!guide) notFound();
            return (
              <Link key={device} id={device} href={`/guides/${guide.slug}`} prefetch={false}
                className="kw-home-door scroll-mt-24 target:ring-2 target:ring-kw-accent">
                <span className="kw-home-door__title">{guide.title}</span>
                <span className="kw-home-door__body">{guide.summary}</span>
              </Link>
            );
          })}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
