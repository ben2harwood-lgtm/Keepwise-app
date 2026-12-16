import { searchMetadata } from "@/lib/search";
import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { TrustShell } from "../../../components/trust/TrustShell";
import styles from "../../../components/trust/Trust.module.css";

const LEDE = "The people responsible for KeepWise, and the AI tools that do much of the work.";

export const metadata: Metadata = {
  ...searchMetadata("/trust/people"),
  title: "Who is behind KeepWise",
  description: LEDE,
};

/**
 * /trust/people (KW140, Team 10). Team only until advisers give written consent (G5). No implied endorsement, no
 * logos, no employer. Ben chooses how he is named before this page is published.
 */
export default function PeoplePage() {
  return (
    <TrustShell current="/trust/people" title="Who is behind KeepWise" lede={LEDE}>
      <section className={`kw-glass ${styles.panel}`} aria-labelledby="ben-title">
        <h2 id="ben-title" className={styles.h2}>Ben, founder</h2>
        <div className={styles.prose}>
          <p>
            Ben started KeepWise and is responsible for it. He approves every claim KeepWise makes about itself and
            decides what is published. He is the named educator and safeguarding lead for the family course
            &ldquo;AI, Fakes &amp; What to Trust&rdquo;.
          </p>
        </div>
      </section>
      <section className={`kw-glass ${styles.panel}`} aria-labelledby="ai-title">
        <h2 id="ai-title" className={styles.h2}>The AI tools we use</h2>
        <div className={styles.prose}>
          <p>
            AI models draft much of KeepWise&rsquo;s writing and code and run many of its checks, working to written
            rules. Anything touching payments, personal data, privacy or legal wording is checked by a second AI model
            from a different company before it goes live. AI tools never publish on their own.
          </p>
        </div>
      </section>
      <section className={`kw-glass ${styles.panel}`} aria-labelledby="advisers-title">
        <h2 id="advisers-title" className={styles.h2}>Advisers</h2>
        <div className={styles.prose}>
          <p>
            We will list an adviser here only with their written permission,
            saying what they looked at and when. Being listed never means they endorse KeepWise.
          </p>
          <p><Link href="/trust#q-who">Who writes and checks our advice</Link>.</p>
        </div>
      </section>
    </TrustShell>
  );
}
