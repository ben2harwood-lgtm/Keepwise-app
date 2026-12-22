import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MessageResult, SextortionRoutes } from "../../components/check-anything/CheckAnything";
import { checkText } from "../../features/check-anything/logic/check";
import { checkMode, checkRelease } from "../../features/check-anything/release";

const words = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;|&apos;|&#39;/g, "'").replace(/&amp;/g, "&")
  .replace(/\s+/g, " ").replace(/\s+([.,;:!?])/g, "$1").trim();
const routes = renderToStaticMarkup(<SextortionRoutes />);

function result(text: string) {
  const outcome = checkText(text, checkRelease, { today: "2026-12-08", mode: checkMode });
  return { outcome, html: renderToStaticMarkup(<MessageResult outcome={outcome} text={text} headingRef={null} />) };
}

// The final blackmail block (v3), section 1, word for word, as Ben signed it off on 22 Dec 2026, matching the joined help pages (CLM-324-001).
const BLOCK = [
  "Sextortion or blackmail in progress",
  "Someone threatening to share a nude or intimate image or video unless you pay or do what they want.",
  "If anyone is in immediate danger, call 999 now. If someone is threatening violence, call 999 now.",
  "If anyone has harmed themselves or might, call 999 now. If you or your child are struggling to cope, call Samaritans free, any time, on 116 123. It is not your fault, or your child's.",
  "Stop replying. Don't pay, and don't send any more images or videos. Paying tends to invite more demands.",
  "Before you block them, write down their usernames, what they said and any payment details, because blocking can hide the chat. Don't delete the chat, and never screenshot a nude or sexual image or video. Then block them.",
  "If there is no immediate danger, report the blackmail to police on 101 now. You can report the threat even if you have never seen the image or video. If you've already blocked them or deleted the chat, still report it.",
  "If you're under 18, or anyone pictured was under 18 when it was taken",
  "Do not save, screenshot, copy, download, forward, or ask a child to resend a nude or sexual image or video of an under-18. If you already have it, in a message or on your device, ask the police straight away what to do with it, and don't keep it longer than they tell you to.",
  "If you're under 18, tell a trusted adult. Childline (under-19s): 0800 1111.",
  "For suspected online child sexual abuse or grooming, you can also report to CEOP.",
  "Report Remove (Childline + Internet Watch Foundation) can help under-18s remove a sexual image or video of themselves that is online. Take It Down can help the person pictured stop a sexual image or video spreading on platforms that take part, if they were under 18 when it was taken. That includes one they're worried will be shared.",
  "If you're 18 or over, and everyone pictured was 18 or over when it was taken",
  "The Revenge Porn Helpline supports adults anywhere in the UK: 0345 6000 459, 10am to 4pm, Monday to Friday. It closes on bank holidays and for longer at Christmas, so check its website for holiday hours. Don't wait for it to open before you call the police.",
  "StopNCII can help stop an intimate image or video of you being shared on platforms that take part, even if it is only a threat so far. You need to already have a copy (don't ask the blackmailer for one), and to have been 18 or over when it was taken. If you were under 18 when it was taken, use Take It Down instead.",
];
// Every heading, paragraph and list item, in the order shown.
const blocks = [...routes.matchAll(/<(h3|h4|p|li)\b[^>]*>([\s\S]*?)<\/\1>/g)].map((m) => words(m[2]));

