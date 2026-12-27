import React from "react";
import Link from "next/link";
import { concernLinks, offer } from "../lib/offer";

/** The buy button(s), always with the boundary line directly beside them. With sales off (R0, lib/release.ts) there is no buy link. */
export function BuyBox({ children, withFree = true, help, sales, choices = [{ href: offer.buyHref, label: offer.buyButton }] }: {
  children?: React.ReactNode;
  withFree?: boolean;
  /** Where to go for help, in place of the line below. */
  help?: React.ReactNode;
  sales: boolean;
  choices?: { href: string; label: string }[];
}) {
  return (
    <div className="buy-box" data-buy-box>
      {sales && choices.length > 0 && children}
      {(sales || withFree) && <p className="hero-actions">
        {sales && choices.map(({ href, label }) => (
          <Link key={href} className="button button-primary" href={href} data-buy data-kw-buy>
            {label}
          </Link>
        ))}
        {withFree && (
          <Link className="button button-secondary" href={offer.freeHref}>
            {offer.freeButton}
          </Link>
        )}
      </p>}
      <p className="fine" data-boundary>
        {offer.boundary}.{" "}
        {help ?? <>
          If you have a current concern, contact{" "}
          {concernLinks.map((l, i) => (
            <span key={l.href}>
              {i > 0 && " or "}
              <a href={l.href} rel="noopener noreferrer">
                {l.label}
              </a>
            </span>
          ))}
          , or use the <Link href="/emergency">emergency signpost</Link>.
        </>}
      </p>
    </div>
  );
}
