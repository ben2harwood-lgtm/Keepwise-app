import React from "react";
import { TrustFooter, type CompanySurface } from "./trust/TrustFooter";
import Link from "next/link";
import { brand } from "../lib/brand";
import { servedPath } from "../lib/release";

/**
 * Global footer. GUARDRAIL (spec §2 / §7.7): the emergency signpost is linked
 * here on every page, alongside privacy + terms. `note` lets a page override the
 * left-hand line; the default carries the "not a substitute for…" disclaimer.
 */
export function SiteFooter({ note, companySurface, trustLink = true, showCheckDate = true }: {
  note?: React.ReactNode;
  companySurface?: CompanySurface;
  trustLink?: boolean;
  /** False on a guide whose own check isn't current, so the site-wide check date can't read as covering it. */
  showCheckDate?: boolean;
}) {
  return (
    <footer className="footer">
      <div className="container footer-grid">
        <p>
          {note ??
            `${brand.name} is planning help for parents. It is not monitoring software, emergency help or a guarantee, and it is not a substitute for the police, social services, a school's safeguarding lead, or legal or medical advice.`}
        </p>
        <p>
          <Link href="/what-you-get">What you get</Link>
          {" / "}
          <Link href="/how-it-works">How it works</Link>
          {" / "}
          <Link href="/guides">Free guides</Link>
          {" / "}
          <Link href="/everything-we-cover">Everything we cover</Link>
          {" / "}
          <Link href="/topics">Topics</Link>
          {" / "}
          {trustLink && servedPath("/trust") && <><Link href="/trust">How we check our advice</Link>{" / "}</>}
          <Link href="/emergency">Emergency signpost</Link>
          {" / "}
          <Link href="/privacy">Privacy</Link>
          {" / "}
          <Link href="/terms">Terms</Link>
        </p>
      </div>
      <TrustFooter surface={companySurface} showCheckDate={showCheckDate} />
    </footer>
  );
}
