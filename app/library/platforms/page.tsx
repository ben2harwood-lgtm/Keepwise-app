import React from "react";
import { requireLibraryAccess } from "../../../lib/guard";
import { getPlatformCatalogue } from "../../../lib/catalogue";
import { PlatformExplorer } from "../../../components/PlatformExplorer";
import { MemberFrame } from "../../../lib/member/ui";
import { GuideLinks } from "../../../components/member/GuideLinks";
export const metadata = { title: "App guides" };
const catalogue = () => getPlatformCatalogue().map(({ slug, title, summary, guideHref, coverage, guideAgeBands, platformTags, topicTags, source, comparison }) => ({
  slug, title, summary, guideHref, coverage, guideAgeBands, platformTags, topicTags,
  source: {
    providerUrl: source.providerUrl, sourceConsultedOn: source.sourceConsultedOn,
    declaredUpdatedAt: source.declaredUpdatedAt, sourceAttributions: source.sourceAttributions,
  },
  comparison: Object.fromEntries(Object.entries(comparison).filter(([, fact]) => fact.status !== "unknown")),
}));

export default async function PlatformsPage() {
  await requireLibraryAccess();
  return <MemberFrame title="App guides"><GuideLinks /><PlatformExplorer catalogue={catalogue()} indexPage /></MemberFrame>;
}
