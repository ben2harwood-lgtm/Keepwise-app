import React from "react";
import { getAdultSession } from "../../../../lib/auth/session";
import { hasLibraryAccess } from "../../../../lib/access";
import { shouldServe } from "../../../../lib/launch";
import { getMemberSchema } from "../../../../lib/member/content";
import { MemberFrame } from "../../../../lib/member/ui";
import { SharingApp } from "../../../../components/sync/SharingApp";
import { HelpIfWorried } from "../../../../components/sync/HelpIfWorried";

export const metadata = { title: "Share your household plan", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Signed-in adults only. Joining needs no membership; starting a shared plan does (checked again by /api/sync). */
export default async function SharingPage() {
  const session = await getAdultSession();
  if (session.status !== "authenticated") {
    // An invite token sits in the link’s #fragment, which a sign-in round trip would lose, so we don’t redirect.
    return <MemberFrame title="Share your household plan">
      <p>Please <a href="/sign-in?next=/library/household/sharing">sign in</a> first. If someone sent you an invite link, open it again once you’re signed in.</p>
    </MemberFrame>;
  }
  const on = shouldServe("/api/sync", process.env.LAUNCH_ALL);
  return <MemberFrame title="Share your household plan">
    {on ? <SharingApp baseSchema={getMemberSchema()} canStart={hasLibraryAccess(session.user)} />
      : <>
        <p>Sharing the plan between adults is being tested and isn’t switched on yet. Your plan stays in this browser.</p>
        <HelpIfWorried />
      </>}
  </MemberFrame>;
}
