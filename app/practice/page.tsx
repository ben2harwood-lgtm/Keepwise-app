import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { servedPath } from "../../lib/release";
import { isPreviewSite } from "../../lib/preview";
import { SiteHeader } from "../../components/SiteHeader";
import { SiteFooter } from "../../components/SiteFooter";
import { SpotIt } from "./SpotIt";

export const metadata: Metadata = {
  title: "Spot it",
  description: "Practise spotting pressure in five made-up messages together.",
  robots: { index: false, follow: false },
};

export default function PracticePage() {
  if (isPreviewSite() || !servedPath("/practice")) notFound();
  return (
    <>
      <SiteHeader />
      <SpotIt />
      <SiteFooter />
    </>
  );
}
