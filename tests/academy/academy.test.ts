import { existsSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PaperActivity } from "../../components/academy/PaperActivity";
import { stepSpeech } from "../../components/course/SessionPlayer";
import { isLaunchPath } from "../../lib/launch";
import { describe, expect, it } from "vitest";
import { sliceReaders } from "../../features/_shell/generated-state";
import { parseMember } from "../../lib/member/state";
import { getMemberSchema } from "../../lib/member/content";
import { ACADEMY_SLICE, ACTIVITY_KEYS, EMPTY_ACADEMY, MAX_ACADEMY_CHARS, doneIn, markActivity, readAcademyProgress } from "../../lib/academy/progress";
import { TRACKS, TRACK_IDS, activityRoute, findActivity } from "../../lib/academy/tracks";
import type { Step } from "../../components/course/types";

const today = "2026-12-07";
const text = (step: Step): string[] => {
  const out: string[] = [step.title];
  if (step.kind === "read" || step.kind === "end") out.push(...step.body);
  if (step.kind === "choice") {
    if (step.lead) out.push(step.lead);
    if (step.message) out.push(step.message.text);
    for (const c of step.cards ?? []) out.push(c.text);
    for (const o of step.options) out.push(o.label, o.feedback);
  }
  if (step.kind === "say") out.push(step.prompt, ...step.example);
  return out;
};

describe("academy progress record", () => {
  it("is a core member slice", () => {
    expect(sliceReaders[ACADEMY_SLICE]).toBe(readAcademyProgress);
  });

  it("keeps only known activities and days", () => {
    const key = ACTIVITY_KEYS[0];
    let p = markActivity(EMPTY_ACADEMY, key, true, today);
    expect(p.done).toEqual({ [key]: today });
    expect(markActivity(p, key, true, "2026-12-09").done[key]).toBe(today); // keeps the first day
    expect(markActivity(p, "8-10/made-up", true, today)).toBe(p);
    expect(markActivity(p, key, true, "soon")).toBe(p);
    expect(readAcademyProgress(JSON.parse(JSON.stringify(p)))).toEqual(p);
    expect(doneIn(p, "8-10")).toBe(1);
    p = markActivity(p, key, false, today);
    expect(p.done).toEqual({});
  });

  it("rejects names, answers, scores and anything extra", () => {
    const key = ACTIVITY_KEYS[0];
    expect(readAcademyProgress({ version: 1, done: { [key]: today } })).not.toBeNull();
    expect(readAcademyProgress({ version: 1, done: { [key]: today }, child: "Sam" })).toBeNull();
    expect(readAcademyProgress({ version: 1, done: { [key]: "Sam" } })).toBeNull();
    expect(readAcademyProgress({ version: 1, done: { [`${key}/score`]: today } })).toBeNull();
    expect(readAcademyProgress({ version: 1, done: { [key]: { day: today, answer: 2 } } })).toBeNull();
    expect(readAcademyProgress({ version: 2, done: {} })).toBeNull();
    expect(readAcademyProgress(JSON.parse(`{"version":1,"done":{"__proto__":"${today}"}}`))).toBeNull();
    expect(readAcademyProgress({ version: 1, done: { toString: today } })).toBeNull();
    expect(readAcademyProgress({ version: 1, done: { [key]: "2026-02-30" } })).toBeNull();
  });

  it("goes through the member record: valid kept, tampered dropped, cleared when empty", () => {
    const schema = { ...getMemberSchema(), sliceReaders };
    const key = ACTIVITY_KEYS[0];
    const member = (slice: unknown) => parseMember({ version: 2, lessons: {}, tools: {}, practice: {}, slices: { [ACADEMY_SLICE]: slice } }, schema);
    const valid = member({ version: 1, done: { [key]: today } });
    expect(valid?.version === 2 && valid.slices[ACADEMY_SLICE]).toEqual({ version: 1, done: { [key]: today } });
    for (const bad of [{ version: 1, done: { [key]: today }, name: "Sam" }, { version: 1, done: { [key]: "2026-02-30" } }, { version: 1, done: { toString: today } }]) {
      const read = member(bad);
      expect(read === null || (read.version === 2 && read.slices[ACADEMY_SLICE] === undefined)).toBe(true);
    }
    // After Undo of the only activity the record is empty, and the UI deletes the slice rather than store it.
    expect(markActivity(markActivity(EMPTY_ACADEMY, key, true, today), key, false, today).done).toEqual({});
  });

  it("fits the slice budget with every activity done", () => {
    const all = { version: 1 as const, done: Object.fromEntries(ACTIVITY_KEYS.map((k) => [k, today])) };
    expect(JSON.stringify(all).length).toBeLessThanOrEqual(MAX_ACADEMY_CHARS);
    expect(readAcademyProgress(all)).toEqual(all);
  });
});

