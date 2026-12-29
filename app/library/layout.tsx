import Link from "next/link";
import styles from "./dashboard.module.css";
import { SiteHeader } from "@/components/SiteHeader";
import { inStoreApp } from "@/lib/billing/offers";
import { SiteFooter } from "@/components/SiteFooter";
import { ClearSharedFragment } from "@/components/check-anything/ClearSharedFragment";
import { approved } from "@/lib/household/copy";
import { urgentLine } from "@/lib/safety/line-fixes";
import { MenuShell } from "@/components/member/MenuShell";
import { getCapability } from "@/features/_shell";
import { LeaveNow } from "@/features/something-happened/ui/leave";

/**
 * Chrome for all /library/** routes. force-dynamic makes the subtree render per
 * request, so the per-page access guards (lib/guard.ts) run on every request.
 *
 * NOTE: the access gate lives IN each page (requireLibraryAccess / canAccessLibrary),
 * NOT here. A layout that conditionally drops `children` still renders them into
 * the RSC payload and leaks gated content — so gating must redirect before content
 * renders, which only a page-level guard can do.
 */
export const dynamic = "force-dynamic";

/** The band's words with group library-999 open (CLM-422-304, 305). */
const LIBRARY_999 = {
  line: urgentLine(),
  link: "Find official help",
} as const;

export default async function LibraryLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <SiteHeader descriptor="Library" storeApp={await inStoreApp()} />
      {/* Not in the page, which waits for the sign-in check. It shows on that one page, and only once the feature is open. */}
      {getCapability("something-happened", process.env.LAUNCH_ALL === "1") && <LeaveNow path="/library/x/something-happened" />}
      <ClearSharedFragment />
      {/* A labelled landmark, so screen reader users can find it and no content sits outside a landmark. */}
      <aside className={`emergency-band ${styles.emergency}`} aria-label="Emergency help">
        {/* The 999 line first, word for word as signed for /emergency (Astra B01 J01-2; group library-999, pending).
            Closed: the band as joined, which already leads with the one signed 999 line. */}
        {approved("library-999") ? <div className="container">
          {LIBRARY_999.line} <Link href="/emergency">{LIBRARY_999.link}</Link>
        </div> : <div className="container">
          {urgentLine()} For other urgent problems, see the{" "}
          <Link href="/emergency">emergency signpost</Link><span aria-hidden="true">.</span>
        </div>}
      </aside>
      {/* Closed, members see exactly what they saw before (the ten links above each page title stay). */}
      {approved("menu") ? <MenuShell>{children}</MenuShell> : children}
      <SiteFooter />
    </>
  );
}
