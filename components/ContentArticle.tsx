import type React from "react";
import Link from "next/link";
import { Mdx } from "@/components/Mdx";
import type { ContentDoc } from "@/lib/content";

/**
 * Shared renderer for a single library document: title, the "last updated /
 * sources" currency stamp (the premium signal, spec §7.6), and the MDX body.
 */
export function ContentArticle({
  doc,
  kicker,
  backHref = "/library",
  backLabel = "All guidance",
  children,
}: {
  doc: ContentDoc;
  kicker: string;
  backHref?: string;
  backLabel?: string;
  children?: React.ReactNode;
}) {
  return (
    <main>
      <section className="page-hero">
        <div className="container narrow">
          <p className="eyebrow">
            <Link href={backHref}>{backLabel}</Link> &nbsp;/&nbsp; {kicker}
          </p>
          <h1 className="page-title">{doc.title}</h1>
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
          {doc.sources.length > 0 && (
            <div className="source-list" style={{ marginTop: 32 }}>
              {doc.sources.map((s) => (
                <span key={s} className="chip">
                  {s}
                </span>
              ))}
            </div>
          )}
          {children}
        </div>
      </section>
    </main>
  );
}
