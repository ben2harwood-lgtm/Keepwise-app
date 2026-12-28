import Link from "next/link";
import React, { type ReactNode, type CSSProperties } from "react";
import { servedPath } from "../release";
import { approved } from "../household/copy";
export const memberInput: CSSProperties = { width: "100%", minWidth: 0, maxWidth: "100%", minHeight: 44, padding: "0.5rem", font: "inherit", boxSizing: "border-box" };
export const memberButton: CSSProperties = { maxWidth: "100%", whiteSpace: "normal", padding: "0.75rem 1rem", lineHeight: 1.4 };
/** `first` goes above everything else on the page. */
export function MemberFrame({ title, first, children }: { title: string; first?: ReactNode; children: ReactNode }) {
  return <main className="section"><div className="container narrow" style={{ minWidth: 0, overflowWrap: "anywhere" }}>
    {first}
    {/* The old row of ten links goes at every width once the side menu is open (app/library/layout.tsx): one
        navigation, not two. Emails is reached from Your account (/account, "Choose your emails"). Closed: as before. */}
    {!approved("menu") && <nav aria-label="Member library" className="no-print" style={{ display: "flex", flexWrap: "wrap", gap: "1rem", marginBottom: "2rem" }}>
      {[["/library", "Family dashboard"], ["/library/household", "Household"], ["/library/courses", "Courses"], ["/library/tools", "Tools"],
        ["/library/practice", "Practice"], ["/library/platforms", "App guides"], ["/library/whats-changing", "What's changing"], ["/library/programmes", "Programmes"], ["/library/academy", "Academy"], ["/library/emails", "Emails"]].filter(([href]) => servedPath(href)).map(([href, label]) =>
        <Link key={href} prefetch={false} href={href}>{label}</Link>)}
    </nav>}
    <h1 className="page-title">{title}</h1>{children}
    <p style={{ marginTop: "2rem" }}><a href="/emergency">Something happening now? Official help</a></p>
  </div></main>;
}
