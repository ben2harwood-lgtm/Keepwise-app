import type { Metadata } from "next";
import { requireLibraryAccess } from "@/lib/guard";
import { FamilyAgreementScreen } from "@/components/FamilyAgreementBuilder";

export const metadata: Metadata = { title: "Family Agreement builder" };

/**
 * Family-agreement builder (spec §7.10, template from `09` §G). Interactive,
 * client-side, prints to PDF, and stores NOTHING about the child. Gated like the
 * rest of the library so the plan's deep-link resolves for buyers.
 */
export default async function FamilyAgreementPage({ searchParams }: {
  searchParams?: Promise<{ mode?: string | string[] }>;
}) {
  await requireLibraryAccess();
  const query = await searchParams;
  const mode = query?.mode === "shorts" || query?.mode === "bedtime" ? query.mode : "ai";
  return <FamilyAgreementScreen initialMode={mode} />;
}
