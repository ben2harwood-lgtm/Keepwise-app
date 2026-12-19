import React from "react";
import { notFound } from "next/navigation";
import { SignpostBlock } from "../../../components/FirstPhonePack";
import callback from "../../../content/evidence/call-back-on-a-number-you-know.json";
import codeWord from "../../../content/evidence/code-word-never-replaces-the-callback.json";
import { requireLibraryAccess } from "../../../lib/guard";
import { MemberFrame } from "../../../lib/member/ui";
import { SIGNPOST, verifySignpost } from "../../../lib/signpost";

export const metadata = {
  title: "A suspicious call or voice note",
  robots: { index: false, follow: false },
};

const worries = [
  {
    label: "It sounds like someone in my family",
    advice: "A cloned voice can sound like a family member. Check with them even if they know your code word.",
  },
  {
    label: "They want money, a code or secrecy",
    advice: "Keep your money and codes to yourself. Talk to someone you trust, even if you were asked to keep it secret.",
  },
  {
    label: "Something else, or I’m unsure",
    advice: "Ignore any number they give you. If you can’t reach the person, try another family member you trust.",
  },
];

// Native disclosures keep each choice on the page, with no form or client handlers.
function Worries() {
  return (
    <>
      <h3>What worries you?</h3>
      {worries.map(({ label, advice }) => (
        <details className="fp-more" key={label}>
          <summary>{label}</summary>
          <p>{advice}</p>
          <p>{codeWord.advice}.</p>
          <p><strong>{callback.advice}.</strong></p>
        </details>
      ))}
    </>
  );
}

export default async function CallsPage() {
  if (process.env.KEEPWISE_KW158 !== "1") notFound();
  await requireLibraryAccess();
  verifySignpost();

  return (
    <MemberFrame title={metadata.title}>
      <SignpostBlock text={SIGNPOST} />
      <p>End the call or leave the voice note unanswered before you start.</p>
      <p><strong>Worried about your bank? Call 159, or the number on the back of your bank card.</strong></p>
      <h2>How did they contact you?</h2>
      <p>No audio is recorded, uploaded or analysed.</p>
      <details className="card fp-more">
        <summary>A phone call</summary>
        <p>Open your contacts instead of returning the call from your recent calls list.</p>
        <Worries />
      </details>
      <details className="card fp-more">
        <summary>A voice note</summary>
        <p>Leave the chat and find the person in your own contacts.</p>
        <Worries />
      </details>
    </MemberFrame>
  );
}