describe("a message that threatens to share someone's pictures", () => {
  it("shows the final blackmail block, word for word and in order", () => {
    expect(blocks).toEqual(BLOCK);
    expect(words(routes)).toBe(BLOCK.join(" "));
  });

  it("keeps the links and bolds only the 999 and stop-replying lines", () => {
    for (const href of ["tel:999", "tel:101", "https://www.ceop.police.uk/ceop-reporting/", "https://takeitdown.ncmec.org/",
      "https://www.childline.org.uk/info-advice/bullying-abuse-safety/online-mobile-safety/report-remove/"]) {
      expect(routes).toContain(`href="${href}"`);
    }
    expect([...routes.matchAll(/<strong>([\s\S]*?)<\/strong>/g)].map((m) => words(m[1]))).toEqual([
      "If anyone is in immediate danger, call 999 now. If someone is threatening violence, call 999 now.",
      "Stop replying. Don't pay, and don't send any more images or videos.",
    ]);
  });

  it("shows only approved checker claims, every line covered", async () => {
    const { claims } = (await import("../../content/claims/register.json")).default as
      { claims: { id: string; wording: string; status: string; sources: string[]; surfaces?: string[] }[] };
    const covering = claims.filter((c) => c.status === "approved" && c.sources.includes("components/check-anything/CheckAnything.tsx")
      && c.surfaces?.includes("/library/check")).map((c) => words(c.wording));
    for (const line of BLOCK) expect(covering, line).toContain(line);
  });

  it("puts those routes in the result, ahead of the other steps", () => {
    const { outcome, html } = result("I have your pics. Pay £200 or I'll post them to all your followers.");
    expect(outcome.signals.map((s) => s.id)).toContain("image-threat");
    expect(html).toContain("data-sextortion-routes");
    expect(html.indexOf("data-sextortion-routes")).toBeLessThan(html.indexOf("What to do now"));
    expect(html).toContain(routes);
  });

  it("leaves other results as they were", () => {
    const { outcome, html } = result("Your parcel is waiting. Pay the £1.45 fee at royalmail-redelivery.top today.");
    expect(outcome.signals.map((s) => s.id)).not.toContain("image-threat");
    expect(html).not.toContain("data-sextortion-routes");
  });
});

describe("moving the sextortion lines does not change how the checker decides", () => {
  // Recorded from the code before the lines moved (PR 390 at c729636e). Display only: verdicts, signals, actions and
  // which route blocks show must stay exactly as they were.
  const before = [
    { text: "I have your pics. Pay £200 or I'll post them to all your followers.", verdict: "check-first",
      signals: ["image-threat", "asks-for-money"], actions: 1, routes: true, trustedAdult: false },
    // The one row the picture-threat change (checker-picture-threat plan, 22 Dec 2026) was made to fix: it now gets the
    // blackmail routes. Same verdict and actions as before.
    { text: "Send me £500 in bitcoin or I will share your nudes with your family.", verdict: "check-first",
      signals: ["asks-for-money", "gift-card-or-crypto", "pressure", "image-threat"], actions: 1, routes: true, trustedAdult: false },
    { text: "I've got your photos. If you don't send more I'll post them everywhere.", verdict: "check-first",
      signals: ["image-threat"], actions: 0, routes: true, trustedAdult: false },
    { text: "pay me or i send ur video to everyone at your school", verdict: "check-first",
      signals: ["image-threat"], actions: 0, routes: true, trustedAdult: false },
    { text: "Hey, you seem mature for your age. Don't tell your parents. Send me a pic?", verdict: "check-first",
      signals: ["adult-approach", "secrecy"], actions: 0, routes: false, trustedAdult: true },
    { text: "Your parcel is waiting. Pay the £1.45 fee at royalmail-redelivery.top today.", verdict: "check-first",
      signals: ["parcel-fee", "asks-for-money"], actions: 1, routes: false, trustedAdult: false },
  ];
  it.each(before)("gives the same verdict and routes for: $text", ({ text, verdict, signals, actions, routes: shown, trustedAdult }) => {
    const { outcome, html } = result(text);
    expect(outcome.verdict).toBe(verdict);
    expect(outcome.signals.map((s) => s.id)).toEqual(signals);
    expect(outcome.actions).toHaveLength(actions);
    expect(html.includes("data-sextortion-routes")).toBe(shown);
    expect(html.includes("If this is about you, or a young person you know")).toBe(trustedAdult);
  });
});
