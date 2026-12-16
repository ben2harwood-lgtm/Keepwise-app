import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { checkedLabel, recordedDay } from "@/components/guides/GuideLabels";
import { brand } from "@/lib/brand";
import { getGuide } from "@/lib/guides";
import styles from "./kit.module.css";

export const titles = {
  "upper-primary": "Upper primary · Where will the phones sleep?",
  "secondary-transition": "Starting secondary school · Bringing a school device home",
  "local-parents": "Local parent bulletin · A text from a new number",
  january: "January · Back to school nights",
  "two-phones": "Two phones, one request for money",
  "first-phone": "A first phone · One page to print",
};

type Item = keyof typeof titles;

export function KitPage({ item, children }: { item?: Item; children: React.ReactNode }) {
  // Additional build-time hold, independent of the site-wide release lists.
  if (process.env.KEEPWISE_BULLETIN_KIT !== "1") notFound();
  return (
    <div className={`narrow ${styles.kit}`}>
      <header>
        {brand.name}
        {item && <span className="no-print"> · <Link href="/for-schools/kit">Bulletin kit for editors</Link></span>}
      </header>
      <main>
        <h1>{item ? titles[item] : "Bulletin kit for editors"}</h1>
        {children}
      </main>
      <footer>tell us to stop and we will</footer>
    </div>
  );
}

// Match the specific consulted page, never the guide's edit date or undated further reading.
const sources = {
  "screen-time-agreement": ["UK Chief Medical Officers", "UK Chief Medical Officers"],
  "school-devices": ["Department for Education", "filtering and monitoring core standard"],
  "hi-mum-texts": ["PSNI", "PSNI:"],
  "first-iphone": ["Apple", "Apple: use Screen Time"],
  "first-android": ["Google", "Google: Get started"],
};

type GuideSlug = keyof typeof sources;

export function Source({ guide }: { guide: GuideSlug }) {
  const [label, match] = sources[guide];
  const source = getGuide(guide)?.sourceLinks.find(link => link.title.includes(match));
  if (!source || !recordedDay(source.consultedOn)) throw new Error(`Missing dated source for ${guide}`);
  return (
    <p className={styles.source}>
      Source · <a href={source.url} rel="noreferrer">{label}</a> · Last checked{" "}
      <time dateTime={source.consultedOn}>{checkedLabel(source.consultedOn)}</time>
    </p>
  );
}

export function Bulletin({ item, guide, children }: { item: Item; guide: GuideSlug; children: string }) {
  return (
    <KitPage item={item}>
      <label htmlFor="bulletin">Select all the text in the box and copy it into your bulletin.</label>
      <textarea id="bulletin" rows={10} readOnly value={children} />
      <Source guide={guide} />
    </KitPage>
  );
}
