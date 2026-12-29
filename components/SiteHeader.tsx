import React from "react";
import Link from "next/link";
import { brand } from "../lib/brand";
import { salesShown, servedPath } from "../lib/release";
import { SiteMenu } from "./SiteMenu";

/**
 * Global header. Nav links only to pages on the launch list (lib/launch.ts), so nothing 404s. The descriptor + wordmark read from the configurable brand
 * token, so the final brand name drops in via env without touching this file.
 */
function NavigationLinks({ storeApp }: { storeApp: boolean }) {
  const sales = salesShown() && !storeApp;
  const library = servedPath("/library");
  const account = servedPath("/account");
  const about = servedPath("/about");
  return (
    <>
      <Link href="/">Home</Link>
      <Link href="/what-you-get">What you get</Link>
      {sales && <Link href="/pricing" data-kw-buy="">Pricing</Link>}
      {library && <Link prefetch={false} href={library}>Library</Link>}
      <Link href="/checklist">Free checklist</Link>
      {account && <Link prefetch={false} href={account}>Your account</Link>}
      {about && <Link href={about}>About</Link>}
      <Link href="/emergency">Emergency</Link>
      {/* Names the plan as /what-you-get does, because /start asks only about a first phone. */}
      <Link className="button button-primary" href="/start">
        First-phone plan
      </Link>
    </>
  );
}

/** The K mark from the Version B design (website-v6). Decorative: the wordmark beside it names the link. */
export function BrandMark() {
  return (
    <svg viewBox="0 0 42 42" aria-hidden="true" focusable="false">
      <path fill="currentColor" d="M4 4Q4 2 6 2H15V20L32 2H40L23 20L41 40H27L15 25V36L4 41Z" />
      <path fill="currentColor" d="M18 2H28L18 13Z" opacity=".68" />
    </svg>
  );
}

/**
 * storeApp: the page knows that the iPhone or Android app is asking (inStoreApp), so the Pricing link is never sent
 * (Astra roll-112 Q01 J01-9). Pages built in advance can't know, and app/globals.css hides it there.
 */
export function SiteHeader({ descriptor, storeApp = false }: { descriptor?: string; storeApp?: boolean }) {
  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <Link className="brand-mark" href="/">
          <BrandMark />
          <strong>{brand.name}</strong>
          <span>{descriptor ?? brand.descriptor}</span>
        </Link>
        <nav className="nav site-nav--desktop" aria-label="Main navigation">
          <NavigationLinks storeApp={storeApp} />
        </nav>
        <SiteMenu>
          <NavigationLinks storeApp={storeApp} />
        </SiteMenu>
      </div>
    </header>
  );
}
