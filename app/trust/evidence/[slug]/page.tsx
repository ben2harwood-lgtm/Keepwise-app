import { searchMetadata } from "@/lib/search";
import React from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { TrustShell } from "../../../../components/trust/TrustShell";
import { EvidenceCardView } from "../../../../components/trust/EvidenceCardView";
import { getEvidenceCard, getEvidenceCards } from "../../../../lib/trust/evidence";

/** /trust/evidence/[slug]: one "Why we advise this" card (KW164, Team 10). */
export const dynamicParams = false;

export function generateStaticParams() {
  return getEvidenceCards().map(({ slug }) => ({ slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const card = getEvidenceCard((await params).slug);
  if (!card) return {};
  return { ...searchMetadata(`/trust/evidence/${card.slug}`), title: `Why we advise: ${card.advice}`, description: card.answer };
}

export default async function EvidenceCardRoute({ params }: Props) {
  const card = getEvidenceCard((await params).slug);
  if (!card) notFound();
  return (
    <TrustShell current="/trust/evidence" crumb={{ href: "/trust/evidence", label: "Why we advise this" }} title={card.advice} lede="Why KeepWise gives this advice, and how strong the evidence is.">
      <EvidenceCardView card={card} />
    </TrustShell>
  );
}
