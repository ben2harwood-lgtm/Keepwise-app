import React from "react";
import fs from "node:fs";
import path from "node:path";
import Image from "next/image";
import Link from "next/link";
import profiles from "../../content/trust/people.json";
import block from "../../content/trust/about-block.json";
import { availability, type Availability } from "../marketing/product";
import { trustClaim } from "../../lib/trust/claims";
import { TrustShell } from "./TrustShell";
import { Research } from "./Research";
import { Testimonials } from "./Testimonials";
import styles from "./Trust.module.css";

const courseIsOpen = () => (availability.course as Availability).status !== "planned";

type Person = typeof profiles[number];
const headline = "Built by an educator and a father, for families facing the AI age.";
const storyTitle = "Why we started";
export const lede = "The people responsible for KeepWise, and the AI tools that do much of the work.";

// The portrait is one fixed local file, so no data-driven image address is ever built.
function Portrait({ person }: { person: Person }) {
  const { photo, alt, photoConsent } = person;
  if (photoConsent !== true || !alt.trim() || photo !== "/people/ben.jpg" ||
      !fs.existsSync(path.join(process.cwd(), "public", photo))) return null;
  return <Image src="/people/ben.jpg" alt={alt} width={128} height={128} unoptimized />;
}

export function People({ people, showHeadline = true, afterHeadline = null }: { people: Person[]; showHeadline?: boolean; afterHeadline?: React.ReactNode }) {
  const confirmed = people.filter(p => p.confirmed === true && p.name.trim() && p.role.trim());
  const taught = confirmed.some(p => p.hasTaught === true);
  const visible = confirmed.filter(p => taught || !/\bteachers\b/i.test([p.name, p.role, p.alt, ...p.credentials].join(" ")));
  if (!visible.length) return null;
  const ben = visible.find(p => p.id === "ben");
  const story = ben?.story.trim();
  return (
    <>
      {showHeadline && ben && <p className={styles.lede}>{headline}</p>}
      {visible.length > 0 && afterHeadline}
      {visible.map(person => (
        <section key={person.id} className={`kw-glass ${styles.panel}`}>
          <Portrait person={person} />
          <h2 className={styles.h2}>{person.name}, {person.role}</h2>
          {person.credentials.length > 0 && <ul>
            {person.credentials.map(c => <li key={c}>{c}</li>)}
          </ul>}
        </section>
      ))}
      {story && (taught || !/\bteachers\b/i.test(story)) && (
        <section className={styles.section}>
          <h2 className={styles.h2}>{storyTitle}</h2>
          <blockquote>{story}</blockquote>
        </section>
      )}
    </>
  );
}

export function PeopleContent({ current }: { current: "/about" | "/trust/people" }) {
  const confirmed = (copy: string) => trustClaim(copy, current);
  // Ben, founder
  const people = profiles.filter(p => p.confirmed && confirmed(`${p.name}, ${p.role}`)).map(p => ({
    ...p,
    credentials: p.credentials
      .map(c => (c === "Master’s degree" && p.degree?.trim() ? `Master’s degree in ${p.degree.trim()}` : c))
      .filter(confirmed),
    story: confirmed(storyTitle) && confirmed(p.story) ? p.story : "",
  }));
  // The course line waits until the course opens (outside check B48, J01-1).
  const youGet = block.youGet.filter(line => (line !== block.courseLine || courseIsOpen()) && confirmed(line));
  const showBlock = current === "/about" && confirmed(block.heading);
  const blockEl = showBlock ? (

        <section className={`kw-glass ${styles.panel}`} aria-labelledby="what-it-is">
          <h2 id="what-it-is" className={styles.h2}>{block.heading}</h2>
          <div className={styles.prose}>
            {confirmed(block.what) && <p>{block.what}</p>}
            {youGet.length > 0 && <ul>{youGet.map(line => <li key={line}>{line}</li>)}</ul>}
            {confirmed(block.isnt) && <p>{block.isnt}</p>}
            {confirmed(block.button) && <p><Link href={block.href}>{block.button}</Link></p>}
          </div>
        </section>
  ) : null;
  return (
    <TrustShell current={current} title="Who is behind KeepWise" lede={lede}>
      <People people={people} showHeadline={confirmed(headline)} afterHeadline={blockEl} />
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
      {current === "/about" && <>
        <Research surface={current} />
        <Testimonials />
      </>}
    </TrustShell>
  );
}
