import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { SiteHeader } from "../../components/SiteHeader";
import { SiteFooter } from "../../components/SiteFooter";
import { AgeFilter } from "../../components/research/AgeFilter";
import { HubBand } from "../../components/research/HubBand";
import { HubSearch, type SearchItem } from "../../components/research/HubSearch";
import { Strength } from "../../components/research/Strength";
import { checkedLabel } from "../../components/topics/PlatformEntryPage";
import { CERTAINTY, G2_CLEARED, KIND_NAMES, LEGAL_STATUS, getChanges, getLibrarySources, getSources, type Certainty, type LegalStatus, type SourceKind } from "../../lib/research/library";
import { THEMES } from "../../lib/research/topics";
import { approvedDigests } from "../../lib/research/briefs";
import { AGE_NAMES, DIGEST_TOPIC, themeName, FILTER_AGES, certaintyMix, evidenceMap, getTopic, publicTopics, studyAges, topicHasPage, topicStudies } from "../../lib/research/hub";
import { legal } from "../../lib/legal";
import trust from "../../components/trust/Trust.module.css";
import styles from "../../components/research/Hub.module.css";

const LEDE = "Screens, social media, AI, scams and the law, from the toddler years to sixteen, in plain English. Every study is summarised the same way: what was found, who it applies to and how sure anyone can be.";

export const metadata: Metadata = {
  title: "Research hub",
  description: LEDE,
};

/** Shade for a count on the evidence map, 0 (none) to 4 (most). */
function heat(n: number, max: number): number {
  if (n === 0) return 0;
  return Math.min(4, 1 + Math.floor((n / Math.max(max, 1)) * 3.999));
}