describe("academy tracks", () => {
  it("requires a phone call outside the chat before paying a friend’s new account", () => {
    const { track, activity } = findActivity("17-18", "new-bank-details")!;
    const trip = activityRoute(track, activity).steps.find((step) => step.title === "A friend’s new account");
    if (trip?.kind !== "choice") throw new Error("Missing group trip choice");

    const accepted = trip.options.filter((option) => option.outcome === "next");
    expect(accepted).toHaveLength(1);
    const [answer] = accepted;
    expect(answer.playerLabel ?? answer.label).not.toMatch(/voice[- ]?note/i);
    expect(answer.playerLabel ?? answer.label).toMatch(/leave the chat and phone your friend on the number you already had/i);
    expect(answer.feedback).toMatch(/voice note.*could reach whoever took over the account/i);
  });

  it.each([
    ["13-14", "read-the-address", "https://starlight.example.tickets-now.example/student", "tickets-now.example"],
    ["15-16", "scan-before-you-open", "https://win-fest-tickets.example/enter", "win-fest-tickets.example"],
  ])("%s skips the scheme before reading the site name in %s", (band, id, address, site) => {
    const { activity } = findActivity(band, id)!;
    const steps = activity.practice;
    const lesson = steps.find((step) => step.kind === "read");
    expect(lesson?.body.join(" ")).toMatch(/skip https:\/\/ or http:\/\/.*next “\/”/i);
    expect(steps.flatMap(text).join(" ")).not.toContain("first “/”");

    const example = steps.find((step) => step.kind === "choice" && step.cards?.some((card) => card.text.includes(address)));
    if (example?.kind !== "choice") throw new Error(`Missing practice card for ${address}`);
    expect(example.options.find((option) => option.outcome === "next")?.label).toContain(site);
  });

  it("has a track for each age band from 8 to 18, and adults, with at least four activities each", () => {
    expect(TRACKS.map((t) => t.id)).toEqual([...TRACK_IDS]);
    expect(TRACKS.filter((t) => t.band).map((t) => t.band)).toEqual(["5-10", "11-12", "13-14", "15-16", "17-18"]);
    for (const t of TRACKS) expect(t.activities.length, t.id).toBeGreaterThanOrEqual(4);
    expect(new Set(ACTIVITY_KEYS).size).toBe(ACTIVITY_KEYS.length);
  });

  it("every practice round can be finished: a right answer at each choice, a say step and an end", () => {
    for (const t of TRACKS) for (const a of t.activities) {
      const steps = a.practice;
      expect(["read", "choice"], a.id).toContain(steps[0].kind);
      // Reworked tracks open with a scene and name the rule only after the first choice (decide first).
      if (t.id === "8-10" || t.id === "11-12") {
        expect(steps[0].kind, a.id).toBe("choice");
        expect(steps[1].kind, a.id).toBe("read");
        const say = steps.find((s) => s.kind === "say");
        expect(JSON.stringify(say), a.id).toMatch(/If .*then/);
        expect(a.mission.steps.some((m) => /If .*then/.test(m)), a.id).toBe(true);
      }
      expect(steps.at(-1)?.kind, a.id).toBe("end");
      expect(steps.some((s) => s.kind === "say"), a.id).toBe(true);
      const choices = steps.filter((s) => s.kind === "choice");
      expect(choices.length, a.id).toBeGreaterThanOrEqual(1);
      for (const c of choices) if (c.kind === "choice") expect(c.options.some((o) => o.outcome === "next"), `${a.id}/${c.title}`).toBe(true);
      expect(a.mission.steps.length).toBeGreaterThanOrEqual(3);
      expect(a.talk.length).toBeGreaterThanOrEqual(2);
      expect(activityRoute(t, a).steps).toBe(steps);
      expect(findActivity(t.id, a.id)?.activity).toBe(a);
    }
  });

  it("accepts both independent bank-app checks in the 17–18 practice and paper answers", () => {
    const { track, activity } = findActivity("17-18", "payment-apps")!;
    const { steps } = activityRoute(track, activity);
    const bank = steps.find((s) => s.title === "A bank you know, and a deadline");
    if (bank?.kind !== "choice") throw new Error("Missing bank text choice");

    const checks = [
      "Ignore the text. If someone could be watching my phone or my accounts, I get help first, from a device they can’t check. If not, I open my bank app myself",
      "Leave the text alone. If someone could be watching my phone or my accounts, I get help first, from a device they can’t check. If not, I check my bank app for the £850 payment",
    ];
    expect(bank.options.filter((o) => o.outcome === "next").map((o) => o.label)).toEqual(checks);

    const paper = renderToStaticMarkup(createElement(PaperActivity, { title: activity.title, steps }));
    const answers = paper.split("Answers</h3>")[1].split("If you chose something else</h3>")[0];
    for (const check of checks) expect(answers).toContain(check);
  });

  it("accepts keeping a parent’s recovery number by agreement in the 17–18 practice and paper answers", () => {
    const { track, activity } = findActivity("17-18", "moving-out-accounts")!;
    const { steps } = activityRoute(track, activity);
    const recovery = steps.find((s) => s.title === "Recovery details");
    if (recovery?.kind !== "choice") throw new Error("Missing recovery details choice");

    const backup = "Add your own number and leave theirs as a back-up";
    expect(recovery.options.filter((o) => o.outcome === "next").map((o) => o.label)).toEqual([
      "Add your own number first, then agree with them when theirs comes off",
      backup,
    ]);

    const paper = renderToStaticMarkup(createElement(PaperActivity, { title: activity.title, steps }));
    const answers = paper.split("Answers</h3>")[1].split("If you chose something else</h3>")[0];
    expect(answers).toContain(backup);
    expect(answers).toContain("On a Google Account, use a recovery number that only you use. Check what they could see or reset, and talk about it.");
  });

  it.each([
    ["adults", "changed-payment-details", "The choir’s new account", /^Pay the new account/],
    ["adults", "money-back-and-routes", "Your bank says no", /send your complaint there/],
  ])("%s/%s ends on a genuine case where checking then accepting is the only right answer", (band, id, title, accept) => {
    const last = findActivity(band, id)!.activity.practice.filter((s) => s.kind === "choice").at(-1);
    if (last?.kind !== "choice") throw new Error(`Missing genuine case in ${id}`);
    expect(last.title).toBe(title);
    expect(last.options.filter((o) => o.outcome === "next").map((o) => o.label)).toEqual([expect.stringMatching(accept)]);
  });

  it("changes the email password with the provider before saving it in the manager", () => {
    const { mission } = findActivity("adults", "one-password-each")!.activity;
    const change = mission.steps.findIndex((step) => /email provider’s (app|website).*change your email password/i.test(step));
    expect(change).toBeGreaterThanOrEqual(0);
    expect(mission.steps[change + 1]).toMatch(/save the new password in your password manager/i);
  });

  it("marks the spare tablet dependent because signing in now needs the lost phone", () => {
    const { track, activity } = findActivity("adults", "circular-recovery")!;
    const tablet = activityRoute(track, activity).steps.find((step) => step.title === "A spare device");
    if (tablet?.kind !== "choice") throw new Error("Missing spare device choice");

    expect(tablet.lead).toMatch(/tablet is signed out.*sign in now.*needs a code sent to the lost phone/i);
    expect(tablet.options.filter((option) => option.outcome === "next").map((option) => option.label))
      .toEqual([expect.stringMatching(/mark the tablet as dependent/i)]);
    expect(tablet.options.find((option) => option.outcome === "stay")?.feedback).toMatch(/needs the code/i);
  });

  it("keeps the original bike photo’s location and has Mia share a checked retake", () => {
    const { activity } = findActivity("13-14", "what-your-photo-carries")!;
    const bike = activity.practice.find((s) => s.kind === "choice" && s.lead?.includes("7 Oak Road"));
    if (bike?.kind !== "choice") throw new Error("Missing bike caption choice");

    expect(bike.lead).toMatch(/setting off.*first photo still has its saved location.*retakes.*checks.*no saved location.*posts the new photo/i);
    const yes = bike.options.find((o) => o.label.startsWith("Yes."));
    expect(yes?.outcome).toBe("retry");
    expect(yes?.feedback).toContain("The new photo has no saved location.");
    expect(bike.options.find((o) => o.outcome === "next")?.label).toContain("The caption and the sign");
  });

  it("never offers a copy of J’s picture, and accepts telling a grown-up without one", () => {
    const { track, activity } = findActivity("11-12", "first-group-chat")!;
    const { steps } = activityRoute(track, activity);
    const chat = steps.find((s) => s.title === "Someone is being picked on");
    if (chat?.kind !== "choice") throw new Error("Missing group chat choice");

    expect(chat.options.map((o) => o.label).join(" ")).not.toMatch(/screenshot|save|keep|copy|forward/i);
    expect(chat.options.find((o) => /^Wait/.test(o.label))?.outcome).toBe("retry");
    const accepted = chat.options.filter((o) => o.outcome === "next");
    expect(accepted.map((o) => o.label)).toContain("Tell a grown-up you trust what happened");
    expect(accepted[0].feedback).toContain("You don’t have to show the picture to anyone.");
    expect(chat.lead).toContain("Don’t keep, save or forward");
    expect(steps.find((s) => s.kind === "say")?.example.join(" ")).not.toMatch(/screenshot|here’s a copy/i);

    const paper = renderToStaticMarkup(createElement(PaperActivity, { title: activity.title, steps }));
    const [questions, answers] = paper.split("Answers</h3>");
    for (const text of [questions, stepSpeech(chat, false)]) expect(text).toMatch(/Don’t keep, save or forward J’s picture/);
    expect(answers).not.toMatch(/screenshot/i);
  });

  it("gives partial credit for asking but still refuses the payments job even with a convincing explanation", () => {
    const { track, activity } = findActivity("15-16", "easy-money")!;
    const offer = activityRoute(track, activity).steps.find((s) => s.title === "A friend’s offer");
    if (offer?.kind !== "choice") throw new Error("Missing payments job choice");

    const ask = offer.options.find((o) => o.label.startsWith("Ask your friend"));
    expect(ask?.outcome).toBe("stay");
    expect(ask?.feedback).toContain("Even if your friend’s explanation sounds convincing, say no.");
    expect(ask?.feedback).toContain("Don’t share your account details or use your account to receive and pass on their money.");
  });

  it("checks the paid order for app sales and bank receipt only for direct transfers", () => {
    const { activity } = findActivity("15-16", "buying-and-selling")!;
    const { steps } = activity.mission;
    expect(steps).toContain("If you sell through the app’s checkout, check that the order shows as paid in the app before you post the item.");
    expect(steps.filter((step) => /bank|own account/i.test(step))).toEqual([
      "If a buyer pays you directly by bank transfer, check that the money has arrived in your own bank account before you hand over the item.",
    ]);
    const example = activity.practice.find((step) => step.kind === "say")?.example.join(" ");
    expect(example).toContain("I only sell through the app");
    expect(example).not.toMatch(/bank|own account/i);
  });

  it.each([
    ["13-14", "ad-or-opinion", "An ad that says so", /^Buy it/],
    ["13-14", "going-live", "Friday’s song", /^Go live/],
    ["15-16", "easy-money", "The Saturday job", /take the job/],
    ["15-16", "buying-and-selling", "A buyer in a hurry", /^Say yes/],
    ["15-16", "scan-before-you-open", "A sticker on the café table", /use it if they say yes/],
    ["17-18", "payment-apps", "Dana’s request", /then pay it/],
    ["17-18", "tickets", "A friend of a friend", /first, then pay/],
    ["17-18", "new-bank-details", "Your driving instructor", /^Pay the new account/],
    ["17-18", "money-back-offer", "A message inside your bank app", /then add the confirmation in the app/],
  ])("%s %s accepts something genuine after a check, beside any answer that waits or says no", (band, id, title, accept) => {
    const step = findActivity(band, id)!.activity.practice.find((s) => s.title === title);
    if (step?.kind !== "choice") throw new Error(`Missing genuine case in ${id}`);
    expect(step.options.filter((o) => o.outcome === "next").map((o) => o.label)).toContainEqual(expect.stringMatching(accept));
  });

  it("never teaches that a web address that reads right is enough to open it", () => {
    const step = findActivity("13-14", "read-the-address")!.activity.practice.find((s) => s.title === "One that checks out");
    if (step?.kind !== "choice") throw new Error("Missing genuine address");
    expect(step.options.find((o) => /^Open it/.test(o.label))?.outcome).not.toBe("next");
  });

  it("treats paying first as the stop sign, whether or not the company is listed", () => {
    const post = findActivity("15-16", "easy-money")!.activity.practice[0];
    if (post.kind !== "choice") throw new Error("Missing job post choice");
    expect(post.options.find((o) => o.outcome === "next")?.label).toMatch(/fee before you start is the stop sign/);
    expect(post.options.find((o) => o.label.includes("Companies House"))?.outcome).toBe("retry");
  });

  it("keeps to the copy rules and the topics cleared before the safeguarding review", () => {
    const banned = /\b(safe|safely|protected|guarantee[ds]?|coach|better than|detects?|deepfake detector|AI companions?|grooming|sextortion|nudes?|self-harm|radicali[sz]|pornography)\b/i;
    for (const t of TRACKS) for (const a of t.activities) {
      const words = [a.title, a.summary, ...a.practice.flatMap(text), a.mission.title, ...a.mission.steps, ...a.talk].join(" ").replace("“safe account”", "")
        // Shared emergency wording: nobody is told to stand up to a collector.
        .replace(/If safe, (?:don’t|they shouldn’t) hand anything over\./g, "");
      expect(words, `${t.id}/${a.id}`).not.toMatch(banned);
      expect(words).not.toMatch(/\d+ ?%|\bper cent\b/);
    }
  });

  it("links only to pages and guides that exist and are on the launch list", () => {
    const hrefs = new Set<string>();
    for (const t of TRACKS) for (const a of t.activities) if (a.mission.link) hrefs.add(a.mission.link.href);
    for (const href of hrefs) {
      expect(isLaunchPath(href), `${href} is switched off`).toBe(true);
      const [, section, kind, slug] = href.split("/");
      if (section === "library" && kind === "platforms" && slug) expect(existsSync(`content/platforms/${slug}.mdx`), href).toBe(true);
      else if (section === "library" && kind === "playbooks" && slug) expect(existsSync(`content/playbooks/${slug}.mdx`), href).toBe(true);
      else if (section === "guides" && kind) expect(existsSync(`content/guides/${kind}.mdx`), href).toBe(true);
      else expect(existsSync(`app${href}/page.tsx`), href).toBe(true);
    }
  });
});

it("leaves out of the paper version the line that points below the practice round", async () => {
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { PaperActivity } = await import("../../components/academy/PaperActivity");
  for (const { activities } of TRACKS) for (const { title, practice } of activities) {
    const html = renderToStaticMarkup(PaperActivity({ title, steps: practice }));
    expect(html, title).not.toContain("below this practice round");
    expect(html, title).toContain("Your mission: ");
  }
});
