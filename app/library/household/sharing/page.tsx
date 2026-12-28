import React from "react";
import { getAdultSession } from "../../../../lib/auth/session";
import { hasLibraryAccess } from "../../../../lib/access";
import { syncLive, syncPaused } from "../../../../lib/sync/switch";
import { getMemberValidationSchema } from "../../../../lib/member/content";
import { MemberFrame } from "../../../../lib/member/ui";
import { SharingApp, SharingOff } from "../../../../components/sync/SharingApp";

export const metadata = { title: "Share your household plan", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * Starting, joining and managing sharing need a signed-in adult (starting also needs a membership; /api/sync
 * checks again). Stopping sharing on this browser never does: the page renders for everyone, so a browser can
 * always be disconnected, even after sign-in expires. An invite token sits in the link's #fragment, which a
 * sign-in redirect would lose, so there is no redirect. (The fragment isn't sent when the page opens; the token reaches
 * /api/sync once, when this browser asks to join with it.) Because anyone can open it, the client gets the schema
 * without member text (getMemberValidationSchema).
 */
export default async function SharingPage() {
  const session = await getAdultSession();
  const signedIn = session.status === "authenticated";
  const on = syncLive();
  return <MemberFrame title="Share your household plan">
    {on ? <SharingApp baseSchema={getMemberValidationSchema()} canStart={signedIn && hasLibraryAccess(session.user)} signedIn={signedIn} />
      : <SharingOff baseSchema={getMemberValidationSchema()} paused={syncPaused()} />}
  </MemberFrame>;
}
