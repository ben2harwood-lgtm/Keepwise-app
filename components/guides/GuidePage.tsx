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
import { guideTemplateClaim } from "../../lib/trust/claims";
import { GUIDE_CHECK_DATES_OPEN } from "../../lib/launch";
import { WhyWeAdvise } from "../trust/WhyWeAdvise";
import { TwoPhoneTest } from "./TwoPhoneTest";
import { WatchedDevice } from "../safety/WatchedDevice";
import { guideNeedsWarning } from "../../lib/safety/watched-device";
import styles from "./GuidePage.module.css";

const CHECKED = "AI checked the product instructions against official sources on [date].";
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
export function GuidePage({ guide, showFreshness }: { guide: Guide; showFreshness?: boolean }) {
  const area = guideArea(guide);
  return (
    <>
      <SearchArticle path={`/guides/${guide.slug}`} headline={guideTabTitle(guide)} dateModified={guide.updatedAt}
        parent={{ path: "/guides", name: "Free guides" }} />
      <SiteHeader descriptor={guide.kind === "Family guide" ? "Free family guide" : guide.kind} />
      <main className={styles.page}>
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
                  <SourceList heading={GUIDE_CHECK_DATES_OPEN && recordedDay(guide.sourcesCheckedOn) ? "Checked against" : "Sources consulted"}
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
          {/* Off for opening (lib/launch.ts): neither a check date nor the line saying there is none. */}
          {GUIDE_CHECK_DATES_OPEN && recordedDay(guide.sourcesCheckedOn) && guideTemplateClaim(CHECKED, guide.slug) && (
            <p className={styles.note}>AI checked the product instructions against official sources on <time dateTime={guide.sourcesCheckedOn}>{checkedLabel(guide.sourcesCheckedOn!)}</time>.</p>
          )}
          {GUIDE_CHECK_DATES_OPEN && !recordedDay(guide.sourcesCheckedOn) && guideTemplateClaim(UNCONFIRMED, guide.slug) && (
            <p className={styles.note}>{UNCONFIRMED}</p>
          )}
          <Research surface="/guides/[slug]" />
          <p className={styles.back}>
            <Link href="/guides">All free guides</Link>
          </p>
          <WhatNext page="guide" guide={guide} />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
