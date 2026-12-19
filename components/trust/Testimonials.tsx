import React from "react";
import testimonials from "../../content/trust/testimonials.json";
import { recordedDay } from "../guides/GuideLabels";
import { trustClaim } from "../../lib/trust/claims";
import styles from "./Trust.module.css";

type Testimonial = {
  quote: string;
  firstName: string;
  role: string;
  relationship?: string;
  dateGiven: string;
  usedKeepWise: boolean;
  consentToPublish: boolean;
  paidOrIncentivised?: boolean;
};

const heading = "What families say";
const permission = "shared with permission";

function publishedQuotes(): Testimonial[] {
  if (!trustClaim(heading, "/about") || !trustClaim(permission, "/about")) return [];
  return (testimonials as Testimonial[]).filter(t => trustClaim(t.quote, "/about"));
}

export function Testimonials({ entries = publishedQuotes() }: { entries?: Testimonial[] }) {
  // An explicit empty relationship means none. Missing disclosure is not consent.
  const eligible = entries.filter(t => t.usedKeepWise === true && t.consentToPublish === true &&
    t.paidOrIncentivised === false && recordedDay(t.dateGiven) && t.quote?.trim() &&
    t.firstName?.trim() && t.role?.trim() && typeof t.relationship === "string");
  if (!eligible.length) return null;
  return (
    <section className={`kw-glass ${styles.panel}`} aria-labelledby="families-title">
      <h2 id="families-title" className={styles.h2}>{heading}</h2>
      {eligible.map(t => (
        <figure key={t.quote}>
          <blockquote>{t.quote}</blockquote>
          <figcaption className={styles.note}>
            {[t.firstName, t.role, t.relationship?.trim(), permission].filter(Boolean).join(", ")}
          </figcaption>
        </figure>
      ))}
    </section>
  );
}
