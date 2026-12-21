import Link from "next/link";
import { Mdx } from "@/components/Mdx";
import type { ContentDoc } from "@/lib/content";
import { templateClaim } from "@/lib/trust/claims";

const DANGER = "If anyone is in immediate danger, call 999.";
const URGENT = "Something happened? Get urgent help";

/**
 * Shared renderer for a single library document: title, the "last updated /
 * sources" currency stamp (the premium signal, spec §7.6), and the MDX body.
 */
export function ContentArticle({
  doc,
  kicker,
  backHref = "/library",
  backLabel = "All guidance",
}: {
  doc: ContentDoc;
  kicker: string;
  backHref?: string;
  backLabel?: string;
}) {
  return (
    <main>
      <section className="page-hero">
        <div className="container narrow">
          <p className="eyebrow">
            <Link href={backHref}>{backLabel}</Link> &nbsp;/&nbsp; {kicker}
          </p>
          <h1 className="page-title">{doc.title}</h1>
          {/* The first 999 comes before the summary and labels on incident pages; other pages get a direct link to
              urgent help (Astra round 6, S5). Each line shows only once Ben has signed it off. */}
          {doc.type === "playbook" && templateClaim(DANGER, "components/ContentArticle.tsx", "/library/playbooks/[slug]") && (
            <p className="urgent-line">If anyone is in immediate danger, <a href="tel:999">call 999</a>.</p>
          )}
          {doc.type === "platform" && templateClaim(URGENT, "components/ContentArticle.tsx", "/library/platforms/[slug]") && (
            <p className="urgent-line"><Link href="/emergency">{URGENT}</Link></p>
          )}
          {doc.summary && <p className="page-lede">{doc.summary}</p>}
          <div className="trust-rail">
            {doc.type === "platform" && doc.body.trim() && <span className="chip">Full guide</span>}
            {doc.updatedAt && (
              <span className="chip chip-green">Updated {doc.updatedAt}</span>
            )}
            {doc.group && <span className="chip chip-quiet">{doc.group}</span>}
            {doc.ageBands.map((b) => (
              <span key={b} className="chip">
                {doc.type === "platform" ? "Reader ages" : "Age"} {b}
              </span>
            ))}
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container narrow">
          <Mdx source={doc.body} />
          {/* Publisher names are not shown as unlinked badges: each page cites its sources as task-specific links (Astra round 5, B7). */}
        </div>
      </section>
    </main>
  );
}
