import React from "react";
import { appCardsCopy as copy, withDates } from "../../../lib/appcards/copy";
import { sourceNote, type Partition, type WatchState } from "../../../lib/appcards/trust";

/** KW-APPCARDS dark view: only the cards the trust pipeline still shows. No prices, buy links or plan language. */
export function AppCardsView({ partition, watch }: { partition: Partition; watch: WatchState }) {
  const { shown, withdrawn } = partition;
  return <div>
    <p>{copy.intro}</p>
    {withdrawn.length > 0 && <p role="status">{copy.withdrawn}</p>}
    <h2>{copy.coverage}</h2>
    <ul data-appcards-coverage="">
      {shown.map(({ card }) => <li key={card.slug}>
        <a href={`#${card.slug}`} style={{ display: "inline-flex", alignItems: "center", minHeight: 44 }}>{card.name}</a>
      </li>)}
    </ul>
    {shown.map(({ card, status }) => {
      const byId = new Map(card.sources.map((s) => [s.id, s]));
      return <section key={card.slug} id={card.slug} className="kw-glass kw-home-card" data-appcard={card.slug} style={{ marginTop: "1.5rem" }}>
        <h2>{card.name}</h2>
        <p>{card.whatItIs}</p>
        <p>{card.whoUsesIt}</p>
        <p>{withDates(copy.lastChecked, card.lastChecked, card.expiresOn)}</p>
        {status.state === "recheck-due" && <p role="status">{withDates(copy.recheckDue, status.by)}</p>}
        <h3>Settings to look at together</h3>
        <ul>
          {card.settings.map((s) => <li key={s.name} data-basis={s.basis}>
            <strong>{s.name}</strong> ({s.where}). {s.what}
            <br /><em>{copy.checkInApp}</em>
            {s.sources.map((id) => {
              const source = byId.get(id);
              if (!source) return null;
              const note = sourceNote(source, watch);
              return <span key={id}> {withDates(note.kind === "fetched" ? copy.sourceFetched : copy.sourceRead, note.date)}</span>;
            })}
          </li>)}
        </ul>
        <h3>What to ask your child</h3>
        <ul>{card.askYourChild.map((q) => <li key={q}>{q}</li>)}</ul>
        <h3>Sources</h3>
        <ul>
          {card.sources.map((s) => <li key={s.id}>
            <a href={s.url} rel="noreferrer" target="_blank">{s.title}</a>, {s.publisher}. {withDates(copy.sourceRead, s.accessed)}
          </li>)}
        </ul>
      </section>;
    })}
  </div>;
}
