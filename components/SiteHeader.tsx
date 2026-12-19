import React from "react";
import Link from "next/link";
import { brand } from "../lib/brand";
import { pricingShown, salesShown, servedPath } from "../lib/release";

/**
 * Global header. Nav links only to pages on the launch list (lib/launch.ts), so nothing 404s. The descriptor + wordmark read from the configurable brand
 * token, so the final brand name drops in via env without touching this file.
 */
function NavigationLinks() {
  // R0 (lib/release.ts): no pricing, library or account links on the free-only site.
  const sales = salesShown();
  const about = servedPath("/about");
  return (
    <>
      <Link href="/">Home</Link>
      <Link href="/what-you-get">What you get</Link>
      {pricingShown() && <Link href="/pricing" data-kw-buy="">Pricing</Link>}
      {sales && <Link href="/library">Library</Link>}
      <Link href="/checklist">Free checklist</Link>
      {sales && <Link href="/account">Your account</Link>}
      {about && <Link href={about}>About</Link>}
      <Link href="/emergency">Emergency</Link>
      <Link className="button button-primary" href="/start">
        Start your check
      </Link>
    </>
  );
}

export function SiteHeader({ descriptor }: { descriptor?: string }) {
  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <Link className="brand-mark" href="/">
          <strong>{brand.name}</strong>
          <span>{descriptor ?? brand.descriptor}</span>
        </Link>
        <nav className="nav site-nav--desktop" aria-label="Main navigation">
          <NavigationLinks />
        </nav>
        <details className="site-menu">
          <summary>Menu</summary>
          <div className="nav" role="navigation" aria-label="Main navigation">
            <NavigationLinks />
          </div>
        </details>
      </div>
    </header>
  );
}
