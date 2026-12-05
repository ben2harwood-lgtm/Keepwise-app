import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";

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
      <div className="emergency-band">
        <div className="container">
          If something is happening right now, see the{" "}
          <Link href="/emergency">emergency signpost</Link>.
        </div>
      </div>
      {children}
      <SiteFooter />
    </>
  );
}
