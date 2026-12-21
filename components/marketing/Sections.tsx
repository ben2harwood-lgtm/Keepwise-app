import React from "react";
import Link from "next/link";
import { FEATURES, MOMENTS, PILLARS, showStatus, type Pillar } from "./product";
import { displayItems, type DisplayItem, type DisplayStatus } from "./served";

/*
 * Shared marketing sections (homepage, /what-you-get, /how-it-works). Team 7 (Style).
 * Styles: the "Marketing" section of app/brand.css.
 */

/** Topic cards also use this tag inside their already checked free links. */
export function Tag({ f }: { f: DisplayStatus }) {
  if (!f.status || !showStatus()) return null;
  if (f.status === "now") return <span className="kw-mk-now">Available now</span>;
  return <span className="kw-home-tag">{f.status === "member" ? "With membership" : f.when ?? "Planned"}</span>;
}

/** Fear-led "why now" band. Only claims from content/claims/register.json; the figure is CLM-008. */
/** tone "light" sets the band on a light field, for pages where it would otherwise follow another deep band. */
export function WhyNow({ tone = "deep" }: { tone?: "deep" | "light" }) {
  const look = tone === "light" ? "kw-mk-why kw-mk-why--light kw-field--check" : "kw-mk-why kw-deep kw-deep--band";
  return (
    <section className={look} aria-labelledby="kw-why-title">
      <div className="container">
        <p className="kw-kicker">Why now</p>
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
export function Moments() {
  const moments = displayItems(MOMENTS);
  return (
    <section className="kw-home-section" aria-labelledby="kw-moments-title">
      <div className="container">
        <div className="kw-home-head">
          <p className="kw-home-label">What it feels like</p>
          <h2 id="kw-moments-title" className="kw-home-h2">
            {moments.length < MOMENTS.length ? "What you can try with your family." : "Six moments that turn worry into a family routine."}
          </h2>
          {moments.some(m => m.status === "planned") && <p className="kw-home-sub">Some are ready today. The rest are being built, and each is marked.</p>}
        </div>
        <ol className="kw-mk-moments">
          {moments.map((m, i) => {
            const { item, href } = m;
            const body = (
              <>
                <span className="kw-mk-moment__n" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
                <span className="kw-mk-moment__title">{item.title}</span>
                <span className="kw-mk-moment__line">{item.line}</span>
                <span className="kw-mk-moment__foot"><Tag f={m} />{href && <span className="kw-mk-moment__go">{item.access === "member" ? "Members" : "Try it free"} <span aria-hidden="true">→</span></span>}</span>
              </>
            );
            return (
              <li key={item.title} className={`kw-mk-moment${m.status === "now" ? " kw-mk-moment--now" : ""}`}>
                {href ? <Link href={href} prefetch={false} className="kw-mk-moment__inner">{body}</Link> : <div className="kw-mk-moment__inner">{body}</div>}
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

type ListItem = DisplayItem<{ name: string; what?: string }>;

export function FeatureList({ items, inline = false }: { items: ListItem[]; inline?: boolean }) {
  if (!items.length) return null;
  return (
    <ul className={inline ? "kw-mk-list kw-mk-list--inline" : "kw-mk-list"}>
      {items.map((f) => (
        <li key={f.item.name} data-status={f.status}>
          <span className="kw-mk-list__name">
            {f.href ? <Link href={f.href} prefetch={false}>{f.item.name}</Link> : f.item.name}
            <Tag f={f} />
          </span>
          {f.item.what && <span className="kw-mk-list__what">{f.item.what}</span>}
        </li>
      ))}
    </ul>
  );
}

/** The whole package in one view: free for everyone, and what membership adds, by pillar. */
export function FullOffer({ compact = false }: { compact?: boolean }) {
  const order: Pillar[] = ["spot", "setup", "grow"];
  const features = displayItems(FEATURES, compact);
  const free = features.filter(({ item }) => item.access === "free");
  const member = features.filter(({ item }) => item.access === "member");
  if (compact) {
    return (
      <div className="kw-mk-offer">
        <div className="kw-glass kw-mk-offer__col">
          <h3>Free for every family</h3>
          <p className="kw-home-fine">No account, no card. Worth having even if you never buy.</p>
          <FeatureList items={free.slice(0, 8)} />
        </div>
        {member.length > 0 && <div className="kw-glass kw-mk-offer__col kw-mk-offer__col--member">
          <h3>One household membership adds</h3>
          <p className="kw-home-fine">For the whole household, kept current all year.</p>
          <FeatureList items={member.slice(0, 8)} />
        </div>}
      </div>
    );
  }
  const byPillar = (items: typeof features, p: Pillar) => items.filter(({ item }) => item.pillar === p)
    .sort((a, b) => Number(a.item.status === "planned") - Number(b.item.status === "planned"));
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
              <FeatureList items={byPillar(free, p)} />
            </div>
            {member.some(({ item }) => item.pillar === p) && (
              <div className="kw-glass kw-mk-offer__col kw-mk-offer__col--member">
                <h3>In the household membership</h3>
                <FeatureList items={byPillar(member, p)} />
              </div>
            )}
          </div>
        </section>
      ))}
    </div>
  );
}
