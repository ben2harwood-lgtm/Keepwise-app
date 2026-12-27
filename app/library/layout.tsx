import Link from "next/link";
import styles from "./dashboard.module.css";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { ClearSharedFragment } from "@/components/check-anything/ClearSharedFragment";
import { approved } from "@/lib/household/copy";
import { urgentLine } from "@/lib/safety/line-fixes";
import { MenuShell } from "@/components/member/MenuShell";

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

export default function LibraryLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <SiteHeader descriptor="Library" />
      <ClearSharedFragment />
      {/* A labelled landmark, so screen reader users can find it and no content sits outside a landmark. */}
      <aside className={`emergency-band ${styles.emergency}`} aria-label="Emergency help">
        <div className="container">
          {urgentLine()} For other urgent problems, see the{" "}
          <Link href="/emergency">emergency signpost</Link>.
        </div>
      </aside>
      {/* Closed, members see exactly what they saw before (the ten links above each page title stay). */}
      {approved("menu") ? <MenuShell>{children}</MenuShell> : children}
      <SiteFooter />
    </>
  );
}
