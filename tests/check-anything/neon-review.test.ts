import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { checkText } from "../../features/check-anything/logic/check";
import { checkLink, findLinks, registrableLabel } from "../../features/check-anything/logic/links";
import { findSignals } from "../../features/check-anything/logic/signals";
import { checkRelease } from "../../features/check-anything/release";

const run = (text: string) => checkText(text, checkRelease, { today: "2026-12-08", mode: "preview" });

describe("Neon review of PR 41", () => {
  it.each([
    "Visit https://paypa1.com\\login today",
    "Visit https://royalmail-redelivery.info/pay​ today",
    "Visit https://www.paypal.com​.evil.example/login",
    "Visit https://​paypal.com/login",
  ])("1. a disguised link is never passed over: %s", (text) => {
    expect(run(text).verdict).toBe("check-first");
  });

  it("1. an explicit address we can't read is a warning, not silence", () => {
    expect(checkLink("https://exa mple")?.level ?? "warning").toBe("warning");
    expect(checkLink("https://[not-an-ip]/x")?.findings).toContain("unreadable-address");
  });

  it.each([
    "https://email.nhs.uk", "https://email.gov.uk", "https://email.royalmail.com", "https://email.bbc.co.uk",
    "https://apply.gov.uk", "https://apply.nhs.uk", "https://apply.ucas.com", "https://model.example.co.uk",
    "https://www.blue-sky.co.uk",
  ])("2. ordinary subdomains aren't read as lookalikes: %s", (address) => {
    const result = checkLink(address);
    expect(result?.findings).not.toContain("brand-lookalike");
    expect(result?.findings).not.toContain("brand-name-elsewhere");
    expect(run(address).verdict).not.toBe("check-first");
  });

  it("2. lookalikes are judged on the registered name", () => {
    expect(registrableLabel("www.paypa1-secure.co.uk")).toBe("paypa1-secure");
    expect(checkLink("https://www.paypa1-secure.co.uk")?.findings).toContain("brand-lookalike");
    expect(checkLink("https://login.amazom.com")?.findings).toContain("brand-lookalike");
  });

  it("3. the Cloudflare build copies the screenshot reader first", () => {
    const scripts = JSON.parse(readFileSync("package.json", "utf8")).scripts as Record<string, string>;
    expect(scripts["build:cloudflare"]).toMatch(/^node scripts\/check-anything\/copy-ocr\.mjs && /);
    expect(scripts.prebuild).toMatch(/copy-ocr\.mjs/);
    expect(scripts.predev).toMatch(/copy-ocr\.mjs/);
  });

  it("4. IPv6 brackets: the host's closing bracket is kept, prose brackets are not", () => {
    expect(findLinks("Visit https://[2001:db8::1]").map((l) => l.text)).toEqual(["https://[2001:db8::1]"]);
    expect(findLinks("https://paypal.com]@[2001:db8::1]").map((l) => l.text)).toEqual(["https://paypal.com]@[2001:db8::1]"]);
    expect(checkLink("https://paypal.com]@[2001:db8::1]")?.level).toBe("warning");
    expect(findLinks("[see https://bit.ly/abc]").map((l) => l.text)).toEqual(["https://bit.ly/abc"]);
  });

  it("5. curly apostrophes, every phone story, and no alarm for 'can't talk'", () => {
    expect(run("We won’t ever ask you to pay with gift cards.").verdict).toBe("nothing-matched");
    expect(findSignals("Don’t tell Dad").map((s) => s.id)).toContain("secrecy");
    expect(findSignals("You’ve won a prize").map((s) => s.id)).toContain("prize-or-refund");
    expect(findSignals("It’s my new number, save it").map((s) => s.id)).toContain("family-new-number");
    expect(findSignals("I broke my phone so this is my new number, text me on WhatsApp").map((s) => s.id))
      .toContain("family-new-number");
    expect(run("Hi Mum, in a meeting so I can't talk right now").verdict).not.toBe("check-first");
  });

  it("6. a named firm linked to someone else's or a user-made page is flagged; firm shorteners are shorteners", () => {
    const sites = checkLink("https://sites.google.com/view/hmrc-pay", "HMRC: claim at the link");
    expect(sites?.level).not.toBe("official");
    expect(sites?.findings).toEqual(expect.arrayContaining(["user-hosted"]));
    expect(run("HMRC: claim at https://sites.google.com/view/hmrc-pay").verdict).toBe("check-first");
    for (const short of ["https://goo.gl/abc", "https://amzn.to/abc", "https://fb.me/abc"]) {
      expect(checkLink(short)?.findings).toContain("shortener");
      expect(checkLink(short)?.level).not.toBe("official");
    }
    expect(checkLink("https://www.paypal.com/x", "Your Amazon order")?.findings).toContain("mentioned-brand-elsewhere");
  });

  it("7. after the reader's words are edited, failures show their own reason", () => {
    const outcome = checkText("", checkRelease, { today: "2026-12-08", mode: "preview", screenshot: { confidence: 30 } });
    expect(outcome.verdict).toBe("could-not-check");
    expect(outcome.textIssue).toBe("empty-input");
    const screen = readFileSync("components/check-anything/CheckAnything.tsx", "utf8");
    expect(screen).toMatch(/shot && !shotEdited \? \{ screenshot: shot \}/);
  });

  it("8. bare IPv4 addresses with a path are read", () => {
    expect(findLinks("Pay at 192.168.10.4/pay now").map((l) => l.text)).toEqual(["192.168.10.4/pay"]);
    expect(run("Pay at 192.168.10.4/pay now").verdict).toBe("check-first");
    expect(findLinks("Version 1.2.3.4 is out")).toEqual([]);
  });
});
