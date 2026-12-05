import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { FirstPhonePack } from "../../../../components/FirstPhonePack";
import { apps, pairings, steps } from "../../../../lib/first-phone/facts";
import { requireLibraryAccess } from "../../../../lib/guard";
import { SIGNPOST, verifySignpost } from "../../../../lib/signpost";

export const metadata: Metadata = {
  title: "Your printable pack",
  description: "Your first-phone checklist, family agreement, conversation openers and 30-day re-check, on one page.",
};

/**
 * /library/first-phone/pack (members only, KW-A4). The guard runs first, then the locked signpost is
 * checked against its pinned hash before it is handed to the page. The pack itself is made in the browser.
 */
export default async function FirstPhonePackPage() {
  await requireLibraryAccess();
  verifySignpost();

  return (
    <main>
      <section className="page-hero first-phone-hero no-print">
        <div className="container narrow">
          <p className="eyebrow">
            <Link href="/library">Family dashboard</Link> &nbsp;/&nbsp; Printable pack
          </p>
          <h1 className="page-title">Your printable pack.</h1>
        </div>
      </section>

      <section className="section first-phone-section">
        <div className="container narrow">
          <FirstPhonePack facts={{ pairings, steps, apps }} signpost={SIGNPOST} />
        </div>
      </section>
    </main>
  );
}
