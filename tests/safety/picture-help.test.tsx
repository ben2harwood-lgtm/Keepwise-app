import { afterEach, describe, expect, it, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { claims } from "../../content/claims/register.json";
import { HELP_ROWS, OFFICIAL_HELP_LINE } from "../../lib/household/help-rows";
import { getGuide } from "../../lib/guides";
import { parsePage } from "../../scripts/content/free-launch-link-audit.mjs";

type Help = typeof import("../../lib/safety/picture-help");
const load = async (held: boolean) => {
  vi.resetModules();
  vi.doMock("../../lib/safety/picture-help", async (original) => {
    const real = await original<Help>();
    return { ...real, pictureHelpHeld: () => held };
  });
  const { default: EmergencyPage } = await import("../../app/emergency/page");
  return parsePage(renderToStaticMarkup(<EmergencyPage />));
};
const text = (node: { text: string }) => node.text.replace(/\s+/g, " ").trim();
afterEach(() => { vi.doUnmock("../../lib/safety/picture-help"); vi.resetModules(); });

describe("help for a shared picture, and for bullying", () => {
  it("comes off hold only once Ben has approved every line", async () => {
    const { pictureHelpHeld, PICTURE_HELP_LINES, BULLYING_HELP_LINES } = await import("../../lib/safety/picture-help");
    if (pictureHelpHeld()) return;
    const approved = claims.filter((c) => c.status === "approved" && c.approvedBy === "Ben").map((c) => c.wording);
    expect([...PICTURE_HELP_LINES, ...BULLYING_HELP_LINES].filter((line) => !approved.includes(line))).toEqual([]);
  });

  it("keeps the words sent for the outside check", async () => {
    // A changed line needs a new draft, a new check and Ben's sign-off. Only then update this snapshot.
    const { PICTURE_HELP_LINES, BULLYING_HELP_LINES } = await import("../../lib/safety/picture-help");
    expect([...PICTURE_HELP_LINES, ...BULLYING_HELP_LINES]).toMatchInlineSnapshot(`
      [
        "A child's picture is being shared or threatened",
        "If anyone is in immediate danger or someone is threatening violence, call 999 now.",
        "Is your child talking about hurting themselves, or are you worried they might? Go to the help for a child at risk of self-harm first.",
        "Is someone threatening to share it, or asking for money or more pictures? Don't pay or send anything. Go to the blackmail help at the top of this page now.",
        "Know it isn't a nude or sexual picture? Write down what happened, then report it in the app. Talk to your child before you tell the school. If there are threats or bullying, go to the bullying help below.",
        "Not sure what it shows? Ask what happened, but don't ask to see it. Then follow the advice below. It's for nude or sexual pictures and videos, including fake, AI-generated or "nudify" ones.",
        "Call the police on 101 now if there are threats, pressure or suspected abuse, or if an adult asked for, made or shared a nude or sexual picture of a child. Don't wait for the school.",
        "Also call 101 for advice if a child in the picture is under 13, or if it was passed on without their agreement. You don't need to see it first.",
        "Are you the child in the picture? If someone shared it without your permission, that isn't your fault, even if you took it or sent it to one person. You can ask the police for help. They're there to protect you.",
        "If other children are sharing it, talk to your child about telling the school's safeguarding or child-protection lead today. Explain that the school may tell the police. In Northern Ireland, expect it to. If your child agrees, tell the lead together. Don't send anyone the picture or video.",
        "If your child says no and nobody is at risk, you can still call 101 for advice. Ask what worries them, remind them about Childline and ask again soon. If any child may be unsafe, tell the school or the police now, even if your child says no. If you can't speak to the school straight away, call the police on 101. Explain who you're telling and why.",
        "Report Remove can't delete copies on other people's phones or in encrypted chats such as WhatsApp.",
        "It is not your child's fault. If you're under 18, tell a trusted adult. Childline (under-19s): 0800 1111.",
        "It is not the route for sexual images of under-18s; use the picture help above for that.",
        "If pupils are sharing a picture of a child, go to the picture help above. For other concerns involving pupils, talk to your child about telling the school's safeguarding or child-protection lead today. If any child may be unsafe, tell the lead or the police now, even if your child doesn't agree. If you can't speak to the lead straight away, call the police on 101.",
        "Your child is being bullied online",
        "If there are threats of violence, or someone is in danger now, call 999.",
        "Is your child talking about hurting themselves, or are you worried they might? Go to the help for a child at risk of self-harm first.",
        "Call the police on 101 if your child has been hurt, if there are other threats, if frightening messages keep coming, or if your child is targeted because of their race, religion, disability, sexuality or being transgender.",
        "Is someone pushing your child for money, or for nude or sexual pictures? Don't pay or send anything. Go to the blackmail help at the top of this page now.",
        "If an adult is doing this, it may be abuse. Don't speak to that person about it. Call the police on 101.",
        "Tell your child you're glad they told you, and that it isn't their fault. Ask what they'd like to happen. Don't promise to keep it secret. If your child may be unsafe, you'll need to tell someone who can help, even if they don't want you to.",
        "Is there a nude or sexual picture or video of anyone under 18? Don't save, screenshot, copy, download or forward it, or ask your child to resend it. Go to the help for that instead.",
        "For anything else, write down what happened, when, on which app and the usernames involved before you block anyone. Don't reply, and don't delete the messages. Then report it in the app and block them.",
        "If other pupils are involved, talk to your child about telling the class teacher, form tutor or head of year. If any child may be unsafe, tell the school's safeguarding or child-protection lead or the police now, even if your child says no. If you can't speak to the school straight away, call the police on 101.",
        "Your child can talk to Childline free, any time, on 0800 1111. Adults can call the NSPCC on 0808 800 5000, 10am to 4pm, Monday to Friday.",
        "Cyberbullying: what to do first",
        "CEOP is for online child sexual abuse and grooming, not bullying, fake accounts or hacking. For bullying, use the bullying card above. For the others, use the harmful content card below.",
        "Fake accounts or harmful material. For bullying, use the bullying card above.",
        "Peer-on-peer abuse or image-sharing among classmates. For bullying, use the bullying card above.",
      ]
    `);
  });

  it("shows nothing new while it is held", async () => {
    const { PICTURE_HELP_LINES, BULLYING_HELP_LINES } = await import("../../lib/safety/picture-help");
    const held = await load(true);
    const page = text(held);
    expect(held.querySelector("#bullying")).toBeFalsy();
    // The 999 line is signed and already on the blackmail block, so for that one only the picture card is checked.
    const { DANGER } = (await import("../../lib/safety/picture-help")).PICTURE_HELP;
    expect(text(held.querySelector("#image-shared"))).not.toContain(DANGER);
    for (const line of [...PICTURE_HELP_LINES, ...BULLYING_HELP_LINES].filter((l) => l !== DANGER)) expect(page).not.toContain(line);
  });

  it("sorts out danger and ordinary pictures before the advice on sexual ones", async () => {
    const page = await load(false);
    const card = page.querySelector("#image-shared");
    const { PICTURE_HELP: P, PICTURE_HELP_LINES } = await import("../../lib/safety/picture-help");
    const all = text(page);
    for (const line of PICTURE_HELP_LINES) expect(all).toContain(line);

    const words = text(card);
    const order = [P.TITLE, P.DANGER, P.SELF_HARM.ask, P.BLACKMAIL.ask, P.ORDINARY.lead, P.UNSURE.lead, "Do not save, screenshot", "If you already have it", P.POLICE.lead, P.ADVICE, P.YOU.lead, P.SCHOOL.lead, P.SAYS_NO, "can help under-18s remove", P.LIMIT, P.CHILD]
      .map((line) => words.indexOf(line));
    expect(order).not.toContain(-1);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(card.querySelectorAll('a[href^="tel:"]').map((a: { getAttribute(name: string): string }) => a.getAttribute("href")))
      .toEqual(["tel:999", "tel:101", "tel:101", "tel:101", "tel:101", "tel:08001111"]);
    for (const href of ["#distress", "#child-threatened", "#bullying"]) expect(card.querySelector(`a[href="${href}"]`)).toBeTruthy();
    expect(page.querySelector("#bullying")).toBeTruthy();

    // The list names the card as its heading does, and the school card no longer says to tell the school regardless.
    expect(text(page.querySelector('nav a[href="#image-shared"]'))).toBe(P.TITLE);
    const school = page.querySelector("#school");
    expect(text(school)).toContain(PICTURE_HELP_LINES.at(-1)!);
    expect(school.querySelector('a[href="#image-shared"]')).toBeTruthy();
    expect(all).not.toContain("If pupils are involved, tell the school");
  });

  it("gives bullying its own card, with danger and the police before anything else", async () => {
    const page = await load(false);
    const { BULLYING_HELP: B, BULLYING_HELP_LINES } = await import("../../lib/safety/picture-help");
    const all = text(page);
    for (const line of BULLYING_HELP_LINES) expect(all).toContain(line);

    const card = page.querySelector("#bullying");
    const words = text(card);
    const order = [B.DANGER, B.SELF_HARM.ask, B.POLICE.lead, B.BLACKMAIL.ask, B.ADULT, B.CHILD, B.SEXUAL.ask, B.RECORD, B.SCHOOL].map((line) => words.indexOf(line));
    expect(order).not.toContain(-1);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    const hrefs = card.querySelectorAll("a").map((a: { getAttribute(name: string): string }) => a.getAttribute("href"));
    expect(hrefs).toEqual(["tel:999", "#distress", "tel:101", "#child-threatened", "tel:101", "#image-shared", "tel:101", "tel:08001111", "tel:08088005000", "/guides/cyberbullying"]);
    for (const href of hrefs.filter((h: string) => h.startsWith("#"))) expect(page.querySelector(href)).toBeTruthy();
    expect(getGuide("cyberbullying")!.title).toBe(B.GUIDE);
    for (const [id, line] of [["grooming", B.CEOP_SCOPE], ["platform", B.HARM_KINDS], ["school", B.SCHOOL_KINDS]]) {
      expect(text(page.querySelector(`#${id}`))).toContain(line);
    }

    // The list opens the card, and no other card still sends bullying to the wrong place.
    expect(page.querySelector('nav a[href="#bullying"]')).toBeTruthy();
    expect(all).not.toContain("Bullying, fake accounts, or harmful material.");
    expect(all).not.toContain("For those, use the harmful content card below.");
    expect(all).not.toContain("image-sharing among classmates, bullying.");
  });

  it("sends each dashboard row to a real place, and names only the claim that holds its words", async () => {
    expect((await load(false)).querySelector("#image-shared")).toBeTruthy();
    expect(HELP_ROWS.map((row) => row.href)).toEqual(["/emergency#image-shared", "/guides/cyberbullying"]);
    expect(getGuide("cyberbullying")!.title).toBe(HELP_ROWS[1].title);
    for (const { claimId, words } of [...HELP_ROWS.map((row) => ({ claimId: row.claimId, words: row.title })), { claimId: OFFICIAL_HELP_LINE.claimId, words: OFFICIAL_HELP_LINE.text }]) {
      if (claimId) expect(claims.find((c) => c.id === claimId)).toMatchObject({ wording: words, status: "approved", approvedBy: "Ben" });
    }
  });
});
