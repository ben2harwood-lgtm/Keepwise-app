import type { Metadata } from "next";
import { byType } from "@/lib/content";
import { ContentArticle } from "@/components/ContentArticle";
import { requireLibraryAccess } from "@/lib/guard";
import { getConversations } from "@/lib/member/content";
import { ConversationOpeningPicker } from "@/components/ConversationOpeningPicker";
import { claims } from "@/lib/trust/claims-slim.generated.json";

/** The opening picker's wording (CLM-7800 to CLM-7802) shows to members only once Ben approves it; LAUNCH_ALL=1 previews it. */
const PICKER_CLAIMS = ["CLM-7800", "CLM-7801", "CLM-7802"];
function pickerApproved(): boolean {
  return PICKER_CLAIMS.every((id) => claims.some((c) => c.id === id && c.status === "approved"));
}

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
  const examples = process.env.LAUNCH_ALL === "1" || pickerApproved()
    ? getConversations().map(({ id, title, choices, nextStep }) => ({
      id, title, nextStep, phrases: choices.map(({ opening, followUp }) => ({ opening, followUp })),
    }))
    : [];
  // Render the primary conversation doc (and any others stacked beneath).
  return (
    <>
      {docs.map((doc, index) => (
        <ContentArticle
          key={doc.slug}
          doc={doc}
          kicker="Conversation library"
          backLabel="Library"
        >
          {index === 0 && examples.length > 0 && <ConversationOpeningPicker examples={examples} />}
        </ContentArticle>
      ))}
    </>
  );
}
