import Link from "next/link";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { SchoolEnquiryForm } from "@/components/SchoolEnquiryForm";
import { brand } from "@/lib/brand";

export const metadata: Metadata = {
  title: "For schools and PTAs",
  description:
    "A calm, credible online-safety option for your parent community — built around prevention, not panic. Parent education and planning, not monitoring, and no child data.",
};

/**
 * /for-schools (spec §5.2, content `13`). The B2B "digital readiness" channel.
 * Lead with parent education, never efficacy claims; be explicit we don't replace
 * the DSL and don't handle incidents. Enquiry only — no child data.
 */
export default function ForSchoolsPage() {
  return (
    <>
      <SiteHeader descriptor="For schools" />
      <main>
        <section className="page-hero">
          <div className="container">
            <p className="eyebrow">For schools and PTAs</p>
            <h1 className="page-title">
              Help your parents get ahead of the online risks facing children and
              teenagers.
            </h1>
            <p className="page-lede">
              A calm, practical online-safety offer for the parents in your school
              community — built around prevention, not panic. Parents complete a
              short questionnaire and receive a personalised household readiness
              plan: their top three actions, the settings that matter on the apps
              their child actually uses, and the conversation to have this week.
            </p>
          </div>
        </section>

        <section className="section" style={{ paddingTop: 0 }}>
          <div className="container">
            <div className="section-header">
              <div>
                <p className="eyebrow">What this is — and isn&apos;t</p>
                <h2 className="section-title">
                  Parent education for your community, not software for your school.
                </h2>
              </div>
              <p className="section-kicker">
                Grounded in current UK guidance from Ofcom, the NSPCC, CEOP and the
                Internet Watch Foundation.
              </p>
            </div>
            <div className="two-card-grid">
              <article className="card">
                <h3>What it is</h3>
                <p>
                  A clear, proportionate starting point for parents: a personalised
                  household readiness plan, plus optional briefings and ready-to-send
                  content for your existing parent channels.
                </p>
              </article>
              <article className="card">
                <h3>What it is not</h3>
                <p>
                  It&apos;s not monitoring or surveillance software, it doesn&apos;t
                  involve the children directly, and it doesn&apos;t collect
                  children&apos;s data. It does not replace your designated
                  safeguarding lead, and it signposts parents to the right
                  authorities for anything urgent.
                </p>
              </article>
            </div>
          </div>
        </section>

        <section className="section section-soft">
          <div className="container">
            <div className="section-header">
              <div>
                <p className="eyebrow">Ways to work together</p>
                <h2 className="section-title">Three calm ways to start.</h2>
              </div>
            </div>
            <div className="three-col">
              <article className="card">
                <h3>Community briefing</h3>
                <p>
                  A calm session (in person or recorded) for your parents on the
                  current risks and the few things worth doing.
                </p>
              </article>
              <article className="card">
                <h3>Parent readiness offer</h3>
                <p>
                  Your families get the household plan at a community rate, with an
                  optional ongoing update membership.
                </p>
              </article>
              <article className="card">
                <h3>Newsletter / comms pack</h3>
                <p>
                  Ready-to-send, non-alarmist content for your existing parent
                  channels.
                </p>
              </article>
            </div>
            <p className="section-kicker">
              Or start today, free: send families{" "}
              <Link href="/for-schools/family-challenge">the family week</Link>, five
              short evenings to do together, with nothing to sign up for.
            </p>
          </div>
        </section>

        <section className="section">
          <div className="container">
            <div className="section-header">
              <div>
                <p className="eyebrow">School pack preview</p>
                <h2 className="section-title">
                  Enough to assess fit before you share it with parents.
                </h2>
              </div>
              <p className="section-kicker">
                The pack is designed for parent communications teams and
                safeguarding leads to review before anything goes out.
              </p>
            </div>
            <div className="four-col">
              <article className="card">
                <h3>Briefing outline</h3>
                <p>
                  A calm session plan: what parents ask most, what has changed,
                  and what to check first at home.
                </p>
              </article>
              <article className="card">
                <h3>Take-home sample</h3>
                <p>
                  A parent-facing one-pager showing the Household Plan, Control
                  Centre and family agreement format.
                </p>
              </article>
              <article className="card">
                <h3>Safeguarding routing note</h3>
                <p>
                  Clear wording that {brand.name} is not casework, incident
                  handling or a replacement for your DSL routes.
                </p>
              </article>
              <article className="card">
                <h3>Low staff burden</h3>
                <p>
                  Ready-to-send newsletter copy and parent FAQs, with no child
                  details, screenshots or case information requested.
                </p>
              </article>
            </div>
          </div>
        </section>

        <section className="section">
          <div className="container two-col">
            <div>
              <p className="eyebrow">Data &amp; safeguarding</p>
              <h2 className="section-title">
                We collect the minimum, and no child-identifiable data.
              </h2>
              <p className="section-kicker">
                We work within UK GDPR and are happy to share our privacy notice
                and the boundaries of what we do and don&apos;t do before anything
                goes to your parents. {brand.name} is a second channel to the
                consumer offer — start with a single briefing or enquiry.
              </p>
            </div>
            <SchoolEnquiryForm />
          </div>
        </section>
      </main>
      <SiteFooter note={`${brand.name} is parent education and planning, not monitoring, and not a replacement for your safeguarding lead.`} />
    </>
  );
}
