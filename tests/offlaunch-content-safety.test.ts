import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { SIGNPOST } from "../lib/signpost";

/**
 * KW-OFFLAUNCH-CONTENT-SAFETY: the 11 confirmed child-safety wording flags
 * (kw-content/OFFLAUNCH-SERIOUS.tsv). Reads the content files from disk.
 */
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel: string) => fs.readFileSync(path.join(root, rel), "utf8");

describe("off-launch content safety wording", () => {
  it("(a) every screenshot step warns against copying the image", () => {
    for (const rel of [
      "content/playbooks/sextortion.mdx",
      "content/playbooks/grooming.mdx",
      "content/playbooks/cyberbullying.mdx",
      "blocks/concern/concern.grooming.11-16.mdx",
    ]) {
      const lines = read(rel).split("\n").filter((l) => /screenshot/i.test(l));
      expect(lines.length, rel).toBeGreaterThan(0);
      for (const line of lines) expect(line, `${rel}: ${line}`).toMatch(/never|do not save/i);
    }
  });

  it.each(["guides", "playbooks"])("puts the image exception before screenshot advice in cyberbullying %s", (folder) => {
    const body = read(`content/${folder}/cyberbullying.mdx`);
    const warning = body.indexOf("nude or sexual image of anyone under 18");
    expect(warning).toBeGreaterThan(-1);
    expect(warning).toBeLessThan(body.search(/screenshot/i));
    expect(body).toMatch(/do not save, screenshot, copy, download or forward/i);
    expect(body).toMatch(/take screenshots/i);
    expect(body.slice(0, warning)).not.toMatch(/keep the evidence|show you anything/i);
    expect(body).toMatch(/For text-only messages[^.]*take screenshots/i);
  });

  it.each([
    "content/playbooks/grooming.mdx", "content/playbooks/sextortion.mdx",
    "content/playbooks/sexting-nudes.mdx", "content/playbooks/ai-nudify.mdx",
    "content/playbooks/disclosure-scripts.mdx",
    "blocks/concern/concern.grooming.11-16.mdx", "blocks/concern/concern.sextortion.13-18.mdx",
    "blocks/concern/concern.fake-images.13-16.mdx",
    "content/agebands/11-12.mdx", "content/agebands/13-14.mdx",
    "32_AgeBand_Cards_and_Weekend_Checklists.md", "33_Printable_AgeBand_Cards.html",
    "34_Threat_Playbook_Cards.md", "34_Threat_Playbook_Cards_print.html",
    "29_Masterclass_Scripts.md",
  ])("never leads a step or standalone caption with screenshot advice in %s", (file) => {
    const text = read(file).replace(/<[^>]+>|\*+/g, "");
    const steps = text.split("\n").filter(line => /screenshot/i.test(line));
    expect(steps.length).toBeGreaterThan(0);
    for (const step of steps) {
      expect(step.split(/screenshot/i)[0]).toMatch(/do not save, $/i);
      expect(step).toMatch(/do not save, screenshot, copy, download or forward (it|the image itself)\./i);
      expect(step).not.toMatch(/don't delete anything|screenshot first|screenshot (the |any )?threats/i);
    }
  });

  it("keeps the same exception on the cyberbullying source card and its printable copy", () => {
    for (const file of ["34_Threat_Playbook_Cards.md", "34_Threat_Playbook_Cards_print.html"]) {
      const card = read(file).split("Cyberbullying &")[1].split("Official sources")[0];
      expect(card).toContain("If a nude or sexual image of anyone under 18 is involved, do not save, screenshot, copy, download or forward it.");
      expect(card).toContain("Note usernames and links instead.");
    }
  });

  it("keeps the offline emergency card free of any request to copy the image", () => {
    const offline = read("mobile/www/emergency.html");
    const warning = "Do not save, screenshot, copy, download, forward, or ask a child to resend a nude or sexual image of an under-18.";
    expect(offline).toContain(warning);
    expect(offline.replace(warning, "")).not.toMatch(/screenshot|save the image|forward the image/i);
  });

  it.each(["guides/hi-mum-texts", "playbooks/crypto-finance", "playbooks/scams-money-muling", "playbooks/doxxing-swatting"])(
    "does not tell families to capture a whole chat in %s", (slug) => {
      expect(read(`content/${slug}.mdx`)).not.toMatch(/screenshot first|screenshots of the (chat|offer)|stop, screenshot/i);
    },
  );

  it("(b) 17-18 keeps the child routes and never says they no longer apply", () => {
    const conversations = read("content/conversations.mdx");
    const band = read("content/agebands/17-18.mdx");
    for (const text of [conversations, band]) {
      expect(text).not.toMatch(/age out of Report Remove|child routes no longer apply|or for any image taken before/);
    }
    expect(band).toContain("childline.org.uk/remove");
    expect(band).toContain("ceop.police.uk");
    expect(band).toContain("Report Fraud (formerly Action Fraud)");
    expect(read("content/playbooks/cyberbullying.mdx")).toContain("if it is your child's image");
  });

  it("(c) age bands do not call 13 the legal social-media age and note the 26 May 2027 rules", () => {
    const band1314 = read("content/agebands/13-14.mdx");
    expect(band1314).not.toMatch(/legal social-media|13-and-over minimum/);
    for (const rel of ["content/agebands/13-14.mdx", "content/agebands/15-16.mdx", "content/agebands/11-12.mdx"]) {
      const text = read(rel);
      expect(text, rel).toContain("26 May 2027");
      expect(text, rel).not.toMatch(/will be banned from/);
    }
  });

  it("(d) the Snapchat block states the 13+ minimum after its heading and is version 2", () => {
    const raw = read("blocks/platform/platform.snapchat.11-18.mdx");
    const heading = "the two settings that matter most.**";
    const at = raw.indexOf(heading);
    expect(at).toBeGreaterThan(-1);
    expect(raw.indexOf("13 or older", at)).toBeGreaterThan(at);
    expect(raw).toMatch(/^version: 2$/m);
  });

  it("(e) deepfake law is stated for England and Wales, and the changes page gives the action instead of a blanket legal claim", () => {
    const whats = read("content/currency/whats-changing.mdx");
    const school = read("content/playbooks/ai-schoolwork.mdx");
    expect(school).toContain("England and Wales");
    for (const text of [whats, school]) expect(text).not.toMatch(/deepfake of someone without their consent/);
    // Astra round 3: "already illegal" collapsed separate offences and nations. Give the safe action instead.
    expect(whats).not.toMatch(/already illegal/);
    // Astra round 5: urgent action first. 999 and 101 lead, then the threat, image handling and Report Remove.
    const section = whats.slice(whats.indexOf("## If someone shares or threatens to share"));
    const order = ["call [999]", "call **101**", "If someone threatens to share a sexual image", "Don't save, screenshot or forward", "[Report Remove]", "[CEOP]"]
      .map((s) => section.indexOf(s));
    expect(order.every((i) => i > -1)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("(f) NSPCC email hours are 11am–4pm, not any time", () => {
    for (const text of [SIGNPOST, read("content/playbooks/disclosure-scripts.mdx")]) {
      expect(text).not.toMatch(/email any time/);
      expect(text).toContain("11am–4pm");
    }
  });

  it("(g) the start page no longer renders the worked example", () => {
    const page = read("app/library/start/page.tsx");
    expect(page).not.toContain("examplePlanDocument");
    expect(page).not.toContain("Worked example");
  });
});
