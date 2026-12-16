import { showFreshnessMarks } from "../../../components/guides/FreshnessMark";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { GuidePage } from "../../../components/guides/GuidePage";
import { getGuide, getGuides } from "../../../lib/guides";

/** /guides/[slug]: a free public guide (Team 8). Content in content/guides/. */
export const dynamicParams = false;

export function generateStaticParams() {
  return getGuides().map(({ slug }) => ({ slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const guide = getGuide((await params).slug);
  if (!guide) return {};
  return { title: guide.title, description: guide.summary };
}

export default async function GuideRoute({ params }: Props) {
  const guide = getGuide((await params).slug);
  if (!guide) notFound();
  return <GuidePage guide={guide} showFreshness={await showFreshnessMarks()} />;
}
