import { searchMetadata } from "@/lib/search";
import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { TrustShell } from "../../../components/trust/TrustShell";
import { checkedLabel } from "../../../components/topics/PlatformEntryPage";
import { freshnessSummary } from "../../../lib/trust/freshness";
import { recheckFor } from "../../../lib/trust/rechecks";
import styles from "../../../components/trust/Trust.module.css";
import { templateClaim } from "../../../lib/trust/claims";
import { freshnessPageReady } from "../../../lib/trust/freshness-page";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { GUIDE_CHECK_DATES_OPEN } from "../../../lib/launch";
import { CHECK_RULE, CHECK_RULE_CLAIMS } from "../../../lib/trust/check-rule";
import { checkRuleClaim } from "../../../lib/trust/claims";
import { WhileCurrent } from "../../../components/trust/WhileCurrent";

/** A sentence of the guide check rule, signed for this page (lib/trust/check-rule.ts). */
const rule = (key: keyof typeof CHECK_RULE) => checkRuleClaim(CHECK_RULE_CLAIMS[key], CHECK_RULE[key], "/trust/freshness");

// New lines show only once Ben signs them off (Astra round 6, B5; round 7, B61). Each wording is registered for this page.
const ok = (wording: string) => templateClaim(wording, "app/trust/freshness/page.tsx", "/trust/freshness");
const EMPTY = "We haven't confirmed full source checks for these versions of the guides.";
const EMPTY_NEXT = "Use the official links to check the steps.";
const UNCONFIRMED_COUNT = "Guides without a confirmed check date: [n].";
const NOT_CONFIRMED = "No full source check confirmed for this version.";
const DUE_UNKNOWN = "Review date not confirmed.";
const CAPTION = "Free guides, confirmed source checks and next review dates.";
const NOT_HUMAN = "A human editor did not carry out those checks.";
const AS_AT = "As at [date]";

const LEDE = "See which free guides have a confirmed source check and when those checks are due again.";

// The search description follows the same approval as the words on the page (Astra B61, J01-9).
export const metadata: Metadata = {
  ...searchMetadata("/trust/freshness"),
  title: "When each guide was checked",
  ...(ok(LEDE) ? { description: LEDE } : {}),
};

/** /trust/freshness (KW166 freshness view, Team 10). Worked out when the site is built; overdue guides list first. */
export default async function FreshnessPage() {
  // Shown whole or not served: a part-signed page had nothing but a heading and a date.
  if (!freshnessPageReady()) notFound();
  // With check dates unlocked the list is worked out when it is asked for, so a check that has gone overdue since the
  // build never shows as current (lib/trust/check-rule.ts). Locked, there are no dates to go stale.
  if (GUIDE_CHECK_DATES_OPEN) await connection();
  const today = new Date().toISOString().slice(0, 10);
  const { total, inWindow, due, unknown, guides } = freshnessSummary(today);
  const rechecking = guides.filter((g) => recheckFor(`/guides/${g.slug}`)).length;
  const anyConfirmed = inWindow > 0 || due > 0;
  // The table shows only with its caption and both empty-cell words signed, so no column is left blank (J01-11).
  const tableReady = ok(CAPTION) && ok(NOT_CONFIRMED) && ok(DUE_UNKNOWN) && rule("listOverdue");
  return (
    <TrustShell current="/trust/freshness" title="When each guide was checked" lede={ok(LEDE) ? LEDE : ""}>
      <section className={`kw-glass ${styles.panel}`} aria-labelledby="summary-title">
        {/* Worked out when the site is built, so the heading gives that day rather than "today" (J01-9). */}
        <h2 id="summary-title" className={styles.h2}>
          {ok(AS_AT) ? <>As at <time dateTime={today}>{checkedLabel(today)}</time></> : "Today"}
        </h2>
        {!anyConfirmed ? (
          ok(EMPTY) && ok(EMPTY_NEXT) && <p className={styles.stat}>{EMPTY} {EMPTY_NEXT}</p>
        ) : (
          <p className={styles.stat}>{inWindow} of {total} guides are within their recheck window.</p>
        )}
        <p className={styles.note}>
          {due > 0 && `${due} ${due === 1 ? "is" : "are"} overdue and listed first. Until rechecked, compare each step with the official pages the guide links to. `}
          {unknown > 0 && anyConfirmed && ok(UNCONFIRMED_COUNT) && `Guides without a confirmed check date: ${unknown}. `}
          {anyConfirmed && rule("meaning") && ok(NOT_HUMAN) && `${CHECK_RULE.meaning} ${NOT_HUMAN} `}
          {rechecking > 0 && `${rechecking} ${rechecking === 1 ? "is" : "are"} being rechecked because an official page it relies on changed. `}
          Worked out on <time dateTime={today}>{checkedLabel(today)}</time>. <Link className={styles.link} href="/trust">How we check</Link>.
        </p>
      </section>
      {tableReady && <section className={styles.section} aria-labelledby="list-title">
        <h2 id="list-title" className={styles.h2}>Every guide</h2>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <caption className="visually-hidden">{CAPTION}</caption>
            <thead>
              <tr>
                <th scope="col">Guide</th>
                <th scope="col">Kind</th>
                <th scope="col">Sources checked</th>
                <th scope="col">Recheck due</th>
              </tr>
            </thead>
            <tbody>
              {guides.map((g) => (
                <tr key={g.slug}>
                  <td data-label="Guide"><Link href={`/guides/${g.slug}`}>{g.title}</Link></td>
                  <td data-label="Kind">{g.kind}</td>
                  <td data-label="Sources checked">
                    {/* The rule: an overdue check's date is not shown as a check (lib/trust/check-rule.ts). The date shows
                        once the reader's browser confirms it is current, and gives way to the listOverdue words when it runs out
                        on a page left open; until then, and without JavaScript, the cell is empty (WhileCurrent). */}
                    {g.state === "due" ? CHECK_RULE.listOverdue
                      : g.state === "in-window" && g.checkedOn && g.dueOn ? (
                        <WhileCurrent on={g.checkedOn} dueOn={g.dueOn} fallback={CHECK_RULE.listOverdue}>
                          <time dateTime={g.checkedOn}>{checkedLabel(g.checkedOn)}</time>
                        </WhileCurrent>
                      ) : NOT_CONFIRMED}
                  </td>
                  <td data-label="Recheck due" className={g.state === "in-window" ? undefined : styles.due}>
                    {g.dueOn ? <time dateTime={g.dueOn}>{checkedLabel(g.dueOn)}</time> : DUE_UNKNOWN}
                    {g.state === "due" && " (overdue)"}
                    {(() => {
                      const r = recheckFor(`/guides/${g.slug}`);
                      return r ? <> Being rechecked since <time dateTime={r.raisedOn}>{checkedLabel(r.raisedOn)}</time>: a source changed.</> : null;
                    })()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>}
    </TrustShell>
  );
}
