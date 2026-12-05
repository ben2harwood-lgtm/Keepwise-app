import type { Metadata } from "next";
import { byType } from "@/lib/content";
import { ContentArticle } from "@/components/ContentArticle";
import { requireLibraryAccess } from "@/lib/guard";

export const metadata: Metadata = { title: "Conversation library" };

/** Conversation library + "what not to say" card (`17`). */
export default async function ConversationsPage() {
  await requireLibraryAccess();
  const docs = byType("conversation");
  if (docs.length === 0) {
    return (
      <main>
        <section className="page-hero">
          <div className="container narrow">
            <h1 className="page-title">Conversation library</h1>
            <p className="page-lede">This library is being prepared.</p>
          </div>
        </section>
      </main>
    );
  }
  // Render the primary conversation doc (and any others stacked beneath).
  return (
    <>
      {docs.map((doc) => (
        <ContentArticle
          key={doc.slug}
          doc={doc}
          kicker="Conversation library"
          backLabel="Library"
        />
      ))}
    </>
  );
}
