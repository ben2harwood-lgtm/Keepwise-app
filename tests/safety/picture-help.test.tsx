import { afterEach, describe, expect, it, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { claims } from "../../content/claims/register.json";
import { unapproved } from "./approved";
import { HELP_ROWS, OFFICIAL_HELP_LINE } from "../../lib/household/help-rows";
import { getGuide } from "../../lib/guides";
import { parsePage } from "../../scripts/content/free-launch-link-audit.mjs";

/** These tests describe the page before the rebuilt help. tests/safety/help-pages.test.tsx checks the page that replaces it, so this one stays pinned until the old page is deleted. */
vi.mock("../../lib/safety/help-pages-held", () => ({ helpPagesHeld: () => true }));
vi.mock("../../lib/safety/help-page-lines", async (original) => ({ ...(await original<object>()), helpPageLinesHeld: () => true }));
/** The real switch. Once it is off, only the rebuilt pages show, and help-pages.test.tsx wants an approval for every line on them. */
const rebuilt = async () => !(await vi.importActual<typeof import("../../lib/safety/help-pages-held")>("../../lib/safety/help-pages-held")).helpPagesHeld();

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
    if (pictureHelpHeld() || await rebuilt()) return;
    expect(unapproved([...PICTURE_HELP_LINES, ...BULLYING_HELP_LINES])).toEqual([]);
  });

  it("keeps the words sent for the outside check", async () => {
    // A changed line needs a new draft, a new check and Ben's sign-off. Only then update this snapshot.
    const { PICTURE_HELP_LINES, BULLYING_HELP_LINES } = await import("../../lib/safety/picture-help");
    expect([...PICTURE_HELP_LINES, ...BULLYING_HELP_LINES]).toMatchInlineSnapshot(`
      [
        "A child's picture is being shared or threatened",
        "If anyone is in immediate danger or someone is threatening violence, call 999 now.",
        "Is your child talking about hurting themselves, or are you worried they might? Call 999 now if there may have been an overdose or serious self-injury, or if you can't keep them from harm. If not, go to the help for a child at risk of self-harm first.",
        "Is someone threatening you or your child, or pushing for money, more pictures or anything else? Don't pay, send anything or agree to meet. Go to the blackmail help now.",
        "Sure there's nothing nude or sexual in the picture? If there are threats or you suspect abuse, call the police. Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now, the suspect is still at the scene, or a serious crime is about to happen or has just happened. If it isn't an emergency, call the police on 101 now. If none of that applies, write down what happened, report it in the app and ask for it to be taken down. If other pupils are involved, talk to your child about telling the school. You can stop here, or for bullying go to the bullying help.",
        "Not sure what it shows? Ask what happened, but don't ask to see it. Then follow the advice below. It's for nude or sexual pictures and videos, including fake, AI-generated or "nudify" ones.",
        "Call the police if there are threats, pressure or suspected abuse, or if an adult asked for, made or shared a nude or sexual picture of a child. Don't wait for the school. Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now, the suspect is still at the scene, or a serious crime is about to happen or has just happened. If it isn't an emergency, call the police on 101 now.",
        "Also call 101 for advice if a child in the picture is under 13, or if it was passed on without their agreement. You don't need to see it first.",
        "Are you the child in the picture? If someone shared it without your permission, that isn't your fault, even if you took it or sent it to one person. You can ask the police for help. They're there to protect you.",
        "If someone who works at the school may be involved, don't tell the school first. Call the police now: 999 in an emergency, or 101 if it isn't one.",
        "If other children are sharing it, talk to your child about telling the school's safeguarding or child-protection lead today. Explain that the school may tell the police or social services. In Northern Ireland, the school has to get safeguarding advice about a nude or semi-nude picture. If your child agrees, tell the lead together. Don't send anyone the picture or video.",
        "If your child says no, nobody is at risk and none of the reasons above to call the police applies, ask what worries them, remind them about Childline and ask again soon. In Northern Ireland, call 101 for advice if a child has shared a nude or semi-nude picture or video, even if everyone agreed. Elsewhere, you can still call 101 for advice. If any child may be unsafe, tell the school today anyway, and explain who you're telling and why. If it can't wait, or school staff may be involved, call the police instead: 999 in an emergency, or 101 if it isn't one.",
        "Report Remove can't delete copies on other people's phones or in encrypted chats such as WhatsApp.",
        "It is not your child's fault. If you're under 18, tell an adult you trust, such as a teacher. If they don't help, or you're afraid of someone at home or school, tell a different adult you trust. Don't tell the person you're afraid of. Childline (under-19s): 0800 1111.",
        "It is not the route for sexual images of under-18s; use the picture help for that.",
        "If pupils are sharing a picture of a child, go to the picture help. For other concerns involving pupils, talk to your child about telling the school's safeguarding or child-protection lead today. If any child may be unsafe, tell the lead today, even if your child doesn't agree. If it can't wait, call the police now: 999 in an emergency, or 101 if it isn't one.",
        "If someone who works at the school may be involved, don't speak to that person about it. If you suspect abuse, there are threats, a child may be unsafe, or there may be a nude or sexual picture of a child, call the police first. Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now, the suspect is still at the scene, or a serious crime is about to happen or has just happened. If it isn't an emergency, call the police on 101 now. If none of that applies, tell the head teacher, unless they may be involved. If they may be involved, follow the school's published procedure for reporting concerns about the head teacher. In Scotland, you can also contact your council's education department.",
        "Your child is being bullied online",
        "If there are threats of violence, or someone is in danger now, call 999.",
        "Is your child talking about hurting themselves, or are you worried they might? Call 999 now if there may have been an overdose or serious self-injury, or if you can't keep them from harm. If not, go to the help for a child at risk of self-harm first.",
        "Call the police if your child has been hurt, if there are threats, or if frightening or harassing messages keep coming. Call them too if your child is targeted because of their race, religion, disability, sexuality or being transgender, if someone is pushing them for money, pictures or a meeting, or if you suspect abuse. You don't need to collect evidence first. Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now, the suspect is still at the scene, or a serious crime is about to happen or has just happened. If it isn't an emergency, call the police on 101 now.",
        "Is someone pushing your child for money, pictures or a meeting? Stop replying. Don't pay, send anything or agree to meet. Go to the blackmail help now.",
        "Are you the one being bullied? Tell an adult you trust, such as a teacher. If they don't help, or you're afraid of someone at home or school, tell a different adult you trust. Don't tell the person you're afraid of. You can call Childline free, any time, on 0800 1111.",
        "If an adult is doing this, it may be abuse. Don't speak to that person about it. Call the police now: 999 in an emergency, or 101 if it isn't one.",
        "Tell your child you're glad they told you, and that it isn't their fault. Ask what they'd like to happen. Don't promise to keep it secret. If your child may be unsafe, you'll need to tell someone who can help, even if they don't want you to.",
        "Could there be a nude or sexual picture or video of anyone under 18, even a fake one? Don't open, save, screenshot, copy, download or forward it, or ask your child to show or resend it. Go to the help for that instead.",
        "For anything else, don't reply. If you can do it without risk, write down what happened, when, on which app and the usernames involved, and keep the messages. Then report it in the app and block them. Don't put off blocking to collect evidence.",
        "If other pupils are involved, talk to your child about telling the class teacher, form tutor or head of year. If any child may be unsafe, tell the school's safeguarding or child-protection lead today, even if your child says no, and explain who you're telling and why. If that lead may be involved, don't contact them. Ask the police or children's social services who to tell at school instead. If it can't wait, call the police now: 999 in an emergency, or 101 if it isn't one.",
        "Your child can talk to Childline free, any time, on 0800 1111. Adults can call the NSPCC on 0808 800 5000, 10am to 4pm, Monday to Friday.",
        "Cyberbullying: what to do first",
        "CEOP is for online child sexual abuse and grooming. If you've already told the police or children's social services, you don't need to tell CEOP as well. For bullying on its own, use the bullying help. For a fake or hacked account on its own, use the harmful content help.",
        "Fake accounts or harmful material. For bullying, use the bullying help.",
        "Peer-on-peer abuse or image-sharing among classmates. For bullying, use the bullying help.",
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
    const order = [P.TITLE, P.DANGER, P.SELF_HARM.ask, P.BLACKMAIL.ask, P.CHILD, P.ORDINARY.lead, P.UNSURE.lead, "Do not save, screenshot", "If you already have it", P.POLICE.lead, P.ADVICE, P.YOU.lead, P.SCHOOL.lead, P.SAYS_NO, "can help under-18s remove", P.LIMIT]
      .map((line) => words.indexOf(line));
    expect(order).not.toContain(-1);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(card.querySelectorAll('a[href^="tel:"]').map((a: { getAttribute(name: string): string }) => a.getAttribute("href")))
      .toEqual(["tel:999", "tel:999", "tel:08001111", "tel:999", "tel:101", "tel:999", "tel:101", "tel:101", "tel:999", "tel:101", "tel:101", "tel:101", "tel:999", "tel:101"]);
    for (const href of ["#distress", "#child-threatened", "#bullying"]) expect(card.querySelector(`a[href="${href}"]`)).toBeTruthy();
    expect(page.querySelector("#bullying")).toBeTruthy();

    // The list names the card as its heading does, and the school card no longer says to tell the school regardless.
    expect(text(page.querySelector('nav a[href="#image-shared"]'))).toBe(P.TITLE);
    const school = page.querySelector("#school");
    for (const line of PICTURE_HELP_LINES.slice(-2)) expect(text(school)).toContain(line);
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
    const order = [B.DANGER, B.SELF_HARM.ask, B.BLACKMAIL.ask, B.YOU, B.POLICE.lead, B.ADULT, B.CHILD, B.SEXUAL.ask, B.RECORD, B.SCHOOL].map((line) => words.indexOf(line));
    expect(order).not.toContain(-1);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    const hrefs = card.querySelectorAll("a").map((a: { getAttribute(name: string): string }) => a.getAttribute("href"));
    expect(hrefs).toEqual(["tel:999", "tel:999", "#distress", "#child-threatened", "tel:08001111", "tel:999", "tel:101", "tel:999", "tel:101", "#image-shared", "tel:999", "tel:101", "tel:08001111", "tel:08088005000", "/guides/cyberbullying"]);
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
