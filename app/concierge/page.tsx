import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { brand } from "@/lib/brand";

export const metadata: Metadata = {
  title: "Concierge",
  description:
    "The done-with-you Concierge service isn't currently offered. Everything is now included in the Keepwise system.",
};

/**
 * Concierge retired 2026-07-04 (per-customer human labour, by definition, is out
 * of scope for the fully automated offer). This route stays live as a brief,
 * honest notice pointing at /what-you-get (/pricing is held until checkout opens). The ConciergeEnquiryForm component and
 * app/api/concierge/route.ts remain in the repo but unreferenced — dormant
 * sockets, not deleted, so the service could be re-lit later without a rebuild.
 */
export default function ConciergePage() {
  return (
    <>
      <SiteHeader />
      <main>
        <section className="page-hero">
          <div className="container">
            <p className="eyebrow">Concierge</p>
            <h1 className="page-title">
              The done-with-you Concierge service isn&apos;t currently offered.
            </h1>
            <p className="page-lede">
              Everything is now included in the {brand.name} membership — the
              personalised plan, the full library, the conversation scripts, the
              Family Agreement builder, the printables and a year of updates.
              There&apos;s nothing left to book separately.
            </p>
            <p className="page-lede">
              <Link className="button button-primary" href="/what-you-get">
                See what&apos;s included
              </Link>
            </p>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
