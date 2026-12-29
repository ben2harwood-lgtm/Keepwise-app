import { SearchArticle } from "@/components/SearchArticle";
import React from "react";
import Link from "next/link";
import { SiteHeader } from "../SiteHeader";
import { SiteFooter } from "../SiteFooter";
import { Mdx } from "../Mdx";
import { FreshnessMark } from "./FreshnessMark";
import { WhatNext } from "../free-tools/WhatNext";
import { GuideDetails, checkedLabel, recordedDay } from "./GuideLabels";
import { RecheckReminder } from "../notices/RecheckReminder";
import { guideArea, guideTabTitle, type Guide } from "../../lib/guides";
import { Research } from "../trust/Research";
import { checkRuleClaim, guideTemplateClaim } from "../../lib/trust/claims";
import { GUIDE_CHECK_DATES_OPEN } from "../../lib/launch";
import { CHECK_RULE, CHECK_RULE_CLAIMS, ruleToday, shownCheck } from "../../lib/trust/check-rule";
import { servedPath } from "../../lib/release";
import { WhyWeAdvise } from "../trust/WhyWeAdvise";
import { WhileCurrent } from "../trust/WhileCurrent";
import { TwoPhoneTest } from "./TwoPhoneTest";
import { WatchedDevice } from "../safety/WatchedDevice";
import { guideNeedsWarning } from "../../lib/safety/watched-device";
import styles from "./GuidePage.module.css";

const UNCONFIRMED = "No full source check confirmed for this version.";

function SourceList({ heading, links, showDates = true }: { heading: string; links: Guide["sourceLinks"]; showDates?: boolean }) {
  if (!links.length) return null;
  return (
    <>
      <h2 className={styles.h2}>{heading}</h2>
      <ul className={styles.sourceList}>
        {links.map((s) => (
          <li key={s.url}>
            <a href={s.url} rel="noopener noreferrer">{s.title}</a>
            {showDates && recordedDay(s.consultedOn) && <> · <time dateTime={s.consultedOn}>{checkedLabel(s.consultedOn)}</time></>}
          </li>
        ))}
      </ul>
    </>
  );
}

/**
 * A public guide, /guides/[slug] (Team 8). Server component. Calm product copy: the guide body,
 * source and device records, and links to the pages consulted.
 */
/** A rule sentence with "[date]" in it, the date shown as a <time>. */
function dated(template: string, day: string) {
  const [before, after] = template.split("[date]");
  return <>{before}<time dateTime={day}>{checkedLabel(day)}</time>{after}</>;
}

