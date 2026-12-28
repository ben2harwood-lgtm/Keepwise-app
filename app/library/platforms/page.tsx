import React from "react";
import { requireLibraryAccess } from "../../../lib/guard";
import { getPlatformCatalogue } from "../../../lib/catalogue";
import { PlatformExplorer } from "../../../components/PlatformExplorer";
import { MemberFrame } from "../../../lib/member/ui";
import { GuideLinks } from "../../../components/member/GuideLinks";
import { GuideFinder } from "../../../components/GuideFinder";
import { FREE_GUIDES } from "../../../lib/member/guide-list";
import { approved } from "../../../lib/household/copy";
import { getMemberSchema } from "../../../lib/member/content";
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
  // The short page opens once its wording is approved. Until then members keep the full catalogue.
  if (approved("app-guides")) return <MemberFrame title="App guides">
    <GuideLinks />
    <GuideFinder slugs={[...getPlatformCatalogue().map(({ slug }) => slug), ...FREE_GUIDES]} baseSchema={getMemberSchema()} />
  </MemberFrame>;
  return <MemberFrame title="App guides"><GuideLinks /><PlatformExplorer catalogue={catalogue()} indexPage /></MemberFrame>;
}
