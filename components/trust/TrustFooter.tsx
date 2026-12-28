import React from "react";
import Link from "next/link";
import { company } from "../../lib/company";
import { servedPath } from "../../lib/release";
import { trustClaim } from "../../lib/trust/claims";
import { getGuides } from "../../lib/guides";
import { shownCheck } from "../../lib/trust/check-rule";
import { FooterCheckDate } from "./FooterCheckDate";
import { freshnessListAvailable } from "../../lib/trust/freshness-page";
import { GUIDE_CHECK_DATES_OPEN } from "../../lib/launch";
import { checkedLabel } from "../guides/GuideLabels";

const corrections = "Report a mistake / see corrections";
const sources = "Sources checked [date]";

// Exact register copy (CLM-858, Ben said yes on 19 Dec 2026). Only the matching
// company.ts values can render. CLM-857 ("registered in England") is withdrawn.
// KeepWise is a trading name of FRM SYSTEMS LTD, registered in England and Wales, no. 17364736
function CompanyFacts({ surface }: { surface: string }) {
  const { tradingName, legalName, number, registeredOffice, contactEmail } = company;
  const line = `${tradingName} is a trading name of ${legalName}, registered in England and Wales, no. ${number}`;
  if (!trustClaim(line, surface) || !trustClaim(contactEmail, surface)) return null;
  return (
    <p>
      {line} · <a href={`mailto:${contactEmail}`}>{contactEmail}</a>
      {surface !== "footer" && trustClaim(registeredOffice, surface) && <>
        <br />Registered office · {registeredOffice}
      </>}
    </p>
  );
}

function SourceDate() {
  // Locked until the approval record unlocks dates (lib/launch.ts).
  if (!GUIDE_CHECK_DATES_OPEN || !trustClaim(sources, "footer")) return null;
  const today = new Date().toISOString().slice(0, 10);
  // The newest check that is current by the rule (lib/trust/check-rule.ts); the reader's browser checks it again.
  const latest = getGuides().map(g => shownCheck(g, today)).flatMap(c => (c.state === "current" ? [c] : []))
    .sort((a, b) => a.on.localeCompare(b.on)).at(-1);
  if (!latest || !freshnessListAvailable()) return null;
  return <FooterCheckDate on={latest.on} dueOn={latest.dueOn} label={checkedLabel(latest.on)} />;
}

export type CompanySurface = "/about" | "/checkout/[tier]" | "/terms";

export function TrustFooter({ surface }: { surface?: CompanySurface }) {
  const about = servedPath("/about");
  if (!about) return null;
  return (
    <div className="container mt-4 break-words">
      <p>
        <Link href={about}>Who is behind KeepWise</Link>
        <SourceDate />
        {trustClaim(corrections, "footer") && <> · <Link href="/trust/corrections">{corrections}</Link></>}
      </p>
      <CompanyFacts surface={surface ?? "footer"} />
    </div>
  );
}
