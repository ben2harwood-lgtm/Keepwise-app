import React from "react";
import Link from "next/link";
import { isFreeSiteOnly } from "../../lib/release";
import { FEATURES, MOMENTS, PILLARS, showStatus, tagFor, type Feature, type Pillar } from "./product";

/*
 * Shared marketing sections (homepage, /what-you-get, /how-it-works). Team 7 (Style).
 * Styles: the "Marketing" section of app/brand.css. Links are passed through `served` so a page never
 * links to a route this deployment would 404 (launch list, R0).
 */

export type Served = (path: string | undefined) => string | undefined;

/**
 * "Available now" appears only where a visitor can open the thing from this page. A feature that is live for
 * members but has no page a visitor can open here says "With membership" instead (12 Dec plan: no label that
 * looks live but leads nowhere).
 */
export function Tag({ f, linked = true }: { f: { status: "now" | "planned"; when?: string }; linked?: boolean }) {
  if (!showStatus()) return null;
  const t = tagFor(f);
  if (t) return <span className="kw-home-tag">{t}</span>;
  return linked ? <span className="kw-mk-now">Available now</span> : <span className="kw-home-tag">With membership</span>;
}

/** Fear-led "why now" band. Only claims from content/claims/register.json; the figure is CLM-008. */
export function WhyNow() {
  return (
    <section className="kw-mk-why" aria-labelledby="kw-why-title">
      <div className="container">
        <p className="kw-home-label kw-home-label--on-dark">Why now</p>
        <h2 id="kw-why-title" className="kw-mk-why__title">The scams changed. Most family rules didn&apos;t.</h2>
        <div className="kw-mk-why__grid">
          <div>
            <h3>The voice sounds right</h3>
            <p>AI can copy a voice, a face and a writing style. A panicked call from &ldquo;your son&rdquo; can sound exactly like him.</p>
          </div>
          <div>
            <h3>The text knows your name</h3>
            <p>&ldquo;Hi Mum, new number&rdquo; and fake parcel texts often arrive in perfect English, at the worst moment, asking for money today.</p>
          </div>
          <div>
            <h3>The chatbot has no house rules</h3>
            <p>Children use AI for homework and company, often with no family agreement on what is fine and what is not.</p>
          </div>
        </div>
        <p className="kw-mk-why__stat">
          In 2025, <strong>people and businesses in the UK lost £576.4 million to scams that tricked them into sending money</strong>.
          <span className="kw-mk-why__src"> Source: UK Finance, Annual Fraud Report 2026.</span>
        </p>
      </div>
    </section>
  );
}

/** R0 shows only the moments a visitor can try on the free site. */
export function Moments({ served }: { served: Served }) {
  const freeOnly = isFreeSiteOnly();
  const moments = freeOnly ? MOMENTS.filter((m) => m.status === "now" && served(m.href)) : MOMENTS;
  return (
    <section className="kw-home-section" aria-labelledby="kw-moments-title">
      <div className="container">
        <div className="kw-home-head">
          <p className="kw-home-label">What it feels like</p>
          <h2 id="kw-moments-title" className="kw-home-h2">
            {freeOnly ? "What you can try with your family." : "Seven moments that turn worry into a family routine."}
          </h2>
          {!freeOnly && showStatus() && <p className="kw-home-sub">Some are ready today. The rest are being built, and each is marked.</p>}
        </div>
        <ol className="kw-mk-moments">
          {moments.map((m, i) => {
            const href = served(m.href);
            const body = (
              <>
                <span className="kw-mk-moment__n" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
                <span className="kw-mk-moment__title">{m.title}</span>
                <span className="kw-mk-moment__line">{m.line}</span>
                <span className="kw-mk-moment__foot"><Tag f={m} linked={!!href} />{href && <span className="kw-mk-moment__go">{href.startsWith("/library") ? "Members" : "Try it free"} <span aria-hidden="true">→</span></span>}</span>
              </>
            );
            return (
              <li key={m.title} className={`kw-mk-moment${m.status === "now" || !showStatus() ? " kw-mk-moment--now" : ""}`}>
                {href ? <Link href={href} prefetch={false} className="kw-mk-moment__inner">{body}</Link> : <div className="kw-mk-moment__inner">{body}</div>}
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

function FeatureList({ items, served }: { items: Feature[]; served: Served }) {
  return (
    <ul className="kw-mk-list">
      {items.map((f) => {
        const href = f.status === "now" ? served(f.href) : undefined;
        return (
          <li key={f.name} data-status={showStatus() ? f.status : "now"}>
            <span className="kw-mk-list__name">
              {href ? <Link href={href} prefetch={false}>{f.name}</Link> : f.name}
              <Tag f={f} linked={!!href} />
            </span>
            <span className="kw-mk-list__what">{f.what}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** The whole package in one view: free for everyone, and what membership adds, by pillar. */
export function FullOffer({ served, compact = false }: { served: Served; compact?: boolean }) {
  const order: Pillar[] = ["spot", "setup", "grow"];
  const sorted = (xs: Feature[]) => [...xs].sort((a, b) => (a.status === b.status ? 0 : a.status === "now" ? -1 : 1));
  const current = FEATURES.filter((f) => f.status === "now");
  if (compact) {
    const free = current.filter((f) => f.access === "free");
    const member = current.filter((f) => f.access === "member");
    return (
      <div className="kw-mk-offer">
        <div className="kw-glass kw-mk-offer__col">
          <h3>Free for every family</h3>
          <p className="kw-home-fine">No account, no card. Worth having even if you never buy.</p>
          <FeatureList items={free.slice(0, 8)} served={served} />
        </div>
        <div className="kw-glass kw-mk-offer__col kw-mk-offer__col--member">
          <h3>One household membership adds</h3>
          <p className="kw-home-fine">For the whole household, kept current all year.</p>
          <FeatureList items={member.slice(0, 8)} served={served} />
        </div>
      </div>
    );
  }
  const features = isFreeSiteOnly() ? current : FEATURES;
  return (
    <div className="kw-mk-pillars">
      {order.map((p) => (
        <section key={p} className="kw-mk-pillar" aria-labelledby={`kw-pillar-${p}`}>
          <div className="kw-mk-pillar__head">
            <span className="kw-home-pillar__n" aria-hidden="true">{PILLARS[p].n}</span>
            <h2 id={`kw-pillar-${p}`} className="kw-home-h2">{PILLARS[p].title}</h2>
            <p className="kw-home-sub">{PILLARS[p].promise}</p>
          </div>
          <div className="kw-mk-offer">
            <div className="kw-glass kw-mk-offer__col">
              <h3>Free for every family</h3>
              <FeatureList items={sorted(features.filter((f) => f.pillar === p && f.access === "free"))} served={served} />
            </div>
            {features.some((f) => f.pillar === p && f.access === "member") && (
              <div className="kw-glass kw-mk-offer__col kw-mk-offer__col--member">
                <h3>In the household membership</h3>
                <FeatureList items={sorted(features.filter((f) => f.pillar === p && f.access === "member"))} served={served} />
              </div>
            )}
          </div>
        </section>
      ))}
    </div>
  );
}
