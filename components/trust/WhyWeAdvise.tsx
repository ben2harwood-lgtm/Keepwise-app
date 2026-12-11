import React from "react";
import { cardsForPage } from "../../lib/trust/evidence";

/**
 * "Why we advise this" links for a page (Team 10, KW164), shown on guide pages under "Checked against". Server
 * component with plain anchors (next/link pushed TBT up on content pages). Renders nothing when no card applies.
 */
export function WhyWeAdvise({ page, className, headingClassName, listClassName }: {
  page: string;
  className?: string;
  headingClassName?: string;
  listClassName?: string;
}) {
  const cards = cardsForPage(page);
  if (cards.length === 0) return null;
  return (
    <section className={className} aria-labelledby="why-title">
      <h2 id="why-title" className={headingClassName}>Why we advise this</h2>
      <ul className={listClassName}>
        {cards.map((c) => (
          <li key={c.slug}><a href={`/trust/evidence/${c.slug}`}>{c.advice}</a></li>
        ))}
      </ul>
    </section>
  );
}
