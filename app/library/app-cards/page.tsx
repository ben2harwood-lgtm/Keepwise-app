import React from "react";
import { notFound } from "next/navigation";
import { requireLibraryAccess } from "../../../lib/guard";
import { MemberFrame } from "../../../lib/member/ui";
import { appCards, appCardsWatch } from "../../../lib/appcards/cards";
import { appCardsCopy } from "../../../lib/appcards/copy";
import { appCardsEnabled } from "../../../lib/appcards/flag";
import { partitionCards } from "../../../lib/appcards/trust";
import { AppCardsView } from "./AppCardsView";

export const dynamic = "force-dynamic";
export const metadata = {
  title: appCardsCopy.title,
  robots: { index: false, follow: false },
};

/** KW-APPCARDS: dark. 404 unless APP_CARDS_PREVIEW=1 on a local development or test server (lib/appcards/flag.ts). */
export default async function AppCardsPage() {
  if (!appCardsEnabled()) notFound();
  await requireLibraryAccess();
  const today = new Date().toISOString().slice(0, 10);
  return <MemberFrame title={appCardsCopy.title}>
    <AppCardsView partition={partitionCards(appCards, appCardsWatch, today)} watch={appCardsWatch} />
  </MemberFrame>;
}
