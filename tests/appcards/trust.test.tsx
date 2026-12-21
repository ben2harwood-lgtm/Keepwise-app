// KW-APPCARDS frozen tests: expiry and withdrawal, source-change flagging, and the smaller coverage list.
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AppCardsView } from "../../app/library/app-cards/AppCardsView";
import { appCards } from "../../lib/appcards/cards";
import { appCardsCopy } from "../../lib/appcards/copy";
import { cardStatus, partitionCards, sourceNote, type WatchState } from "../../lib/appcards/trust";

const card = appCards[0];
const url = card.sources[0].url;
const quiet: WatchState = { sources: {} };
const changed: WatchState = { sources: { [url]: { baseline: "a", current: "b", fetchedOn: "2026-12-20" } } };
const confirmed: WatchState = { sources: { [url]: { baseline: "b", current: "b", fetchedOn: "2026-12-20", confirmedOn: "2026-12-21" } } };

describe("app cards: trust pipeline", () => {
  it("shows a card inside its dates with unchanged sources", () => {
    expect(cardStatus(card, quiet, card.lastChecked)).toEqual({ state: "live" });
  });

  it("flags a card as due for recheck in the last three weeks", () => {
    const day = new Date(Date.parse(`${card.expiresOn}T00:00:00Z`) - 10 * 86_400_000).toISOString().slice(0, 10);
    expect(cardStatus(card, quiet, day)).toEqual({ state: "recheck-due", by: card.expiresOn });
  });

  it("withdraws a card the day after it expires, automatically", () => {
    const day = new Date(Date.parse(`${card.expiresOn}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
    expect(cardStatus(card, quiet, card.expiresOn).state).not.toBe("withdrawn");
    expect(cardStatus(card, quiet, day)).toEqual({ state: "withdrawn", reasons: ["expired"] });
  });

  it("withdraws a card whose source changed and was not re-confirmed", () => {
    expect(cardStatus(card, changed, card.lastChecked)).toEqual({ state: "withdrawn", reasons: ["source-changed"] });
    expect(cardStatus(card, confirmed, card.lastChecked)).toEqual({ state: "live" });
  });

  it("withdraws an invalid card", () => {
    const broken = { ...card, sources: [] };
    expect(cardStatus(broken, quiet, card.lastChecked)).toMatchObject({ state: "withdrawn", reasons: expect.arrayContaining(["invalid"]) });
  });

  it("says a source was fetched only when the watcher fetched it unchanged, never that a setting was checked", () => {
    expect(sourceNote(card.sources[0], quiet)).toEqual({ kind: "read", date: card.sources[0].accessed });
    expect(sourceNote(card.sources[0], changed)).toEqual({ kind: "read", date: card.sources[0].accessed });
    expect(sourceNote(card.sources[0], confirmed)).toEqual({ kind: "fetched", date: "2026-12-20" });
  });
});

describe("app cards: the page shows a smaller coverage list instead", () => {
  it("lists every live card when nothing is withdrawn", () => {
    const html = renderToStaticMarkup(<AppCardsView partition={partitionCards(appCards, quiet, card.lastChecked)} watch={quiet} />);
    for (const c of appCards) expect(html).toContain(`data-appcard="${c.slug}"`);
    expect(html).not.toContain(appCardsCopy.withdrawn);
  });

  it("hides a withdrawn card from the cards and the coverage list and says some are hidden", () => {
    const html = renderToStaticMarkup(<AppCardsView partition={partitionCards(appCards, changed, card.lastChecked)} watch={changed} />);
    expect(html).not.toContain(`data-appcard="${card.slug}"`);
    expect(html).not.toContain(`href="#${card.slug}"`);
    expect(html).not.toContain(`>${card.name}<`);
    expect(html).toContain(appCardsCopy.withdrawn);
    expect(html).toContain(`data-appcard="${appCards[1].slug}"`);
  });

  it("hides every card once all have expired", () => {
    const html = renderToStaticMarkup(<AppCardsView partition={partitionCards(appCards, quiet, "2099-01-01")} watch={quiet} />);
    expect(html).not.toContain("data-appcard=");
    expect(html).toContain(appCardsCopy.withdrawn);
  });

  it("marks every setting check-in-the-app and has no buy, price or checkout markup", () => {
    const html = renderToStaticMarkup(<AppCardsView partition={partitionCards(appCards, quiet, card.lastChecked)} watch={quiet} />);
    const settings = appCards.reduce((n, c) => n + c.settings.length, 0);
    expect(html.split(appCardsCopy.checkInApp.replace("'", "&#x27;")).length - 1).toBe(settings);
    expect(html).not.toMatch(/data-kw-buy|\/checkout|\/pricing|£|\bbuy\b/i);
  });
});

describe("app cards: browser walk (18 Dec)", () => {
  it("gives every coverage link a tap target at least 44px tall", () => {
    const html = renderToStaticMarkup(<AppCardsView partition={partitionCards(appCards, quiet, card.lastChecked)} watch={quiet} />);
    const links = html.match(/<a href="#[^"]+"[^>]*>/g) ?? [];
    expect(links).toHaveLength(appCards.length);
    for (const a of links) expect(a).toMatch(/min-height:44px/);
  });
});
