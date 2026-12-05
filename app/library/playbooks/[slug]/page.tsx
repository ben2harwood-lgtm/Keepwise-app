import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPlaybookOrModule } from "@/lib/content";
import { ContentArticle } from "@/components/ContentArticle";
import { requireLibraryAccess } from "@/lib/guard";

export async function generateMetadata(props: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const params = await props.params;
  const doc = getPlaybookOrModule(params.slug);
  return { title: doc ? doc.title : "Playbook" };
}

/**
 * Threat playbook OR foundations module (`18`). Both share this route namespace
 * per the `07` slug table.
 */
export default async function PlaybookPage(props: {
  params: Promise<{ slug: string }>;
}) {
  const params = await props.params;
  await requireLibraryAccess();
  const doc = getPlaybookOrModule(params.slug);
  if (!doc) notFound();
  const kicker = doc.type === "module" ? "Foundations module" : "Threat playbook";
  return <ContentArticle doc={doc} kicker={kicker} backLabel="Library" />;
}
