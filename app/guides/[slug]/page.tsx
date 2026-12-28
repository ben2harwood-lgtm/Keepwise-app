import { showFreshnessMarks } from "../../../components/guides/FreshnessMark";
import { searchMetadata } from "@/lib/search";
import React from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { GuidePage } from "../../../components/guides/GuidePage";
import { GUIDE_CHECK_DATES_OPEN } from "../../../lib/launch";
import { getGuide, getGuides, guideMetaDescription, guideTabTitle } from "../../../lib/guides";
import { ChristmasPhone, christmasPhoneOpen } from "../ChristmasPhone";
import { christmasCopy, christmasSlug } from "../christmasCopy";

/** /guides/[slug]: a free public guide (Team 8). Content in content/guides/. */
export const dynamicParams = false;

export function generateStaticParams() {
  const params = getGuides().map(({ slug }) => ({ slug }));
  if (christmasPhoneOpen()) params.push({ slug: christmasSlug });
  return params;
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  if (slug === christmasSlug) {
    await connection();
    return {
      robots: { index: false, follow: false },
      ...(christmasPhoneOpen() && { title: christmasCopy.title, description: christmasCopy.intro }),
    };
  }
  const guide = getGuide(slug);
  if (!guide) return { robots: { index: false, follow: false } };
  return { ...searchMetadata(`/guides/${guide.slug}`), title: guideTabTitle(guide), description: guideMetaDescription(guide) };
}

export default async function GuideRoute({ params }: Props) {
  const { slug } = await params;
  if (slug === christmasSlug) {
    await connection();
    if (!christmasPhoneOpen()) notFound();
    return <ChristmasPhone />;
  }
  const guide = getGuide(slug);
  if (!guide) notFound();
  // With check dates unlocked the page is rendered when it is asked for, so a check that has gone overdue since the
  // build never shows as current (lib/trust/check-rule.ts).
  if (GUIDE_CHECK_DATES_OPEN) await connection();
  return <GuidePage guide={guide} showFreshness={await showFreshnessMarks()} />;
}
