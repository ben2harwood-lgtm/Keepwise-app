import React from "react";
import Link from "next/link";
import { concernLinks, offer } from "../lib/offer";

const [nspcc, ceop] = concernLinks;

/** The buy button(s), always with the boundary line directly beside them. With sales off (R0, lib/release.ts) there is no buy link. */
export function BuyBox({ children, withFree = true, sales, choices = [{ href: offer.buyHref, label: offer.buyButton }] }: {
  children?: React.ReactNode;
  withFree?: boolean;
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
        If anyone is in immediate danger or someone is threatening violence, call 999 now. KeepWise is for prevention planning, not emergency help.
        If you suspect online child sexual abuse or grooming and it isn’t an emergency, call the police on 101 now. In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101.
        For suspected online child sexual abuse or grooming, you can also report to <a href={ceop.href} rel="noopener noreferrer">CEOP</a>. If you’ve already told the police or children’s social services, you don’t need to tell CEOP as well.
        For a worry about a child, contact the <a href={nspcc.href} rel="noopener noreferrer">NSPCC</a>.
        For anything else, see our <Link href="/emergency">emergency help page</Link>.
      </p>
    </div>
  );
}
