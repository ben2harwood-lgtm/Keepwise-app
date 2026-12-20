import { showFreshnessMarks } from "../../../components/guides/FreshnessMark";
import { searchMetadata } from "@/lib/search";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { PlatformEntryPage } from "../../../components/topics/PlatformEntryPage";
import { getPlatformEntries, getPlatformEntry } from "../../../lib/topics/platforms";

/** /apps/[slug]: a public entry page per platform guide (brief KW-AG-102). */
export const dynamicParams = false;

export function generateStaticParams() {
  return getPlatformEntries().map(({ slug }) => ({ slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const entry = getPlatformEntry((await params).slug);
  if (!entry) return {};
  return { ...searchMetadata(`/apps/${entry.slug}`), title: `${entry.name} settings for parents`, description: entry.summary };
}

export default async function AppEntryPage({ params }: Props) {
  const entry = getPlatformEntry((await params).slug);
  if (!entry) notFound();
  return <PlatformEntryPage entry={entry} showFreshness={await showFreshnessMarks()} />;
}
