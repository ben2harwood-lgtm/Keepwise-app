"use client";
import React from "react";

/**
 * The phone menu: a native disclosure, so it opens before scripts start. Escape closes it and puts focus back on
 * "Menu", as a disclosure that covers the page should. Its links scroll inside it on a short screen (app/globals.css).
 */
export function SiteMenu({ children }: { children: React.ReactNode }) {
  return <details className="site-menu" onKeyDown={(event) => {
    const menu = event.currentTarget;
    if (event.key !== "Escape" || !menu.open) return;
    event.preventDefault();
    menu.open = false;
    menu.querySelector<HTMLElement>(":scope > summary")?.focus();
  }}>
    <summary>Menu</summary>
    <div className="nav" role="navigation" aria-label="Main navigation">
      {children}
    </div>
  </details>;
}