/** /research: the research hub home (docs/research/HUB.md). Data: content/research/. */
export default function ResearchLibrary() {
  const today = new Date().toISOString().slice(0, 10);
  const digests = approvedDigests();
  const library = getLibrarySources();
  const drafts = digests.filter((d) => d.approval.status !== "approved").length;
  const email = legal.supportEmail !== "to be confirmed" ? legal.supportEmail : null;
  const topics = publicTopics();
  const live = topics.filter((t) => topicHasPage(t.id, library));
  const map = evidenceMap(library);
  const max = Math.max(...map.flatMap((r) => r.counts));
  const search: SearchItem[] = [
    ...live.map((t) => ({ href: `/research/topics/${t.id}`, title: t.question, context: `Topic: ${t.name} · ${themeName(t.theme)}`, text: t.name })),
    ...live.flatMap((t) => topicStudies(t.id, library).filter((s) => s.topics?.[0] === t.id).map((s) => ({
      href: `/research/topics/${t.id}#study-${s.id}`, title: s.headline ?? s.title, context: `Study: ${s.venue ?? s.publisher}, ${s.year ?? ""} · ${t.name}`, text: s.title,
    }))),
  ];
  const quick = live.filter((t) => topicStudies(t.id, library).length > 0).slice(0, 4);
  return (
    <>
      <SiteHeader descriptor="Research" />
      <main>
        <HubBand eyebrow="Research hub" title="What the research says about children growing up online" lede={LEDE} aside={<HubSearch items={search} />}>
          {quick.length > 0 && (
            <ul className={styles.chips} aria-label="Popular topics">
              {quick.map((t) => <li key={t.id}><Link href={`/research/topics/${t.id}`}>{t.name}</Link></li>)}
            </ul>
          )}
          <dl className={styles.stats}>
            <div><dt>Studies and sources</dt><dd>{getSources().length}</dd></div>
            <div><dt>Themes</dt><dd>{THEMES.length}</dd></div>
            <div><dt>Topics with research</dt><dd>{live.length}</dd></div>
            <div><dt>Big questions answered</dt><dd>{digests.length}</dd></div>
          </dl>
        </HubBand>

        <AgeFilter scope="hub" ages={FILTER_AGES.map((a) => ({ id: a, name: AGE_NAMES[a] }))} />

        <div className={`container ${styles.body}`} id="hub">
          {drafts > 0 && (
            <p className={`kw-glass ${trust.panel} ${styles.note}`} role="note">
              Draft library. These are AI-drafted summaries that haven&rsquo;t yet been approved by a person.
            </p>
          )}

          <section className={styles.section} aria-labelledby="themes-h">
            <p className={styles.kicker}>Browse by theme</p>
            <h2 id="themes-h" className={styles.h2}>{THEMES.length} themes, one way of reading them</h2>
            <ul className={styles.grid}>
              {THEMES.map((theme) => {
                const inTheme = topics.filter((t) => t.theme === theme.id);
                const studies = library.filter((s) => (s.topics ?? []).some((id) => getTopic(id)?.theme === theme.id));
                const mix = certaintyMix(studies);
                const rated = mix.strong + mix.mixed + mix.limited;
                return (
                  <li key={theme.id} className={styles.tile}>
                    <div className={styles.tileHead}>
                      <h3 className={styles.tileTitle}>{theme.name}</h3>
                      <span className={styles.note}>{studies.length} {studies.length === 1 ? "study" : "studies"}</span>
                    </div>
                    {rated > 0 && (
                      <>
                        <span className={styles.mix} aria-hidden="true">
                          {(["strong", "mixed", "limited"] as const).map((k) => mix[k] > 0 && <span key={k} data-level={k} style={{ flex: mix[k] }} />)}
                        </span>
                        <span className={styles.note}>Main findings: {(["strong", "mixed", "limited"] as const).filter((k) => mix[k]).map((k) => `${mix[k]} ${CERTAINTY[k].name.toLowerCase()}`).join(", ")}</span>
                      </>
                    )}
                    <ul className={styles.topicList}>
                      {inTheme.map((t) => {
                        const ages = [...new Set(topicStudies(t.id, library).flatMap(studyAges))];
                        return (
                          <li key={t.id} data-ages={ages.length ? ages.join(" ") : FILTER_AGES.join(" ")}>
                            {topicHasPage(t.id, library)
                              ? <Link href={`/research/topics/${t.id}`}>{t.name}<span aria-hidden="true">→</span></Link>
                              : <span>{t.name} <em>coming soon</em></span>}
                          </li>
                        );
                      })}
                    </ul>
                    {theme.id === "safety" && (
                      <div className={styles.held}>
                        <p className={styles.kicker}>After our safeguarding review</p>
                        <p className={styles.note}>
                          Coming after our safeguarding review: research on image sharing and other serious harms. Until then our public pages cover {G2_CLEARED.join(", ").toLowerCase()} only;
                          if something has already happened, use the <Link href="/emergency">emergency signpost</Link>.
                        </p>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>

          {digests.length > 0 && (
            <section className={styles.section} aria-labelledby="big-h">
              <p className={styles.kicker}>The big questions</p>
              <h2 id="big-h" className={styles.h2}>Short answers, with how sure we can be</h2>
              <ul className={styles.grid}>
                {digests.map((d) => {
                  const first = d.answers[0];
                  const topic = getTopic(DIGEST_TOPIC[d.slug] ?? "");
                  return (
                    <li key={d.slug}>
                      <Link className={styles.question} href={`/research/${d.slug}`}>
                        {topic && <span className={styles.eyebrow}>{topic.name}</span>}
                        <h3 className={styles.questionTitle}>{d.question}</h3>
                        {first && <p>{first.text}</p>}
                        {first && <Strength certainty={first.certainty} kind={first.kind} onDark />}
                        <p>{d.approval.status === "approved" ? "Approved" : "Draft"} · Checked <time dateTime={d.checkedOn}>{checkedLabel(d.checkedOn)}</time></p>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          <section className={styles.section} aria-labelledby="map-h">
            <p className={styles.kicker}>Evidence map</p>
            <h2 id="map-h" className={styles.h2}>Where the research is deep, and where it&rsquo;s thin</h2>
            <p className={styles.prose}>Each square counts the studies we hold for a theme and an age. Pale squares are gaps: places where we hold little research yet, or where little exists.</p>
            <div className={styles.mapWrap} role="region" aria-label="Evidence map table" tabIndex={0}>
              <table className={styles.map}>
                <caption>Studies in the hub, by theme and age</caption>
                <thead><tr><th scope="col">Theme</th>{FILTER_AGES.map((a) => <th key={a} scope="col" data-col={a}>{AGE_NAMES[a]}</th>)}</tr></thead>
                <tbody>
                  {map.map((r) => (
                    <tr key={r.theme}>
                      <th scope="row">{r.name}</th>
                      {r.counts.map((n, i) => <td key={FILTER_AGES[i]} data-col={FILTER_AGES[i]} data-heat={heat(n, max)}>{n}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className={styles.section} aria-labelledby="marks-h">
            <p className={styles.kicker}>How to read our evidence</p>
            <h2 id="marks-h" className={styles.h2}>Three marks on every study</h2>
            <ul className={styles.grid}>
              <li className={styles.tile}>
                <h3 className={styles.tileTitle}>How sure we can be</h3>
                <ul className={styles.sureList}>
                  {(Object.keys(CERTAINTY) as Certainty[]).map((k) => <li key={k} className={styles.sureItem}><Strength certainty={k} /><span>{CERTAINTY[k].meaning}</span></li>)}
                </ul>
              </li>
              <li className={styles.tile}>
                <h3 className={styles.tileTitle}>How it was done</h3>
                <p className={styles.note}>A plain label, never a score: a review of many studies, a trial, a study that followed children over time, a one-off snapshot, a survey, official advice or law.</p>
              </li>
              <li className={styles.tile}>
                <h3 className={styles.tileTitle}>Who it&rsquo;s about</h3>
                <p className={styles.note}>Ages, how many people, which country and when, so you can judge whether it fits your child.</p>
              </li>
            </ul>
          </section>

          <section className={`kw-glass ${trust.panel}`} aria-labelledby="how-title">
            <h2 id="how-title" className={trust.h2}>How we choose and check</h2>
            <div className={trust.prose}>
              <p>
                We summarise selected studies, official advice, statistics and law about family life online. Each summary
                explains what the source found, who it applies to and what remains uncertain, with a link to the original.
              </p>
              <p>
                We pick sources to fit the question. For what a rule says, we go to the rule itself. For how common something
                is, we use the best survey or official figures. For whether something works, we look for trials and reviews of
                several studies. We say what kind of source each one is, and we include research that doesn&rsquo;t support our
                own advice.
              </p>
              <p>
                These are AI-drafted summaries. Under &ldquo;What the sources say&rdquo;, each registered claim has a source
                locator and a note about its recorded AI check. A second AI model can miss a mistake the first one made. Ben, KeepWise&rsquo;s
                founder, has not yet approved these drafts; a summary will say when he has.
              </p>
              <p>
                Each summary shows the date we checked it and the date its review is due: a set number of days later, or sooner
                when we know a new release, consultation deadline or legal step is coming. If the due date has passed, read the
                sources themselves before relying on the summary.
              </p>
            </div>
          </section>

          <section className={trust.section} aria-labelledby="labels-title">
            <h2 id="labels-title" className={trust.h2}>What the labels mean</h2>
            <div className={`kw-glass ${trust.panel}`}>
              <h3 className={trust.h3}>How sure we can be (research findings only)</h3>
              <dl className={trust.legend}>
                {(Object.keys(CERTAINTY) as Certainty[]).map((k) => (
                  <React.Fragment key={k}><dt className={trust.h3}>{CERTAINTY[k].name}</dt><dd>{CERTAINTY[k].meaning}</dd></React.Fragment>
                ))}
              </dl>
              <p className={trust.note}>
                A small effect can be well established, and a large one can be very uncertain. We always say why we chose a label.
              </p>
            </div>
            <div className={`kw-glass ${trust.panel}`}>
              <h3 className={trust.h3}>What kind of source it is</h3>
              <p className={trust.note}>
                Advice, statistics and law aren&rsquo;t rated for strength. We say what they are instead: {(Object.keys(KIND_NAMES) as SourceKind[]).map((k) => KIND_NAMES[k].toLowerCase()).join(", ")}.
                A survey can measure how common something is without showing what causes it.
              </p>
              <h3 className={trust.h3}>Where a rule stands</h3>
              <p className={trust.note}>{(Object.keys(LEGAL_STATUS) as LegalStatus[]).map((k) => LEGAL_STATUS[k]).join(" → ")}.</p>
            </div>
          </section>

          <section className={`kw-glass ${trust.panel}`} aria-labelledby="wrong-title">
            <h2 id="wrong-title" className={trust.h2}>Spotted a mistake?</h2>
            <div className={trust.prose}>
              <p>
                {email ? <>Email <a href={`mailto:${email}`}>{email}</a></> : <>Tell us through the contact details on our <Link href="/privacy">privacy page</Link></>}{" "}
                with the page and what you saw. Once we start checking, the summary says it&rsquo;s being rechecked. If it&rsquo;s
                wrong, we correct or withdraw it and record what changed in the <Link href="/trust/corrections">correction log</Link>.
              </p>
            </div>
          </section>

          <section className={trust.section} aria-labelledby="changes-title">
            <h2 id="changes-title" className={trust.h2}>What changed</h2>
            <ul className={trust.prose}>
              {getChanges().map((c) => <li key={c.date + c.text}><time dateTime={c.date}>{checkedLabel(c.date)}</time>: {c.text}</li>)}
            </ul>
            <p className={trust.note}>{getSources().length} sources in the library. Worked out on <time dateTime={today}>{checkedLabel(today)}</time>.</p>
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
