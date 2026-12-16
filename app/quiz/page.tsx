import Link from "next/link";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { Quiz } from "@/components/Quiz";
import { planPrices } from "@/lib/offer";

export const metadata: Metadata = {
  title: "Readiness Check",
  description:
    "A free, two-minute readiness check for UK parents. A calm snapshot — not a scary score. No sign-up to start, no child name or school.",
};

/**
 * /quiz — the free Readiness Check (spec §7.2). Public, ungated. The interactive
 * logic lives in the Quiz client component; this page provides the brand shell.
 */
export default function QuizPage() {
  return (
    <>
      <SiteHeader descriptor="Readiness Check" />
      <main>
        <section className="page-hero">
          <div className="container">
            <p className="eyebrow">Free check</p>
            <h1 className="page-title">
              Start with a calm read on your household.
            </h1>
            <p className="page-lede">
              Eight questions, about two minutes. You get a calm, honest snapshot
              — not a scary score — and a clearer sense of whether the full
              Household System is worth it for you.
            </p>
            <div className="trust-rail">
              <span className="chip chip-green">No sign-up to start</span>
              <span className="chip chip-copper">No child name or school</span>
              <span className="chip">Built for UK parents</span>
            </div>
          </div>
        </section>

        <section className="section">
          <div className="container quiz-shell">
            <Quiz prices={planPrices()} />

            <aside className="artefact">
              <div className="artefact__body">
                <div className="artefact__meta">
                  <span className="chip chip-green">Example snapshot</span>
                </div>
                <h3>Your result will not be a score.</h3>
                <p>
                  It will land in one of three calm bands, with a plain-English
                  note about what to do next.
                </p>
                <div className="action-list">
                  <div className="action-item">
                    <div className="action-number">A</div>
                    <div>
                      <strong>In good shape</strong>
                      <span>Strong foundations; fine-tune newer AI risks.</span>
                    </div>
                  </div>
                  <div className="action-item">
                    <div className="action-number">B</div>
                    <div>
                      <strong>Clear opportunities</strong>
                      <span>
                        A few settings or conversations worth prioritising.
                      </span>
                    </div>
                  </div>
                  <div className="action-item">
                    <div className="action-number">C</div>
                    <div>
                      <strong>Worth a focused look</strong>
                      <span>No panic, but a focused hour would help.</span>
                    </div>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        </section>

        <section className="section section-soft">
          <div className="container two-col">
            <div>
              <p className="eyebrow">After the check</p>
              <h2 className="section-title">
                If you want the full picture, start the safety check next.
              </h2>
            </div>
            <div className="card">
              <h3>Your full plan goes deeper</h3>
              <p>
                It looks at your child&apos;s age, the apps they use, how and where
                they use their devices, and the conversations you&apos;ve had — and
                turns it into a personalised plan, in minutes, with direct links to
                the right guides.
              </p>
              <p style={{ marginTop: 20 }}>
                <Link className="button button-primary" href="/start">
                  Start the safety check
                </Link>
              </p>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter
        note={
          <>
            This check is educational only. It is not a safeguarding assessment,
            prediction or guarantee of safety. If something is happening right now,
            see the <Link href="/emergency">emergency signpost</Link> or call 999.
          </>
        }
      />
    </>
  );
}
