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

/**
 * Which check the footer's date stands for: "site" for the newest current check of any guide; a guide page passes its
 * own current check, so the date can't be another guide's; null for none (a guide whose own check is overdue or
 * unconfirmed).
 */
export type FooterCheck = "site" | { on: string; dueOn: string } | null;

function SourceDate({ check }: { check: FooterCheck }) {
  // Locked until the approval record unlocks dates (lib/launch.ts).
  if (!check || !GUIDE_CHECK_DATES_OPEN || !trustClaim(sources, "footer")) return null;
  const today = new Date().toISOString().slice(0, 10);
  // The page's own check, or the newest check that is current by the rule (lib/trust/check-rule.ts); the reader's
  // browser checks it again.
  const latest = check !== "site" ? check : getGuides().map(g => shownCheck(g, today))
    .flatMap(c => (c.state === "current" ? [c] : [])).sort((a, b) => a.on.localeCompare(b.on)).at(-1);
  if (!latest || !freshnessListAvailable()) return null;
  return <FooterCheckDate on={latest.on} dueOn={latest.dueOn} label={checkedLabel(latest.on)} />;
}

export type CompanySurface = "/about" | "/checkout/[tier]" | "/terms";

export function TrustFooter({ surface, checkDate = "site" }: { surface?: CompanySurface; checkDate?: FooterCheck }) {
  const about = servedPath("/about");
  if (!about) return null;
  return (
    <div className="container mt-4 break-words">
      <p>
        <Link href={about}>Who is behind KeepWise</Link>
        <SourceDate check={checkDate} />
        {trustClaim(corrections, "footer") && <> · <Link href="/trust/corrections">{corrections}</Link></>}
      </p>
      <CompanyFacts surface={surface ?? "footer"} />
    </div>
  );
}
