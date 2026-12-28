import { numbersAsWords } from "../helpers/phone-numbers";
import React from "react";
import { NextRequest } from "next/server";
import { serve as middleware } from "../../middleware";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import SessionPage from "../../app/course/[session]/draft";
import PaperPage from "../../app/course/[session]/paper/draft";
import { returnCardsFor } from "../../components/course/return-cards";
import { PRACTICE } from "../../components/course/sample";
import { SessionPlayer, stepSpeech } from "../../components/course/SessionPlayer";
import { COURSE_SESSIONS } from "../../lib/course/sessions";
import { checkRenderedClaims } from "../../scripts/gate/rendered-claims.mjs";
import { COURSE_OPEN } from "../helpers/switch-state";
import { claims } from "../../content/claims/register.json";

afterEach(() => vi.unstubAllEnvs());

function playerIn(node: React.ReactNode): React.ReactElement | undefined {
  for (const child of React.Children.toArray(node)) {
    if (!React.isValidElement<{ children?: React.ReactNode }>(child)) continue;
    if (child.type === SessionPlayer) return child;
    const match = playerIn(child.props.children);
    if (match) return match;
  }
}

it("ships no return messages or paper extras by default", async () => {
  vi.stubEnv("KEEPWISE_COURSE_TRY_ANOTHER", undefined);
  for (const { id } of COURSE_SESSIONS.slice(1)) {
    const params = Promise.resolve({ session: id });
    expect(returnCardsFor(id)).toBeUndefined();
    const page = await SessionPage({ params });
    expect(playerIn(page)?.props.returnCards).toBeUndefined();
    for (const [path, html] of [
      ["/course/" + id, renderToStaticMarkup(page)],
      ["/course/" + id + "/paper", renderToStaticMarkup(await PaperPage({ params }))],
    ]) {
      expect(html).not.toMatch(/Try another message|return-cards/);
      // Direct component rendering bypasses middleware and includes the held practice disclosure.
      const held = numbersAsWords(html).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "").replace(/<[^>]*>/g, " ");
      if (!COURSE_OPEN) expect(checkRenderedClaims(path, held, claims)).toContainEqual(expect.stringContaining("CLM-171 is pending-ben"));
      // Sessions 5, 8 and 9 carry their own pending claims (CLM-2700 to 2702, CLM-8417, CLM-2750, and the 20 Dec audit and Astra review lines CLM-2933 to 3003), and education-rigour wording (owners KW-EDU-*) is registered pending-ben; both stay held by the same middleware. CLM-232 (the full course copy) and CLM-2628 show up because the check also reads each claim's scenes. CLM-2014 is the scam checker's pending heading "Do this now" (PR 312), inside the course's "Already happened? Do this now." CLM-3484 "Requested" and CLM-6439 "Pretend only." are member tools' own pending labels (PR 384) that the course text also contains. Remove each from this list once it is approved.
      const pendingEdu = (problem: string) => claims.some((c) => (/^KW-EDU/.test(c.owner) || c.sources.includes("components/course/two-part.ts") || /^CLM-(232|2628|270[0-2]|2750|2627|293[3-9]|294[0-9]|296[1-9]|29[7-9][0-9]|30[0-4][0-9]|3050|3059|30[6-9][0-9]|312[1-9]|31[3-4][0-9]|6[0-3][0-9][0-9]|84[0-8][0-9]|349-[0-9]{3}|2014|3484|6439)$/.test(c.id)) && problem.includes(`${c.id} is pending-ben`));
      expect(checkRenderedClaims(path, held, claims).filter((p) => !pendingEdu(p))).toEqual(checkRenderedClaims(path, PRACTICE, claims));
      const response = middleware(new NextRequest("https://example.test" + path));
      if (COURSE_OPEN) {
        // Open: served, and nothing on the page is unregistered or still waiting.
        expect(response.status).toBe(200);
        expect(checkRenderedClaims(path, held, claims)).toEqual([]);
        continue;
      }
      expect(response.status).toBe(404);
      const visible = await response.text();
      expect(checkRenderedClaims(path, visible, claims)).toEqual([]);
    }
  }
});

it("serves three distinct choices per habit, with the same cards and separate feedback on paper and aloud", async () => {
  vi.stubEnv("KEEPWISE_COURSE_TRY_ANOTHER", "1");
  const senders = new Set<string>();
  const requests = new Set<string>();
  for (const { id, number } of COURSE_SESSIONS) {
    const cards = returnCardsFor(id);
    if (number === 1 || number === 10) {
      expect(cards).toBeUndefined();
      continue;
    }
    const params = Promise.resolve({ session: id });
    expect(cards).toHaveLength(3);
    expect(playerIn(await SessionPage({ params }))?.props.returnCards).toEqual(cards);
    const paper = renderToStaticMarkup(await PaperPage({ params })).split('id="return-cards"')[1];
    // Each card's own wording is registered pending-ben (Astra round 2, item 22) and stays held with the switch.
    // CLM-6439 "Pretend only." is a member tool's pending label (PR 384) that the course's own TOOL_CHECK line contains. Remove it once approved.
    const ownCard = (problem: string) => claims.some(c => (c.id === "CLM-6439" || c.sources.includes("components/course/return-cards.ts") || (c.id !== "CLM-175" && (c.sources.includes("app/course/[session]/paper/draft.tsx") || c.sources.includes("components/course/recovery.ts")))) && problem.includes(`${c.id} is pending-ben`));
    expect(checkRenderedClaims("/course/" + id + "/paper", numbersAsWords(paper).replace(/<[^>]*>/g, " "), claims).filter(p => !ownCard(p)))
      .toEqual(COURSE_OPEN ? [] : [expect.stringContaining("CLM-175 is pending-ben")]);
    const [questions, answers] = paper.split("Answers for the adult · Another message");
    expect(questions).toMatch(/<details[^>]*><summary/);
    for (const card of cards!) {
      senders.add(card.message.from);
      requests.add(card.message.text);
      const spoken = stepSpeech(card, false);
      expect(card.options.filter(o => o.outcome === "next")).toHaveLength(1);
      expect(card.options.some(o => o.outcome === "retry")).toBe(true);
      for (const line of [card.message.from, card.message.text, ...card.options.map(o => o.label)]) {
        expect(questions).toContain(line);
        expect(spoken).toContain(line);
      }
      for (const { feedback } of card.options) {
        expect(questions).not.toContain(feedback);
        expect(spoken).not.toContain(feedback);
        expect(answers).toContain(feedback);
        expect(stepSpeech(card, false, feedback)).toContain(feedback);
      }
    }
  }
  expect(senders.size).toBe(24);
  expect(requests.size).toBe(24);
});
