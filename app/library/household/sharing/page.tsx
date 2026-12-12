import React from "react";
import { getAdultSession } from "../../../../lib/auth/session";
import { hasLibraryAccess } from "../../../../lib/access";
import { syncLive, syncPaused } from "../../../../lib/sync/switch";
import { getMemberSchema } from "../../../../lib/member/content";
import { MemberFrame } from "../../../../lib/member/ui";
import { SharingApp } from "../../../../components/sync/SharingApp";
import { HelpIfWorried, QuickExit } from "../../../../components/sync/HelpIfWorried";

export const metadata = { title: "Share your household plan", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * Starting, joining and managing sharing need a signed-in adult (starting also needs a membership; /api/sync
 * checks again). Stopping sharing on this browser never does: the page renders for everyone, so a browser can
 * always be disconnected, even after sign-in expires. An invite token sits in the link's #fragment, which a
 * sign-in redirect would lose, so there is no redirect.
 */
export default async function SharingPage() {
  const session = await getAdultSession();
  const signedIn = session.status === "authenticated";
  const on = syncLive();
  return <MemberFrame title="Share your household plan">
    {on ? <SharingApp baseSchema={getMemberSchema()} canStart={signedIn && hasLibraryAccess(session.user)} signedIn={signedIn} />
      : <>
        <QuickExit />
        {syncPaused()
          ? <p>Sharing the plan between adults is paused. Nothing new is shared. To take yourself out of a shared household, use “Leave shared households” on your <a href="/account">account page</a>; to remove the plan from this browser, clear this site’s data here.</p>
          : <p>Sharing the plan between adults is being tested and isn’t switched on yet. Your plan stays in this browser.</p>}
        <HelpIfWorried />
      </>}
  </MemberFrame>;
}
