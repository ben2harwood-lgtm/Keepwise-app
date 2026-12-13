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
  });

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

  it("(e) deepfake law is stated for England and Wales and the 1978 Act covers under-18s", () => {
    const whats = read("content/currency/whats-changing.mdx");
    const school = read("content/playbooks/ai-schoolwork.mdx");
    for (const text of [whats, school]) {
      expect(text).toContain("England and Wales");
      expect(text).not.toMatch(/deepfake of someone without their consent/);
    }
    expect(whats).toContain("Protection of Children Act 1978");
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