export function GuidePage({ guide, showFreshness, today = ruleToday() }: { guide: Guide; showFreshness?: boolean; today?: string }) {
  const area = guideArea(guide);
  // The guide check rule (lib/trust/check-rule.ts) decides what shows: a current check, an overdue one, none, or
  // nothing at all while dates are locked. Each line needs Ben's sign-off and a served guide.
  const check = shownCheck(guide, today);
  const ruleLine = (key: keyof typeof CHECK_RULE) =>
    servedPath(`/guides/${guide.slug}`) && checkRuleClaim(CHECK_RULE_CLAIMS[key], CHECK_RULE[key], "/guides/[slug]");
  // How long a saved offline copy of this page stays true (lib/pwa/worker.js): while a check shows, until the day it is
  // due again. With no dated check on the page, nothing in it runs out. Older freshness marks set no day, so no copy is kept.
  const keep = !GUIDE_CHECK_DATES_OPEN || showFreshness ? undefined : check.state === "current" ? check.dueOn : "any";
  return (
    <>
      <SearchArticle path={`/guides/${guide.slug}`} headline={guideTabTitle(guide)} dateModified={guide.updatedAt}
        parent={{ path: "/guides", name: "Free guides" }} />
      <SiteHeader descriptor={guide.kind === "Family guide" ? "Free family guide" : guide.kind} />
      <main className={styles.page} data-kw-keep={keep}>
        <section className={`kw-backdrop ${styles.hero}`}>
          <div className="narrow">
            <p className={styles.kicker}>
              <Link href="/guides">Free guides</Link>
              {area && (
                <>
                  <span aria-hidden="true"> · </span>
                  <Link href={`/topics/${area.slug}`}>{area.name}</Link>
                </>
              )}
            </p>
            <h1 className={styles.title}>{guide.title}</h1>
            <p className={styles.lede}>{guide.summary}</p>
            {guideNeedsWarning(guide.slug) && <WatchedDevice />}
            <GuideDetails guide={guide} freshness={showFreshness && (
              <FreshnessMark guide={guide} page={`/guides/${guide.slug}`} />
            )} />
          </div>
        </section>

        <div className={`narrow ${styles.body}`}>
          <article className={styles.article}>
            <Mdx source={guide.body} />
          </article>

          <TwoPhoneTest slug={guide.slug} />

          {guide.sourceLinks.length > 0 && (
            <section id="sources-title" className={`kw-glass ${styles.sources}`} aria-label="Guide sources">
              {showFreshness ? (
                <SourceList heading="Further reading" links={guide.sourceLinks} showDates={false} />
              ) : (
                <>
                  {/* "Checked against" only after a recorded full check; a single consulted date is not a full check. */}
                  <SourceList heading={check.state === "current" ? "Checked against" : "Sources consulted"}
                    links={guide.sourceLinks.filter((s) => recordedDay(s.consultedOn))} />
                  <SourceList heading="Further reading" links={guide.sourceLinks.filter((s) => !recordedDay(s.consultedOn))} />
                </>
              )}
              <p className={styles.note}>
                Menus and services change. If what you see differs, the official page is the one to follow.
              </p>
            </section>
          )}

          <div className={`kw-glass ${styles.sources}`}>
            <RecheckReminder title={guideTabTitle(guide)} path={`/guides/${guide.slug}`} />
          </div>

          <WhyWeAdvise
            page={`/guides/${guide.slug}`}
            className={`kw-glass ${styles.sources}`}
            headingClassName={styles.h2}
            listClassName={styles.sourceList}
          />

          {/* An edit is not a source check. sourcesCheckedOn is set only when a review record confirms this version
              (lib/trust/source-review.ts), and the line says an AI model did the checking (Astra B61, J01-2, J01-6). */}
          {recordedDay(guide.updatedAt) && guideTemplateClaim("Updated [date]", guide.slug) && (
            <p className={styles.note}>Updated <time dateTime={guide.updatedAt}>{checkedLabel(guide.updatedAt)}</time></p>
          )}
          {/* Locked (lib/launch.ts): no check line at all. Otherwise exactly one, by the rule. */}
          {/* Shown only once the reader's browser confirms the check is current, and hidden when it runs out, even on a
              tab left open; without JavaScript it never shows (WhileCurrent). */}
          {check.state === "current" && ruleLine("guideChecked") && (
            <WhileCurrent on={check.on} dueOn={check.dueOn}>
              <p className={styles.note}>{dated(CHECK_RULE.guideChecked, check.on)}</p>
            </WhileCurrent>
          )}
          {check.state === "overdue" && ruleLine("guideOverdue") && <p className={styles.note}>{CHECK_RULE.guideOverdue}</p>}
          {check.state === "none" && guideTemplateClaim(UNCONFIRMED, guide.slug) && (
            <p className={styles.note}>{UNCONFIRMED}</p>
          )}
          <Research surface="/guides/[slug]" />
          <p className={styles.back}>
            <Link href="/guides">All free guides</Link>
          </p>
          <WhatNext page="guide" guide={guide} />
        </div>
      </main>
      {/* On a guide page the footer's check date is this guide's own current check, never another guide's, and none
          when its check is overdue or unconfirmed (lib/trust/check-rule.ts). */}
      <SiteFooter checkDate={check.state === "current" ? { on: check.on, dueOn: check.dueOn } : null} />
    </>
  );
}
