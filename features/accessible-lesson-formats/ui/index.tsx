import React from "react";
import { unstable_noStore as noStore } from "next/cache";
import { openCatalogue } from "../../../content/_schema/read-catalogue";
import { requireLibraryAccess } from "../../../lib/guard";
import { lessonFormats } from "../formats";

export default async function AccessibleLessonFormats() {
  noStore();
  await requireLibraryAccess();
  const catalogue = await openCatalogue();
  const day = new Date().toISOString().slice(0, 10);
  const context = { locale: "en-GB", variant: "adult", platform: "web", region: "GB" } as const;
  const candidates = catalogue.academy.filter(({ content }) => content.variant === context.variant &&
    content.locale.toLowerCase() === context.locale.toLowerCase() && content.id.startsWith("CUR-"));
  const seen = new Set<string>();
  const latest = [...candidates].sort((a, b) => b.content.version - a.content.version).filter(({ content }) => {
    if (seen.has(content.id)) return false;
    seen.add(content.id);
    return true;
  });
  const lessons = latest.flatMap(({ content }) => {
    const formats = lessonFormats(catalogue, { id: content.id, version: content.version }, context, day);
    return formats ? [formats] : [];
  });
  return <section aria-labelledby="lesson-formats">
    <h2 id="lesson-formats">Read a lesson your way</h2>
    {!lessons.length && <p>No current lesson versions are available for this view.</p>}
    <p>Audio and captions need an available recording for the same lesson version. This view offers text.</p>
    {lessons.map(({ standard, easyRead, sources }) => <article key={standard.content.id}>
      <h3>{standard.content.title}</h3>
      <p>Version {standard.content.version}. Effective {standard.content.effectiveDate}. Review due {standard.content.reviewBy}.</p>
      <ul>{sources.map((source) => <li key={`${source.id}@${source.version}`}>
        <a href={source.url} rel="noreferrer">Source for {source.supportingSection}</a> · consulted {source.consulted}
      </li>)}</ul>
      <details><summary>Read the transcript</summary><p className="whitespace-pre-wrap">{standard.transcript}</p></details>
      <details><summary>Read the print activity</summary><p className="whitespace-pre-wrap">{standard.print}</p></details>
      {easyRead ? <details>
        <summary>Read the easy-reading lesson</summary>
        <ul>{easyRead.understand.map((item, i) => <li key={i}>{item}</li>)}</ul>
        <ol>{easyRead.do.map((item, i) => <li key={i}>{item}</li>)}</ol>
        <p>{easyRead.output}</p>
        <p>{easyRead.activity}</p>
        <p>{easyRead.feedback}</p>
      </details> : <p>An easy-reading version for this lesson is unavailable.</p>}
    </article>)}
    <p><a href="/library/x/my-way">Try the first-phone task with simple controls</a></p>
  </section>;
}
