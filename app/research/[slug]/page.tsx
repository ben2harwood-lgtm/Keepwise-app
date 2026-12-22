import React from "react";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { ResearchShell } from "../../../components/research/ResearchShell";
import { DigestView } from "../../../components/research/DigestView";
import { getDigest, getDigests } from "../../../lib/research/library";
import { isApprovedDigest } from "../../../lib/research/briefs";
import { DIGEST_TOPIC } from "../../../lib/research/hub";

/** /research/[slug]: one big-question digest (docs/research/DESIGN.md). */
export const dynamicParams = false;

export function generateStaticParams() {
  return getDigests().map(({ slug }) => ({ slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const d = getDigest((await params).slug);
  if (!d || !isApprovedDigest(d)) return {};
  return { title: d.question, description: d.answers[0]?.text };
}

export default async function DigestRoute({ params }: Props) {
  const d = getDigest((await params).slug);
  if (!d) notFound();
  // Until Ben approves every line of this summary, send readers to its topic page, which shows only approved wording.
  if (!isApprovedDigest(d)) redirect(DIGEST_TOPIC[d.slug] ? `/research/topics/${DIGEST_TOPIC[d.slug]}` : "/research");
  const today = new Date().toISOString().slice(0, 10);
  return (
    <ResearchShell crumb title={d.question} lede="What the sources say, how sure anyone can be, and what it means for your family.">
      <DigestView digest={d} today={today} />
    </ResearchShell>
  );
}
