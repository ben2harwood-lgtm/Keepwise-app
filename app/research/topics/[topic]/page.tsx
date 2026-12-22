import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { SiteHeader } from "../../../../components/SiteHeader";
import { SiteFooter } from "../../../../components/SiteFooter";
import { AgeFilter } from "../../../../components/research/AgeFilter";
import { EvidenceChart } from "../../../../components/research/EvidenceChart";
import { HubBand } from "../../../../components/research/HubBand";
import { StudyCard } from "../../../../components/research/StudyCard";
import { Strength } from "../../../../components/research/Strength";
import {
  AGE_NAMES, FILTER_AGES, LANES, figureLabel, getTopic, mainClaim, publicTopics, studyAges, themeName, topicDigest, topicHasPage, topicStudies,
} from "../../../../lib/research/hub";
import { approvedBrief } from "../../../../lib/research/briefs";
import styles from "../../../../components/research/Hub.module.css";

/** /research/topics/[topic]: one topic brief in the hub's fixed format (docs/research/HUB.md). */
export const dynamicParams = false;

export function generateStaticParams() {
  // Keep existing topic URLs usable even when there are no approved studies to list.
  return publicTopics().map((t) => ({ topic: t.id }));
}

type Props = { params: Promise<{ topic: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = getTopic((await params).topic);
  return t ? { title: t.question, description: `What the research says: ${t.name.toLowerCase()}, in plain English.` } : {};
}

export default async function TopicRoute({ params }: Props) {
  const topic = getTopic((await params).topic);
  if (!topic || ("held" in topic && topic.held)) notFound();
  const studies = topicStudies(topic.id);
  const digest = topicDigest(topic.id);
  // A written brief shows only once Ben has approved every line of it (lib/research/briefs.ts).
  const brief = digest ? undefined : approvedBrief(topic.id);
  const summary = digest ?? brief;
  const differ = digest?.differ?.text ?? brief?.differ?.text;
  const empty = !summary && !studies.length;
  const figures = studies.flatMap((s) => s.claims.filter((c) => c.figure && c.id === s.keyClaim).map((c) => ({ c, s }))).slice(0, 4);
  const ages = FILTER_AGES.filter((a) => studies.some((s) => studyAges(s).includes(a)));
  const scope = "topic-studies";
  const sections = [
    ["short", "The short answer"],
    ...(figures.length ? [["numbers", "In numbers"]] : []),
    ...(studies.length > 1 ? [["glance", "The evidence at a glance"]] : []),
    ...(differ ? [["differ", "Where findings differ"]] : []),
    ...(summary ? [["for-you", "What it means for you"]] : []),
    ...(studies.length ? [["studies", "The studies"]] : []),
  ];
  const related = publicTopics().filter((t) => t.theme === topic.theme && t.id !== topic.id && topicHasPage(t.id));
  const lead = studies.filter((s) => mainClaim(s)?.certainty).slice(0, 3);
  return (
    <>
      <SiteHeader descriptor="Research" />
      <main>
        <HubBand
          eyebrow={<><Link href="/research">Research</Link><span aria-hidden="true"> / </span>{themeName(topic.theme)}</>}
          title={topic.question}
          lede={empty ? topic.name : `${topic.name}: what the research found, who it applies to and how sure anyone can be.${studies.length ? ` ${studies.length} ${studies.length === 1 ? "study" : "studies"} in the library.` : ""}`}
        />
        {ages.length > 1 && <AgeFilter scope={scope} ages={ages.map((a) => ({ id: a, name: AGE_NAMES[a] }))} countLabel="study" />}
        <div className={`container ${styles.body}`}>
          <div className={styles.layout}>
            <nav className={styles.toc} aria-label="On this page">
              <p className={styles.kicker}>On this page</p>
              {sections.map(([id, name]) => <a key={id} href={`#${id}`}>{name}</a>)}
            </nav>
            <div className={styles.main} id={scope}>
              <section id="short" className={styles.short} aria-labelledby="short-h">
                <h2 id="short-h" className={styles.h2}>The short answer</h2>
                {summary ? summary.answers.map((a) => (
                  <div key={a.heading} className={styles.answer}>
                    <div><h3>{a.heading}</h3><p className={styles.prose}>{a.text}</p></div>
                    <div className={styles.why}><Strength certainty={a.certainty} kind={a.kind} /><span>{a.why}</span></div>
                  </div>
                )) : lead.map((s) => (
                  <div key={s.id} className={styles.answer}>
                    <div><h3>{s.headline}</h3><p className={styles.note}>{s.venue ?? s.publisher}, {s.year}</p></div>
                    <div className={styles.why}><Strength certainty={mainClaim(s)!.certainty} /><span>{mainClaim(s)!.certaintyWhy}</span></div>
                  </div>
                ))}
                {empty && <p className={styles.note}>No approved studies to show yet.</p>}
                {!summary && !empty && <p className={styles.note}>A summary across these studies is being written. Until then, these are the main findings of the strongest studies we hold.</p>}
                {summary && <p className={styles.note}>Applies to: {summary.appliesTo}</p>}
              </section>

              {figures.length > 0 && (
                <section id="numbers" className={styles.section} aria-labelledby="numbers-h">
                  <h2 id="numbers-h" className={styles.h2}>In numbers</h2>
                  <div className={styles.grid}>
                    {figures.map(({ c, s }) => (
                      <div key={c.id} className={`${styles.keyNumber} ${styles.numberTile}`}>
                        <p className={styles.keyValue}>{figureLabel(c.figure!)}</p>
                        <div className={styles.keyText}><p>{c.statement}</p><p><a href={`#study-${s.id}`} className={styles.eyebrow}>{s.venue ?? s.publisher}, {s.year}</a></p></div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {studies.length > 1 && (
                <section id="glance" className={styles.section} aria-labelledby="glance-h">
                  <h2 id="glance-h" className={styles.h2}>The evidence at a glance</h2>
                  <EvidenceChart studies={studies} />
                </section>
              )}

              {differ && (
                <section id="differ" className={styles.section} aria-labelledby="differ-h">
                  <h2 id="differ-h" className={styles.h2}>Where findings differ</h2>
                  <p className={styles.prose}>{differ}</p>
                </section>
              )}

              {digest && (
                <section id="for-you" className={styles.forYou} aria-labelledby="for-you-h">
                  <p className={styles.kicker}>What it means for your family</p>
                  <h2 id="for-you-h" className={styles.h2}>{digest.implication}</h2>
                  <Link className={styles.cta} href={`/research/${digest.slug}`}>Read the full summary and every source</Link>
                </section>
              )}

              {brief && (
                <section id="for-you" className={styles.forYou} aria-labelledby="for-you-h">
                  <p className={styles.kicker}>What it means for your family</p>
                  <h2 id="for-you-h" className={styles.h2}>{brief.forYou.text}</h2>
                  <p className={styles.prose}>{brief.forYou.why}</p>
                  <h3>What nobody can say yet</h3>
                  <p className={styles.prose}>{brief.uncertainty}</p>
                  <h3>What would change this summary</h3>
                  <p className={styles.prose}>{brief.changeMind}</p>
                </section>
              )}

              {studies.length > 0 && (
                <section id="studies" className={styles.section} aria-labelledby="studies-h">
                  <h2 id="studies-h" className={styles.h2}>The studies</h2>
                  <p className={styles.note}>Grouped by how each study was done, strongest kinds first, then newest.</p>
                  {studies.length <= 8
                    ? <div className={styles.cards}>{studies.map((s) => <StudyCard key={s.id} source={s} />)}</div>
                    : LANES.map((l) => ({ ...l, list: studies.filter((s) => s.design && l.designs.includes(s.design)) })).filter((l) => l.list.length).map((l, i) => (
                      <details key={l.id} className={styles.lanePanel} open={i === 0}>
                        <summary><span className={styles.laneName}>{l.name}</span><span className={styles.note}>{l.list.length} {l.list.length === 1 ? "study" : "studies"}</span></summary>
                        <div className={styles.cards}>{l.list.map((s) => <StudyCard key={s.id} source={s} />)}</div>
                      </details>
                    ))}
                </section>
              )}
              {related.length > 0 && (
                <section className={styles.section} aria-labelledby="related-h">
                  <h2 id="related-h" className={styles.h2}>More on {themeName(topic.theme).toLowerCase()}</h2>
                  <ul className={`${styles.grid} ${styles.related}`}>
                    {related.map((t) => (
                      <li key={t.id}>
                        <Link href={`/research/topics/${t.id}`}>
                          <span className={styles.kicker}>{t.name}</span>
                          <span className={styles.tileTitle}>{t.question}</span>
                          <span className={styles.note}>{topicStudies(t.id).length} {topicStudies(t.id).length === 1 ? "study" : "studies"}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
