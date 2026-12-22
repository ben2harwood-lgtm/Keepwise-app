import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import PracticePage, { metadata } from "../../app/practice/page";
import { rounds } from "../../app/practice/rounds";
import { playTurn, type Turn } from "../../app/practice/SpotIt";
import robots from "../../app/robots";
import { sitemapPaths } from "../../app/sitemap";
import { claims } from "../../content/claims/register.json";
import * as release from "../../lib/release";
import { serve as middleware } from "../../middleware";

beforeEach(() => {
  for (const key of ["KEEPWISE_RELEASE", "KEEPWISE_PREVIEW", "KEEPWISE_STUDY", "LAUNCH_ALL"]) vi.stubEnv(key, "");
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

it.each(["", "r0", "r1", "study"])("holds /practice off the release and search lists (%s)", build => {
  if (build === "study") vi.stubEnv("KEEPWISE_STUDY", "1");
  else vi.stubEnv("KEEPWISE_RELEASE", build);
  expect(middleware(new NextRequest("https://example.invalid/practice/")).status).toBe(404);
  expect(release.servedPath("/practice#paper")).toBeUndefined();
  expect(() => PracticePage()).toThrow(/404/);
  expect(sitemapPaths()).not.toContain("/practice");
  expect(robots().rules).toEqual({ userAgent: "*", disallow: "/" });
  expect(metadata.robots).toEqual({ index: false, follow: false });
});

it("offers five distinct messages, each with a pressure phrase and a choice to discuss", () => {
  expect(rounds).toHaveLength(5);
  expect(new Set(rounds.map(({ mark }) => mark.phrases.join(" "))).size).toBe(5);
  for (const { mark, choice } of rounds) {
    expect(mark.kind).toBe("mark");
    expect(mark.phrases).toHaveLength(3);
    expect(mark.phrases[mark.clue]).toBeTruthy();
    expect(choice.kind).toBe("choice");
    expect(choice.options.length).toBeGreaterThanOrEqual(2);
    expect(choice.options.filter(o => o.outcome === "next")).toHaveLength(1);
    for (const option of choice.options) expect(option.feedback.trim()).toBeTruthy();
  }
});

it("waits for both choices, explains every pairing and clears the turn before moving on", () => {
  let turn: Turn = { index: 0 };
  for (const [index, { mark, choice }] of rounds.entries()) {
    const step = playTurn(turn);
    expect(step.buttons.map(b => b.label)).toEqual(mark.phrases);
    for (const phrase of step.buttons) {
      const decision = playTurn(phrase.next);
      const message = renderToStaticMarkup(decision.body);
      expect(message).toContain(`<strong>${phrase.label}</strong>`);
      expect(message).not.toContain(mark.why);
      expect(decision.buttons.map(b => b.label)).toEqual(choice.options.map(o => o.label));
      for (const [i, action] of decision.buttons.entries()) {
        const reveal = playTurn(action.next);
        const html = renderToStaticMarkup(reveal.body);
        expect(html).toContain(phrase.label);
        expect(html).toContain(mark.phrases[mark.clue]);
        expect(html).toContain(mark.why);
        expect(html).toContain(action.label);
        expect(html).toContain(choice.options[i].feedback);
        expect(html).toContain(choice.options.find(o => o.outcome === "next")!.feedback);
        expect(html).not.toMatch(/score|points|streak|countdown/i);
        expect(reveal.buttons).toHaveLength(1);
        turn = reveal.buttons[0].next;
        expect(turn).toEqual({ index: index + 1 });
      }
    }
  }
  const end = playTurn(turn);
  expect(end.title).toBe("What next?");
  expect(renderToStaticMarkup(end.body)).toContain("Take turns");
  expect(end.buttons).toEqual([{ label: "Play again", next: { index: 0 } }]);
});

it("renders the first mark alone and keeps every paper question ahead of the reveals without JS", () => {
  vi.spyOn(release, "servedPath").mockReturnValue("/practice");
  const html = renderToStaticMarkup(PracticePage()).split("<main")[1].split("</main>")[0];
  const [play, paper] = html.split('id="paper"');
  expect(play).toContain('href="#paper"');
  expect(play).toMatch(/<h2[^>]*tabindex="-1"[^>]*aria-describedby="turn-details"/i);
  expect(play).toContain('id="turn-details"');
  expect(play).toMatch(/Tab.*Enter/);
  expect(play.match(/<button/g)).toHaveLength(3);
  for (const phrase of rounds[0].mark.phrases) expect(play).toContain(phrase);
  for (const option of rounds[0].choice.options) expect(play).not.toContain(option.label);
  const [questions, reveals] = paper.split("Reveals for the adult");
  for (const { mark, choice } of rounds) {
    expect(questions).toContain(mark.phrases.join(" "));
    for (const option of choice.options) {
      expect(questions).toContain(option.label);
      expect(questions).not.toContain(option.feedback);
    }
    expect(reveals).toContain(mark.phrases[mark.clue]);
    expect(reveals).toContain(choice.options.find(o => o.outcome === "next")!.feedback);
  }
  expect(reveals).toContain("What next?");
  expect(html).not.toMatch(/<input|<textarea|<form|score|points|streak|countdown/i);
  const pending = claims.filter(c => c.surfaces.includes("/practice"));
  expect(pending.map(c => c.kind)).toEqual(expect.arrayContaining(["access", "privacy"]));
  for (const claim of pending) expect(claim.status).toBe("approved");
  for (const { mark, choice } of rounds) {
    const claim = pending.find(c => c.scope.includes(mark.phrases.join(" ")));
    expect(claim?.scope).toContain(mark.why);
    for (const option of choice.options) {
      expect(claim?.scope).toContain(option.label);
      expect([claim?.wording, claim?.scope].join(" ")).toContain(option.feedback);
    }
  }
});

it.each(["page.tsx", "SpotIt.tsx", "rounds.ts"])("keeps %s free of persistence and sending", file => {
  const source = readFileSync("app/practice/" + file, "utf8");
  expect(source).not.toMatch(/localStorage|sessionStorage|indexedDB|document\.cookie|fetch\(|sendBeacon|XMLHttpRequest|track\(|Analytics|useMember/);
});
