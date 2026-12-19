import React from "react";
import { validDay } from "../../contracts/primitives";
import { apps } from "../../lib/first-phone/facts";
import type { Guide } from "../../lib/guides";
import styles from "./GuidePage.module.css";

/** "13-14" → "13 to 14". */
export function ageBandLabel(band: string): string {
  return band.replace("-", " to ");
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "2026-06-20" → "20 June 2026" (UK style, no time zone shift). */
export function checkedLabel(isoDate: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!m) return isoDate;
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}`;
}

export function ReaderAges({ bands, platform }: { bands: string[]; platform?: string }) {
  const app = apps.find((a) => a.id === platform);
  return (
    <>
      {bands.length > 0 && <li>Reader ages {bands.map(ageBandLabel).join(", ")}</li>}
      {app?.id === "whatsapp" && bands.length > 0 ? (
        <li>
          <a href={app.source} rel="noopener noreferrer">{app.ageLine}</a>{" "}
          Under 13? Check whether a parent-managed account is available in the UK. If in doubt, wait until 13.
        </li>
      ) : app ? (
        <li><a href={app.source} rel="noopener noreferrer">Check {app.name}’s minimum age and account rules</a></li>
      ) : platform && <li>Check the provider’s own minimum age before opening an account.</li>}
    </>
  );
}

export function recordedDay(value: unknown): value is string {
  return validDay(value) && value <= new Date().toISOString().slice(0, 10);
}

type LabelProps = { guide: Guide; freshness?: React.ReactNode };

export function GuideDetails({ guide, freshness }: LabelProps) {
  return (
    <>
      <ul className={styles.meta}>
        <li>{guide.kind}</li>
        <ReaderAges bands={guide.ageBands} platform={guide.platforms.length === 1 ? guide.platforms[0] : undefined} />
      </ul>
      <GuideLabels guide={guide} freshness={freshness} />
    </>
  );
}

/** Only the named source carries a consultation date. A help link alone says nothing about testing. */
export function GuideLabels({ guide, freshness }: LabelProps) {
  const source = guide.sourceLinks.find((s) => recordedDay(s.consultedOn));
  const help = guide.sourceLinks.find((s) => s.makerHelp === true);
  const app = guide.kind === "Setup guide" && guide.platforms.length === 1
    ? apps.find((a) => a.id === guide.platforms[0]) : undefined;
  const pointer = help ?? app?.parentPages[0];
  const test = guide.deviceTest;
  const tested = test && recordedDay(test.date) && test.device?.trim() && test.record?.trim();
  const full = guide.body.trim().length > 0;
  if (!freshness && !full && !pointer && !source && !tested) return null;
  return (
    <ul className={styles.meta}>
      {full && <li>Full guide</li>}
      {pointer && (
        <li>
          Pointer to the maker’s help ·{" "}
          <a href={pointer.url} rel="noopener noreferrer">{"title" in pointer ? pointer.title : pointer.label}</a>
        </li>
      )}
      {freshness ? <li>{freshness}</li> : source?.consultedOn && (
        <li>
          Source consulted <time dateTime={source.consultedOn}>{checkedLabel(source.consultedOn)}</time>
          {source.url !== pointer?.url && <> · <a href={source.url} rel="noopener noreferrer">{source.title}</a></>}
        </li>
      )}
      {tested && (
        <li>Device-tested <time dateTime={test.date}>{checkedLabel(test.date)}</time> on {test.device}</li>
      )}
    </ul>
  );
}
