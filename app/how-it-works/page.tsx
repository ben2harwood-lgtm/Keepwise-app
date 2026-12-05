import Link from "next/link";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { brand } from "@/lib/brand";

export const metadata: Metadata = {
  title: "How it works",
  description:
    "A short safety check, a few structured questions, then a plan you can act on in minutes. No child account, no app on their phone, no uploads, and no child-identifiable data.",
};

/**
 * /how-it-works (spec §5.2). The three steps + what's inside. Composed from the
 * home page's process section and the spec's milestone description.
 */
export default function HowItWorksPage() {
  return (
    <>
      <SiteHeader descriptor="How it works" />
      <main>
        <section className="page-hero">
          <div className="container">
            <p className="eyebrow">How it works</p>
            <h1 className="page-title">
              A short safety check, a few questions, then a plan you can act on —
              in minutes.
            </h1>
            <p className="page-lede">
              No child account, no app on their phone, no uploads, no screenshots,
              and no child-identifiable data required. {brand.name} is parent
              education and planning — not monitoring software.
            </p>
          </div>
        </section>

        <section className="section" style={{ paddingTop: 0 }}>
          <div className="container two-col">
            <div>
              <p className="eyebrow">The three steps</p>
              <h2 className="section-title">
                From a couple of minutes of answers to one clear plan.
              </h2>
              <p className="section-kicker">
                The order is the point: you act once, on the things that matter
                most for your child right now.
              </p>
            </div>
            <div className="artefact">
              <div className="artefact__body">
                <div className="action-list">
                  <div className="action-item">
                    <div className="action-number">1</div>
                    <div>
                      <strong>Start the safety check.</strong>
                      <span>
                        Choose the age band, situation and broad areas you are
                        planning around.
                      </span>
                    </div>
                  </div>
                  <div className="action-item">
                    <div className="action-number">2</div>
                    <div>
                      <strong>
                        Answer a few questions about your household.
                      </strong>
                      <span>
                        Just structured questions — no names, schools, photos or
                        message uploads.
                      </span>
                    </div>
                  </div>
                  <div className="action-item">
                    <div className="action-number">3</div>
                    <div>
                      <strong>Receive your plan in minutes.</strong>
                      <span>
                        Your plan is assembled from guidance our editors have
                        reviewed, dated and versioned, and links directly into the
                        guides and playbooks that apply.
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="section section-soft">
          <div className="container editorial-layout">
            <div>
              <p className="eyebrow">What&apos;s inside</p>
              <h2 className="editorial-lead">
                Everything you need to act this week — your plan, the guides for
                your apps, and the words to use.
              </h2>
            </div>
            <div className="artefact-menu">
              <div className="artefact-row">
                <div className="code">Plan</div>
                <div>
                  <h3>{brand.name} Household Plan</h3>
                  <p>
                    Your first three actions, a plain read of where your child is
                    most exposed, and one conversation to have this week.
                  </p>
                </div>
              </div>
              <div className="artefact-row">
                <div className="code">Library</div>
                <div>
                  <h3>Current Guidance Library</h3>
                  <p>
                    Age-band packs, platform setting guides, threat playbooks,
                    conversation scripts and the Family Agreement builder.
                  </p>
                </div>
              </div>
              <div className="artefact-row">
                <div className="code">Updates</div>
                <div>
                  <h3>Stay Current Briefing</h3>
                  <p>
                    Monthly notes on what changed, what it means, and what to check
                    next — your first year is included.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="section">
          <div className="container narrow" style={{ textAlign: "center" }}>
            <h2 className="section-title">See where your household stands.</h2>
            <p className="page-lede" style={{ margin: "0 auto 24px" }}>
              The safety check takes about two minutes and shows the right next
              step before you choose a package.
            </p>
            <p>
              <Link className="button button-primary" href="/start">
                Start the safety check
              </Link>
            </p>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
